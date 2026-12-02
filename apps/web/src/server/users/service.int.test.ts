import { randomUUID } from "node:crypto";
import { prisma } from "@cables/db";
import { ROLE_PERMISSIONS, type Role } from "@cables/shared";
import { verifyPassword } from "better-auth/crypto";
import { beforeEach, describe, expect, it } from "vitest";
import type { CurrentUser } from "@/server/session";
import {
  UserServiceError,
  changeOwnName,
  changeUserRole,
  getUserProfile,
  createUser,
  listUserEvents,
  listUsers,
  searchUserEvents,
  searchUsers,
  setUserActive,
} from "./service";

const PASSWORD = "clave-temporal-1";

async function insertUser(
  role: Role,
  overrides: { active?: boolean; approved?: boolean } = {},
): Promise<CurrentUser> {
  const id = randomUUID();
  const user = await prisma.user.create({
    data: {
      id,
      name: `${role} ${id.slice(0, 4)}`,
      email: `${id}@cables.test`,
      role,
      active: overrides.active ?? true,
      approvedAt: (overrides.approved ?? true) ? new Date() : null,
    },
  });
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role,
    roleName: role,
    permissions: [...ROLE_PERMISSIONS[role]],
    extraCount: 0,
  };
}

async function insertSession(userId: string): Promise<void> {
  await prisma.session.create({
    data: {
      id: randomUUID(),
      token: randomUUID(),
      userId,
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
}

beforeEach(async () => {
  // Otros tests dejan cables y eventos que apuntan a usuarios (el historial usa RESTRICT):
  // se vacía todo lo que depende de "user". Sesiones y cuentas caen en cascada.
  await prisma.$executeRawUnsafe(
    'TRUNCATE "cable_event", "cable", "tray", "location", "cable_type", "color", "manufacturer", "user" CASCADE',
  );
});

describe("createUser", () => {
  it("creates the user with a credential account and a hashed password", async () => {
    const admin = await insertUser("ADMIN");

    const created = await createUser(admin, {
      name: "Ana Pérez",
      email: "ana@cables.test",
      role: "TECHNICIAN",
      password: PASSWORD,
    });

    expect(created).toMatchObject({
      email: "ana@cables.test",
      role: "TECHNICIAN",
      active: true,
      request: null,
    });
    // Un alta hecha por un administrador ya está aprobada.
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
    expect(stored.approvedAt).not.toBeNull();
    const account = await prisma.account.findFirstOrThrow({ where: { userId: created.id } });
    expect(account.providerId).toBe("credential");
    expect(account.accountId).toBe(created.id);
    expect(account.password).not.toBe(PASSWORD);
    await expect(
      verifyPassword({ hash: account.password ?? "", password: PASSWORD }),
    ).resolves.toBe(true);
  });

  it("rejects an email that already exists", async () => {
    const admin = await insertUser("ADMIN");

    await expect(
      createUser(admin, { name: "Otro", email: admin.email, role: "VIEWER", password: PASSWORD }),
    ).rejects.toThrow(new UserServiceError("Ya existe un usuario con ese correo."));
  });

  // Regresión: dos altas simultáneas pasaban la comprobación previa y la segunda
  // fallaba con un error genérico de Prisma (P2002) en lugar del mensaje de duplicado.
  it("reports concurrent duplicates as a duplicate email, not as a crash", async () => {
    const admin = await insertUser("ADMIN");
    const input = { name: "Ana", email: "doble@cables.test", role: "VIEWER", password: PASSWORD };

    const results = await Promise.allSettled([
      createUser(admin, { ...input, role: "VIEWER" }),
      createUser(admin, { ...input, role: "VIEWER" }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.reason).toBeInstanceOf(UserServiceError);
    expect(await prisma.user.count({ where: { email: "doble@cables.test" } })).toBe(1);
  });

  it("does not let a supervisor create an admin", async () => {
    const supervisor = await insertUser("SUPERVISOR");

    await expect(
      createUser(supervisor, {
        name: "Jefe",
        email: "jefe@cables.test",
        role: "ADMIN",
        password: PASSWORD,
      }),
    ).rejects.toBeInstanceOf(UserServiceError);
    expect(await prisma.user.count({ where: { email: "jefe@cables.test" } })).toBe(0);
  });
});

describe("changeUserRole", () => {
  it("changes the role of a manageable user", async () => {
    const admin = await insertUser("ADMIN");
    const technician = await insertUser("TECHNICIAN");

    await changeUserRole(admin, { userId: technician.id, role: "SUPERVISOR" });

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: technician.id } });
    expect(updated.role).toBe("SUPERVISOR");
  });

  it("fails for an unknown user", async () => {
    const admin = await insertUser("ADMIN");

    await expect(changeUserRole(admin, { userId: "missing", role: "VIEWER" })).rejects.toThrow(
      "El usuario no existe.",
    );
  });

  it("refuses to demote the last active admin", async () => {
    // El actor se desactivó entre medias (p. ej. otro admin lo hizo): el objetivo
    // es el único admin activo que queda.
    const actor = await insertUser("ADMIN", { active: false });
    const lastAdmin = await insertUser("ADMIN");

    await expect(changeUserRole(actor, { userId: lastAdmin.id, role: "VIEWER" })).rejects.toThrow(
      /al menos un administrador/,
    );
    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: lastAdmin.id } });
    expect(unchanged.role).toBe("ADMIN");
  });
});

describe("setUserActive", () => {
  it("deactivates the user and closes all their sessions", async () => {
    const admin = await insertUser("ADMIN");
    const technician = await insertUser("TECHNICIAN");
    await insertSession(technician.id);
    await insertSession(technician.id);
    await insertSession(admin.id);

    await setUserActive(admin, { userId: technician.id, active: false });

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: technician.id } });
    expect(updated.active).toBe(false);
    expect(await prisma.session.count({ where: { userId: technician.id } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: admin.id } })).toBe(1);
  });

  it("reactivates a user", async () => {
    const admin = await insertUser("ADMIN");
    const viewer = await insertUser("VIEWER", { active: false });

    const result = await setUserActive(admin, { userId: viewer.id, active: true });

    expect((await prisma.user.findUniqueOrThrow({ where: { id: viewer.id } })).active).toBe(true);
    // Ya estaba aprobada: reactivarla no es una aprobación.
    expect(result).toMatchObject({ action: "REACTIVATED", toRole: null });
  });

  // Revisión F0-F7 (A2): la cuenta registrada espera a que un administrador la apruebe.
  it("approves a self-registered account the first time it is activated", async () => {
    const admin = await insertUser("ADMIN");
    const applicant = await insertUser("VIEWER", { active: false, approved: false });

    const result = await setUserActive(admin, { userId: applicant.id, active: true });

    expect(result).toEqual({
      action: "APPROVED",
      user: { id: applicant.id, name: applicant.name, email: applicant.email },
      toRole: "VIEWER",
    });
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: applicant.id } });
    expect(stored.active).toBe(true);
    expect(stored.approvedAt).not.toBeNull();
  });

  // Revisión F0-F7 (B6): la comprobación y la escritura iban en consultas separadas y dos
  // administradores que se desactivaban el uno al otro a la vez dejaban la app sin ninguno.
  it("never leaves the app without an active admin when two admins act at once", async () => {
    const first = await insertUser("ADMIN");
    const second = await insertUser("ADMIN");

    const results = await Promise.allSettled([
      setUserActive(first, { userId: second.id, active: false }),
      setUserActive(second, { userId: first.id, active: false }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.user.count({ where: { role: "ADMIN", active: true } })).toBe(1);
  });

  it("refuses to deactivate yourself", async () => {
    const admin = await insertUser("ADMIN");
    await insertSession(admin.id);

    await expect(setUserActive(admin, { userId: admin.id, active: false })).rejects.toThrow(
      /propia cuenta/,
    );
    expect(await prisma.session.count({ where: { userId: admin.id } })).toBe(1);
  });

  it("refuses to deactivate the last active admin", async () => {
    const actor = await insertUser("ADMIN", { active: false });
    const lastAdmin = await insertUser("ADMIN");

    await expect(setUserActive(actor, { userId: lastAdmin.id, active: false })).rejects.toThrow(
      /al menos un administrador/,
    );
  });
});

describe("listUsers", () => {
  it("lists accounts waiting for approval first, then active users, then by name", async () => {
    const id = () => randomUUID();
    const approvedAt = new Date();
    await prisma.user.createMany({
      data: [
        { id: id(), name: "Zoe", email: "zoe@cables.test", role: "VIEWER", approvedAt },
        {
          id: id(),
          name: "Ana",
          email: "ana@cables.test",
          role: "VIEWER",
          active: false,
          approvedAt,
        },
        { id: id(), name: "Bea", email: "bea@cables.test", role: "TECHNICIAN", approvedAt },
        { id: id(), name: "Nico", email: "nico@cables.test", role: "VIEWER", active: false },
      ],
    });

    const users = await listUsers();

    expect(users.map((user) => user.name)).toEqual(["Nico", "Bea", "Zoe", "Ana"]);
    expect(users.map((user) => user.request)).toEqual(["pending", null, null, null]);
  });
});

// Fase 10: el administrador elige el rol al aprobar, y queda registro de cada cambio.
describe("approval with a role", () => {
  it("approves a new account with the role chosen", async () => {
    const admin = await insertUser("ADMIN");
    const pending = await insertUser("VIEWER", { active: false, approved: false });

    await setUserActive(admin, { userId: pending.id, active: true, role: "TECHNICIAN" });

    expect(await prisma.user.findUniqueOrThrow({ where: { id: pending.id } })).toMatchObject({
      active: true,
      role: "TECHNICIAN",
      approvedAt: expect.any(Date),
    });
  });

  it("does not let a supervisor approve someone as administrator", async () => {
    const supervisor = await insertUser("SUPERVISOR");
    const pending = await insertUser("VIEWER", { active: false, approved: false });

    await expect(
      setUserActive(supervisor, { userId: pending.id, active: true, role: "ADMIN" }),
    ).rejects.toThrow(UserServiceError);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: pending.id } })).toMatchObject({
      active: false,
      role: "VIEWER",
    });
  });

  it("only uses the role when approving, not when reactivating", async () => {
    const admin = await insertUser("ADMIN");
    const off = await insertUser("TECHNICIAN", { active: false });

    await setUserActive(admin, { userId: off.id, active: true, role: "SUPERVISOR" });

    expect((await prisma.user.findUniqueOrThrow({ where: { id: off.id } })).role).toBe(
      "TECHNICIAN",
    );
  });
});

describe("account audit", () => {
  it("records who created, approved, changed the role of and deactivated whom", async () => {
    const admin = await insertUser("ADMIN");
    const pending = await insertUser("VIEWER", { active: false, approved: false });
    const created = await createUser(admin, {
      name: "Ana Pérez",
      email: "ana@cables.test",
      role: "TECHNICIAN",
      password: PASSWORD,
    });
    await setUserActive(admin, { userId: pending.id, active: true, role: "TECHNICIAN" });
    await changeUserRole(admin, { userId: created.id, role: "SUPERVISOR" });
    // Sin cambio de rol no hay nada que registrar.
    await changeUserRole(admin, { userId: created.id, role: "SUPERVISOR" });
    await setUserActive(admin, { userId: created.id, active: false });
    await setUserActive(admin, { userId: created.id, active: true });

    const events = await listUserEvents();

    expect(
      events.reverse().map(({ action, actor, target, fromRole, toRole }) => ({
        action,
        actor,
        target,
        fromRole,
        toRole,
      })),
    ).toEqual([
      {
        action: "CREATED",
        actor: admin.name,
        target: "Ana Pérez",
        fromRole: null,
        toRole: "Técnico",
      },
      {
        action: "APPROVED",
        actor: admin.name,
        target: pending.name,
        fromRole: null,
        toRole: "Técnico",
      },
      {
        action: "ROLE_CHANGED",
        actor: admin.name,
        target: "Ana Pérez",
        fromRole: "Técnico",
        toRole: "Supervisor",
      },
      {
        action: "DEACTIVATED",
        actor: admin.name,
        target: "Ana Pérez",
        fromRole: null,
        toRole: null,
      },
      {
        action: "REACTIVATED",
        actor: admin.name,
        target: "Ana Pérez",
        fromRole: null,
        toRole: null,
      },
    ]);
  });

  it("records nothing when the change is refused", async () => {
    const admin = await insertUser("ADMIN");

    await expect(setUserActive(admin, { userId: admin.id, active: false })).rejects.toThrow();

    expect(await listUserEvents()).toEqual([]);
  });
});

describe("searchUsers", () => {
  async function seed() {
    const approvedAt = new Date();
    const at = (day: number) => new Date(`2026-11-${String(day).padStart(2, "0")}T10:00:00Z`);
    await prisma.user.createMany({
      data: [
        {
          id: "u-zoe",
          name: "Zoe",
          email: "zoe@obra.test",
          role: "VIEWER",
          approvedAt,
          createdAt: at(1),
        },
        {
          id: "u-ana",
          name: "Ana",
          email: "ana@cables.test",
          role: "VIEWER",
          active: false,
          approvedAt,
          createdAt: at(2),
        },
        {
          id: "u-bea",
          name: "Bea",
          email: "bea@cables.test",
          role: "TECHNICIAN",
          approvedAt,
          createdAt: at(3),
        },
        {
          id: "u-nico",
          name: "Nico",
          email: "nico@obra.test",
          role: "VIEWER",
          active: false,
          createdAt: at(4),
        },
      ],
    });
  }
  const names = async (search: Parameters<typeof searchUsers>[0]) =>
    (await searchUsers(search)).rows.map((user) => user.name);

  it("keeps the pending accounts first by default, like the old list", async () => {
    await seed();
    expect(await names({})).toEqual(["Nico", "Bea", "Zoe", "Ana"]);
  });

  it("filters by name or email, role and state", async () => {
    await seed();
    expect(await names({ q: "OBRA" })).toEqual(["Nico", "Zoe"]);
    expect(await names({ role: "TECHNICIAN" })).toEqual(["Bea"]);
    expect(await names({ status: "pending" })).toEqual(["Nico"]);
    expect(await names({ status: "active" })).toEqual(["Bea", "Zoe"]);
    expect(await names({ status: "inactive" })).toEqual(["Ana"]);
  });

  it("orders by name, sign-up date or role", async () => {
    await seed();
    expect(await names({ sort: "name" })).toEqual(["Ana", "Bea", "Nico", "Zoe"]);
    expect(await names({ sort: "newest" })).toEqual(["Nico", "Bea", "Ana", "Zoe"]);
    expect(await names({ sort: "oldest" })).toEqual(["Zoe", "Ana", "Bea", "Nico"]);
    expect((await names({ sort: "role" }))[0]).toBe("Bea");
  });

  it("cuts pages across the pending accounts and the rest", async () => {
    const approvedAt = new Date();
    await prisma.user.createMany({
      data: Array.from({ length: 30 }, (_, i) => ({
        id: `p-${String(i).padStart(2, "0")}`,
        name: `Persona ${String(i).padStart(2, "0")}`,
        email: `p${i}@cables.test`,
        role: "VIEWER" as const,
        active: i >= 3,
        approvedAt: i < 3 ? null : approvedAt,
        createdAt: new Date(Date.UTC(2026, 10, 1, 0, i)),
      })),
    });

    const first = await searchUsers({});
    const second = await searchUsers({ page: 2 });
    expect(first).toMatchObject({ total: 30, page: 1, pageCount: 2 });
    expect(first.rows).toHaveLength(25);
    expect(first.rows.slice(0, 3).every((user) => user.request === "pending")).toBe(true);
    expect(second.rows).toHaveLength(5);
    const all = [...first.rows, ...second.rows].map((user) => user.id);
    expect(new Set(all).size).toBe(30);
  });
});

describe("searchUserEvents", () => {
  it("filters the account changes by change, person and dates, in either order", async () => {
    const admin = await insertUser("ADMIN");
    const ana = await insertUser("VIEWER");
    const bea = await insertUser("VIEWER");
    await prisma.userEvent.createMany({
      data: [
        {
          actorId: admin.id,
          targetId: ana.id,
          action: "ROLE_CHANGED",
          fromRole: "VIEWER",
          toRole: "TECHNICIAN",
          createdAt: new Date("2026-11-10T10:00:00Z"),
        },
        {
          actorId: admin.id,
          targetId: bea.id,
          action: "DEACTIVATED",
          createdAt: new Date("2026-11-12T10:00:00Z"),
        },
        {
          actorId: admin.id,
          targetId: ana.id,
          action: "DEACTIVATED",
          createdAt: new Date("2026-11-14T10:00:00Z"),
        },
      ],
    });
    const actions = async (search: Parameters<typeof searchUserEvents>[0]) =>
      (await searchUserEvents(search)).rows.map((event) => `${event.action}:${event.target}`);

    expect(await actions({})).toEqual([
      `DEACTIVATED:${ana.name}`,
      `DEACTIVATED:${bea.name}`,
      `ROLE_CHANGED:${ana.name}`,
    ]);
    expect(await actions({ sort: "oldest" })).toEqual([
      `ROLE_CHANGED:${ana.name}`,
      `DEACTIVATED:${bea.name}`,
      `DEACTIVATED:${ana.name}`,
    ]);
    expect(await actions({ action: "DEACTIVATED", person: ana.id })).toEqual([
      `DEACTIVATED:${ana.name}`,
    ]);
    expect(await actions({ from: "2026-11-11", to: "2026-11-13" })).toEqual([
      `DEACTIVATED:${bea.name}`,
    ]);
    // The person filter also finds who made the change.
    expect((await searchUserEvents({ person: admin.id })).total).toBe(3);
  });
});

// «Mi cuenta»: cada uno cambia su propio nombre, y el cambio queda en los cambios de cuentas.
describe("changeOwnName", () => {
  it("changes the name and records it, from and to", async () => {
    const user = await insertUser("TECHNICIAN");

    expect(await changeOwnName(user, { name: "Ana Pérez" })).toBe(true);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.name).toBe("Ana Pérez");
    const [event] = await listUserEvents();
    expect(event).toMatchObject({
      action: "NAME_CHANGED",
      actor: "Ana Pérez",
      target: "Ana Pérez",
      details: { from: user.name, to: "Ana Pérez" },
    });
  });

  it("does nothing when the name is the same", async () => {
    const user = await insertUser("VIEWER");

    expect(await changeOwnName(user, { name: user.name })).toBe(false);
    expect(await listUserEvents()).toHaveLength(0);
  });

  it("refuses an account that no longer exists", async () => {
    await expect(changeOwnName({ id: randomUUID() }, { name: "Ana Pérez" })).rejects.toThrow(
      UserServiceError,
    );
  });
});

describe("getUserProfile", () => {
  it("tells the state, the date and the latest account changes of a person", async () => {
    const user = await insertUser("TECHNICIAN");
    await changeOwnName(user, { name: "Ana Pérez" });

    const profile = await getUserProfile(user.id);

    expect(profile).toMatchObject({
      active: true,
      request: null,
      activity: { total: 0, lastAt: null },
    });
    expect(profile?.events.map((event) => event.action)).toEqual(["NAME_CHANGED"]);
  });

  it("marks an account nobody approved yet, and is null for one that does not exist", async () => {
    const applicant = await insertUser("VIEWER", { active: false, approved: false });

    expect((await getUserProfile(applicant.id))?.request).toBe("pending");
    expect(await getUserProfile(randomUUID())).toBeNull();
  });
});

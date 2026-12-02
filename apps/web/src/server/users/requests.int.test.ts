import { randomUUID } from "node:crypto";
import { prisma } from "@cables/db";
import { ROLE_PERMISSIONS } from "@cables/shared";
import { beforeEach, describe, expect, it } from "vitest";
import type { CurrentUser } from "@/server/session";
import {
  AccountRequestError,
  countNewAccountRequests,
  countPendingAccounts,
  decideAccountRequest,
  markAccountsSeen,
} from "./requests";
import { searchUsers, setUserActive } from "./service";

const admin: CurrentUser = {
  id: "admin",
  name: "Ada",
  email: "ada@cables.test",
  role: "ADMIN",
  roleName: "Administrador",
  permissions: [...ROLE_PERMISSIONS.ADMIN],
  extraCount: 0,
};

/** A self-registered account, never approved. */
async function request(name: string, createdAt = new Date()): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: { id, name, email: `${id}@cables.test`, active: false, createdAt },
  });
  return id;
}

const stateOf = (id: string) =>
  prisma.user.findUniqueOrThrow({
    where: { id },
    select: { active: true, approvedAt: true, ignoredAt: true, blockedAt: true },
  });

const eventsOf = async (id: string) =>
  (await prisma.userEvent.findMany({ where: { targetId: id }, orderBy: { createdAt: "asc" } })).map(
    (event) => event.action,
  );

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "cable_event", "cable", "tray", "location", "cable_type", "color", "manufacturer", "user" CASCADE',
  );
  await prisma.user.create({
    data: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: "ADMIN",
      approvedAt: new Date(),
    },
  });
});

// El punto de «Usuarios» en el menú no desaparecía nunca mientras hubiera una solicitud.
describe("new account requests", () => {
  it("warns about every pending request until the administrator opens «Usuarios»", async () => {
    await request("Nico");
    await request("Noa");

    expect(await countNewAccountRequests(admin.id)).toBe(2);
    expect(await markAccountsSeen(admin.id)).toBe(true);
    expect(await countNewAccountRequests(admin.id)).toBe(0);
    // En «Usuarios» siguen pendientes.
    expect(await countPendingAccounts()).toBe(2);
    expect(await markAccountsSeen(admin.id)).toBe(false);
  });

  it("warns again only about a request made after that", async () => {
    await request("Nico", new Date(Date.now() - 60_000));
    await markAccountsSeen(admin.id);

    await request("Noa", new Date(Date.now() + 1_000));

    expect(await countNewAccountRequests(admin.id)).toBe(1);
  });

  // Cada aviso tiene su propia marca: ver «Usuarios» no da por vistas las discrepancias.
  it("does not touch what was seen of the Excel discrepancies", async () => {
    await markAccountsSeen(admin.id);

    const seen = await prisma.user.findUniqueOrThrow({
      where: { id: admin.id },
      select: { accountsSeenAt: true, discrepanciesSeenAt: true },
    });
    expect(seen.accountsSeenAt).not.toBeNull();
    expect(seen.discrepanciesSeenAt).toBeNull();
  });
});

describe("ignoring, blocking and unblocking a request", () => {
  it("ignores a request: no warning, still listed, and it can be approved", async () => {
    const id = await request("Nico");

    await decideAccountRequest(admin, { userId: id, decision: "ignore" });

    expect(await countPendingAccounts()).toBe(0);
    expect(await countNewAccountRequests(admin.id)).toBe(0);
    expect((await searchUsers({ status: "ignored" })).rows.map((row) => row.id)).toEqual([id]);
    expect((await searchUsers({})).rows.find((row) => row.id === id)?.request).toBe("ignored");

    await setUserActive(admin, { userId: id, active: true, role: "TECHNICIAN" });
    expect(await stateOf(id)).toMatchObject({ active: true, ignoredAt: null });
    expect(await eventsOf(id)).toEqual(["REQUEST_IGNORED", "APPROVED"]);
  });

  it("blocks a request: it cannot be approved until unblocked, which makes it pending", async () => {
    const id = await request("Nico");
    await decideAccountRequest(admin, { userId: id, decision: "ignore" });

    await decideAccountRequest(admin, { userId: id, decision: "block" });
    expect(await stateOf(id)).toMatchObject({ ignoredAt: null, blockedAt: expect.any(Date) });
    expect((await searchUsers({ status: "blocked" })).rows.map((row) => row.id)).toEqual([id]);
    await expect(
      setUserActive(admin, { userId: id, active: true, role: "VIEWER" }),
    ).rejects.toThrow(/desbloquéala/);

    await decideAccountRequest(admin, { userId: id, decision: "unblock" });
    expect(await stateOf(id)).toMatchObject({ active: false, ignoredAt: null, blockedAt: null });
    expect(await countPendingAccounts()).toBe(1);
    expect(await eventsOf(id)).toEqual(["REQUEST_IGNORED", "REQUEST_BLOCKED", "REQUEST_UNBLOCKED"]);
  });

  it("refuses decisions that do not apply, and changes nothing", async () => {
    const id = await request("Nico");
    const approved = randomUUID();
    await prisma.user.create({
      data: { id: approved, name: "Bea", email: "bea@cables.test", approvedAt: new Date() },
    });

    await expect(
      decideAccountRequest(admin, { userId: id, decision: "unblock" }),
    ).rejects.toBeInstanceOf(AccountRequestError);
    await expect(
      decideAccountRequest(admin, { userId: approved, decision: "block" }),
    ).rejects.toThrow(/ya no es una solicitud/);
    await expect(
      decideAccountRequest(admin, { userId: randomUUID(), decision: "block" }),
    ).rejects.toThrow(/no existe/);
    expect(await eventsOf(id)).toEqual([]);
  });
});

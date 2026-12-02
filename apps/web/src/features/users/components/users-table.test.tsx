import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserRow } from "@/server/users/service";
import { UsersTable } from "./users-table";

const { changeRoleAction, setUserActiveAction, decideAccountRequestAction } = vi.hoisted(() => ({
  changeRoleAction: vi.fn(),
  setUserActiveAction: vi.fn(),
  decideAccountRequestAction: vi.fn(),
}));

vi.mock("@/features/users/actions", () => ({
  changeRoleAction,
  setUserActiveAction,
  decideAccountRequestAction,
  markAccountsSeenAction: vi.fn(),
}));

const roles = [
  { id: "ADMIN", name: "Administrador", description: null },
  { id: "SUPERVISOR", name: "Supervisor", description: null },
  { id: "TECHNICIAN", name: "Técnico", description: "Trabajo en campo." },
  { id: "VIEWER", name: "Consulta", description: null },
  { id: "r-conex", name: "Conexionista", description: "Conectan y timbran." },
];

const technician: UserRow = {
  id: "u2",
  name: "Ana Pérez",
  email: "ana@planta.example",
  role: "TECHNICIAN",
  roleName: "Técnico",
  extras: [],
  active: true,
  request: null,
  createdAt: new Date("2026-11-01T00:00:00Z"),
};

function renderTable() {
  render(<UsersTable users={[technician]} currentUserId="u1" roles={roles} />);
  return screen.getByLabelText<HTMLSelectElement>("Rol de Ana Pérez");
}

describe("UsersTable", () => {
  beforeEach(() => {
    changeRoleAction.mockReset();
    setUserActiveAction.mockReset();
    decideAccountRequestAction.mockReset();
  });

  it("sends the new role to the server", async () => {
    changeRoleAction.mockResolvedValue({ ok: true, message: "Rol actualizado." });
    const select = renderTable();

    fireEvent.change(select, { target: { value: "SUPERVISOR" } });

    await screen.findByText("Rol actualizado.");
    const formData = changeRoleAction.mock.calls[0]?.[0] as FormData;
    expect(formData.get("userId")).toBe("u2");
    expect(formData.get("role")).toBe("SUPERVISOR");
    expect(select.value).toBe("SUPERVISOR");
  });

  // Regresión: el selector no controlado se quedaba mostrando el rol rechazado.
  it("reverts the select to the real role when the server rejects the change", async () => {
    changeRoleAction.mockResolvedValue({ ok: false, message: "No tienes permiso." });
    const select = renderTable();

    fireEvent.change(select, { target: { value: "ADMIN" } });

    await screen.findByText("No tienes permiso.");
    await waitFor(() => expect(select.value).toBe("TECHNICIAN"));
  });

  // Revisión F0-F7 (A2): las cuentas registradas esperan a que un administrador las apruebe.
  it("shows accounts waiting for approval and approves them", async () => {
    setUserActiveAction.mockResolvedValue({ ok: true, message: "Cuenta aprobada." });
    render(
      <UsersTable
        users={[{ ...technician, role: "VIEWER", active: false, request: "pending" as const }]}
        currentUserId="u1"
        roles={roles}
      />,
    );

    expect(screen.getByText("Pendiente de aprobación")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aprobar como Consulta" }));

    await screen.findByText("Cuenta aprobada.");
    const formData = setUserActiveAction.mock.calls[0]?.[0] as FormData;
    expect(Object.fromEntries(formData)).toEqual({ userId: "u2", active: "true", role: "VIEWER" });
  });

  // Fase 10: al aprobar se elige el rol, viendo qué puede hacer, y no se guarda antes.
  it("approves a new account with the role chosen, explaining it first", async () => {
    setUserActiveAction.mockResolvedValue({ ok: true, message: "Cuenta aprobada." });
    render(
      <UsersTable
        users={[{ ...technician, role: "VIEWER", active: false, request: "pending" as const }]}
        currentUserId="u1"
        roles={roles}
      />,
    );

    fireEvent.change(screen.getByLabelText("Rol de Ana Pérez"), {
      target: { value: "TECHNICIAN" },
    });

    expect(changeRoleAction).not.toHaveBeenCalled();
    expect(screen.getByText(/Trabajo en campo/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aprobar como Técnico" }));
    await screen.findByText("Cuenta aprobada.");
    const formData = setUserActiveAction.mock.calls[0]?.[0] as FormData;
    expect(formData.get("role")).toBe("TECHNICIAN");
  });

  // Una solicitud que no se va a aprobar ya no se queda avisando: se ignora o se bloquea.
  it("ignores or blocks a pending request from its menu", async () => {
    decideAccountRequestAction.mockResolvedValue({ ok: true, message: "Solicitud ignorada." });
    render(
      <UsersTable
        users={[{ ...technician, role: "VIEWER", active: false, request: "pending" as const }]}
        currentUserId="u1"
        roles={roles}
      />,
    );

    fireEvent.keyDown(
      screen.getByRole("button", { name: "Más acciones con la solicitud de Ana Pérez" }),
      { key: "Enter" },
    );
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Bloquear" })).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Ignorar solicitud" }));

    await screen.findByText("Solicitud ignorada.");
    const formData = decideAccountRequestAction.mock.calls[0]?.[0] as FormData;
    expect(Object.fromEntries(formData)).toEqual({ userId: "u2", decision: "ignore" });
  });

  it("still approves an ignored request, and only offers to block it", async () => {
    render(
      <UsersTable
        users={[{ ...technician, role: "VIEWER", active: false, request: "ignored" as const }]}
        currentUserId="u1"
        roles={roles}
      />,
    );

    expect(screen.getByText("Solicitud ignorada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aprobar como Consulta" })).toBeInTheDocument();
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Más acciones con la solicitud de Ana Pérez" }),
      { key: "Enter" },
    );
    const menu = await screen.findByRole("menu");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Bloquear"]);
  });

  it("only unblocks a blocked request", async () => {
    decideAccountRequestAction.mockResolvedValue({ ok: true, message: "Desbloqueada." });
    render(
      <UsersTable
        users={[{ ...technician, role: "VIEWER", active: false, request: "blocked" as const }]}
        currentUserId="u1"
        roles={roles}
      />,
    );

    expect(screen.getByText("Solicitud bloqueada")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Aprobar/ })).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));

    await screen.findByText("Desbloqueada.");
    const formData = decideAccountRequestAction.mock.calls[0]?.[0] as FormData;
    expect(Object.fromEntries(formData)).toEqual({ userId: "u2", decision: "unblock" });
  });

  it("offers to reactivate an account that was deactivated", () => {
    render(
      <UsersTable users={[{ ...technician, active: false }]} currentUserId="u1" roles={roles} />,
    );

    expect(screen.getByText("Desactivado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reactivar" })).toBeInTheDocument();
  });

  it("does not offer actions on your own account", () => {
    render(<UsersTable users={[{ ...technician, id: "u1" }]} currentUserId="u1" roles={roles} />);

    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Desactivar" })).toBeNull();
    expect(screen.getByText("(tú)")).toBeInTheDocument();
  });
});

"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { BanIcon, EyeOffIcon, MoreHorizontalIcon } from "lucide-react";
import type { RequestDecision } from "@cables/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NativeSelect } from "@/components/ui/native-select";
import {
  changeRoleAction,
  decideAccountRequestAction,
  markAccountsSeenAction,
  setUserActiveAction,
  type ActionResult,
} from "@/features/users/actions";
import { accountStatus } from "@/features/users/account-status";
import type { UserRow } from "@/server/users/service";

/** Opening «Usuarios»: the menu and the home page stop warning about the requests here. */
export function MarkAccountsSeen() {
  useEffect(() => {
    void markAccountsSeenAction();
  }, []);
  return null;
}

/** A role as the pickers show it (fase 12: roles live in the database). */
export type RoleOption = { id: string; name: string; description: string | null };

type Props = {
  users: UserRow[];
  currentUserId: string;
  roles: RoleOption[];
};

/** Etiqueta de cada dato en el móvil, donde la tabla se apila como tarjetas. */
const CELL =
  "flex items-center justify-between gap-3 py-1 before:text-muted-foreground before:content-[attr(data-label)] md:table-cell md:px-4 md:py-3 md:before:content-none";

export function UsersTable({ users, currentUserId, roles }: Props) {
  return (
    <div className="rounded-lg border md:overflow-x-auto">
      <table className="block w-full text-left text-sm md:table">
        <thead className="bg-muted/50 text-muted-foreground hidden text-xs tracking-wide uppercase md:table-header-group">
          <tr>
            <th className="px-4 py-2 font-medium">Nombre</th>
            <th className="px-4 py-2 font-medium">Correo</th>
            <th className="px-4 py-2 font-medium">Rol</th>
            <th className="px-4 py-2 font-medium">Estado</th>
            <th className="px-4 py-2 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {users.map((user) => (
            <UserRowView
              // La clave incluye el rol: si otro administrador lo cambia y la tabla se
              // revalida, la fila se vuelve a montar con el rol real.
              key={`${user.id}:${user.role}`}
              user={user}
              isSelf={user.id === currentUserId}
              roles={roles}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UserRowView({
  user,
  isSelf,
  roles,
}: {
  user: UserRow;
  isSelf: boolean;
  roles: RoleOption[];
}) {
  const [message, setMessage] = useState<ActionResult | null>(null);
  // Controlado: si el servidor rechaza el cambio, el selector vuelve al rol real.
  const [role, setRole] = useState(user.role);
  const [pending, startTransition] = useTransition();
  // Esta página es solo de quien gestiona cuentas (el administrador): gestiona a todos menos
  // a sí mismo. El servidor lo vuelve a comprobar todo.
  const manageable = !isSelf;
  const nameOf = (id: string) => roles.find((item) => item.id === id)?.name ?? user.roleName;
  const chosen = roles.find((item) => item.id === role);
  // Una cuenta nueva (pendiente o ignorada): el rol elegido no se guarda hasta aprobarla, y se
  // aprueba con él. Una bloqueada solo se desbloquea.
  const approving = manageable && (user.request === "pending" || user.request === "ignored");
  const blocked = manageable && user.request === "blocked";
  const status = accountStatus(user);
  const decide = (decision: RequestDecision) =>
    run(decideAccountRequestAction, { userId: user.id, decision });

  function run(
    action: (formData: FormData) => Promise<ActionResult>,
    fields: Record<string, string>,
    onFailure?: () => void,
  ) {
    const formData = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      formData.set(key, value);
    }
    startTransition(async () => {
      const result = await action(formData);
      if (!result.ok) {
        onFailure?.();
      }
      setMessage(result);
    });
  }

  function changeRole(next: string) {
    if (approving) {
      setRole(next);
      return;
    }
    const previous = role;
    setRole(next);
    run(changeRoleAction, { userId: user.id, role: next }, () => setRole(previous));
  }

  return (
    <tr className="hover:bg-muted/40 block border-t p-3 align-top transition-colors first:border-t-0 md:table-row md:p-0 md:first:border-t">
      <td className="block pb-1 text-base font-medium md:table-cell md:px-4 md:py-3 md:text-sm">
        <Link
          href={`/admin/users/${user.id}`}
          className="hover:text-primary focus-visible:ring-ring/50 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3"
        >
          {user.name}
        </Link>
        {isSelf ? <span className="text-muted-foreground ml-2 text-xs">(tú)</span> : null}
      </td>
      <td data-label="Correo" className={`${CELL} break-all`}>
        {user.email}
      </td>
      <td data-label="Rol" className={CELL}>
        {/* Un solo bloque: en el móvil la celda reparte sus hijos a lo ancho y el selector
            quedaba suelto en medio, con el «+N» al otro lado. */}
        <span className="flex flex-col items-end gap-1 md:items-start">
          <span className="inline-flex items-center gap-2">
            {manageable && !blocked ? (
              <NativeSelect
                aria-label={`Rol de ${user.name}`}
                value={role}
                disabled={pending}
                onChange={(event) => changeRole(event.currentTarget.value)}
                className="w-auto"
              >
                {roles.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              user.roleName
            )}
            {user.extras.length > 0 ? (
              <Link
                href={`/admin/users/${user.id}`}
                title={`Permisos extra: ${user.extras.length}`}
                className="bg-primary/15 text-primary rounded-full px-2 py-0.5 text-xs font-semibold"
              >
                +{user.extras.length}
                <span className="sr-only"> permisos extra</span>
              </Link>
            ) : null}
          </span>
          {approving && chosen?.description ? (
            <span className="text-muted-foreground max-w-56 text-right text-xs md:text-left">
              {chosen.description}
            </span>
          ) : null}
        </span>
      </td>
      <td data-label="Estado" className={CELL}>
        <span className={status.tone}>{status.label}</span>
      </td>
      <td className="block pt-2 md:table-cell md:px-4 md:py-3">
        {approving ? (
          <span className="flex items-center gap-1">
            <Button
              size="sm"
              disabled={pending}
              onClick={() => run(setUserActiveAction, { userId: user.id, active: "true", role })}
            >
              Aprobar como {nameOf(role)}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  aria-label={`Más acciones con la solicitud de ${user.name}`}
                >
                  <MoreHorizontalIcon aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {user.request === "pending" ? (
                  <DropdownMenuItem onSelect={() => decide("ignore")}>
                    <EyeOffIcon aria-hidden />
                    Ignorar solicitud
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem className="text-destructive" onSelect={() => decide("block")}>
                  <BanIcon aria-hidden />
                  Bloquear
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        ) : blocked ? (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => decide("unblock")}>
            Desbloquear
          </Button>
        ) : manageable ? (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              run(setUserActiveAction, { userId: user.id, active: String(!user.active) })
            }
          >
            {user.active ? "Desactivar" : "Reactivar"}
          </Button>
        ) : null}
        {message ? (
          <p
            role="status"
            className={message.ok ? "mt-2 text-xs" : "text-destructive mt-2 text-xs"}
          >
            {message.message}
          </p>
        ) : null}
      </td>
    </tr>
  );
}

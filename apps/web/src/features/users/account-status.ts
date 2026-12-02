import { ACCOUNT_REQUEST_LABELS, type AccountRequest } from "@cables/shared";

/** The state of an account, in words and in its colour (users list and a person's page). */
export function accountStatus(user: { active: boolean; request: AccountRequest | null }): {
  label: string;
  tone: string;
} {
  if (user.active) return { label: "Activo", tone: "text-success" };
  if (user.request === "pending") {
    return { label: ACCOUNT_REQUEST_LABELS.pending, tone: "text-warning" };
  }
  if (user.request === "blocked") {
    return { label: ACCOUNT_REQUEST_LABELS.blocked, tone: "text-destructive" };
  }
  if (user.request === "ignored") {
    return { label: ACCOUNT_REQUEST_LABELS.ignored, tone: "text-muted-foreground" };
  }
  return { label: "Desactivado", tone: "text-muted-foreground" };
}

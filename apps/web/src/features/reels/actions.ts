"use server";

import { parseReelsSearch } from "@cables/shared";
import type { SelectAllResult } from "@/components/selection";
import { logError } from "@/server/log";
import { searchReelChoices } from "@/server/reels/service";
import { SELECT_ALL_MAX, SELECT_ALL_TOO_MANY } from "@/server/select-all";
import { getCurrentUser } from "@/server/session";

/**
 * «Seleccionar todas las que cumplen los filtros» in «Bobinas». `query` is the list's own
 * query string (`?q=…&kind=…`), read again here like the page reads it.
 */
export async function selectAllReelsAction(query: unknown): Promise<SelectAllResult> {
  if (!(await getCurrentUser())) {
    return { ok: false, message: "Tu sesión ha caducado. Vuelve a iniciar sesión." };
  }
  if (typeof query !== "string" || query.length > 500) {
    return { ok: false, message: "No se pudieron leer los filtros." };
  }
  try {
    const items = await searchReelChoices(
      parseReelsSearch(Object.fromEntries(new URLSearchParams(query))),
    );
    if (items.length > SELECT_ALL_MAX) return { ok: false, message: SELECT_ALL_TOO_MANY };
    return { ok: true, items };
  } catch (error) {
    logError("reels", "Error al seleccionar todas las bobinas", error);
    return { ok: false, message: "No se pudieron seleccionar. Inténtalo de nuevo." };
  }
}

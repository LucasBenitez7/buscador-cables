"use server";

import { searchHistoryEntrySchema, searchScopeSchema } from "@cables/shared";
import { logError } from "@/server/log";
import { deleteSearch, listSearchHistory, recordSearch } from "@/server/search-history/service";
import { getCurrentUser } from "@/server/session";

/**
 * The recent searches of who is signed in, for one search box. Nothing here changes a page:
 * there is nothing to revalidate, and a failure only leaves the list as it was.
 */

export async function listSearchHistoryAction(scope: unknown): Promise<string[]> {
  const user = await getCurrentUser();
  const parsed = searchScopeSchema.safeParse(scope);
  if (!user || !parsed.success) return [];
  try {
    return await listSearchHistory(user.id, parsed.data);
  } catch (error) {
    logError("search-history", "No se pudo leer el historial de búsquedas", error);
    return [];
  }
}

export async function recordSearchAction(scope: unknown, query: unknown): Promise<void> {
  const user = await getCurrentUser();
  const parsed = searchHistoryEntrySchema.safeParse({ scope, query });
  if (!user || !parsed.success) return;
  try {
    await recordSearch(user.id, parsed.data);
  } catch (error) {
    logError("search-history", "No se pudo guardar la búsqueda", error);
  }
}

export async function deleteSearchAction(scope: unknown, query: unknown): Promise<void> {
  const user = await getCurrentUser();
  const parsed = searchHistoryEntrySchema.safeParse({ scope, query });
  if (!user || !parsed.success) return;
  try {
    await deleteSearch(user.id, parsed.data);
  } catch (error) {
    logError("search-history", "No se pudo borrar la búsqueda", error);
  }
}

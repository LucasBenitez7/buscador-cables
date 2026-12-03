import { z } from "zod";

/**
 * Recent searches (like YouTube's): each search box keeps what its person searched, newest
 * first, only once each (without telling capitals apart). They are offered under the box when
 * it gets the focus, filtered by what is typed.
 */
export const SEARCH_SCOPES = [
  "HOME",
  "CABLES",
  "TRAYS",
  "EQUIPMENT",
  "REELS",
  "LOCATIONS",
] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

/** How many are kept per box: the older ones go. */
export const SEARCH_HISTORY_KEEP = 20;
/** How many show under the box at once. */
export const SEARCH_HISTORY_SHOWN = 6;
export const SEARCH_HISTORY_MAX_LENGTH = 100;

/** Trimmed and with single spaces: "  99UXA   2 " and "99UXA 2" are the same search. */
export const normalizeSearch = (value: string): string => value.trim().replace(/\s+/g, " ");

const queryField = z
  .string()
  .transform(normalizeSearch)
  .pipe(z.string().min(1).max(SEARCH_HISTORY_MAX_LENGTH));

export const searchScopeSchema = z.enum(SEARCH_SCOPES);
export const searchHistoryEntrySchema = z.object({
  scope: searchScopeSchema,
  query: queryField,
});
export type SearchHistoryEntryInput = z.infer<typeof searchHistoryEntrySchema>;

/**
 * The recent searches to show for what is typed: all of them with nothing typed, else the ones
 * that contain it (capitals aside), never the one already typed whole. Newest first, as given.
 */
export function matchSearchHistory(entries: readonly string[], typed: string): string[] {
  const text = normalizeSearch(typed).toLocaleLowerCase("es");
  return entries
    .filter((entry) => {
      const value = entry.toLocaleLowerCase("es");
      return text === "" || (value !== text && value.includes(text));
    })
    .slice(0, SEARCH_HISTORY_SHOWN);
}

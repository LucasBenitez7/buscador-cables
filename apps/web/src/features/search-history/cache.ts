import type { SearchScope } from "@cables/shared";

/**
 * The recent searches already read, per box, while the page is open: the list toolbars mount
 * their form again on every search, and asking again each time would be a request for nothing.
 *
 * Signing out and in does not load the page again (it is a client navigation), so this memory
 * would survive into the next person's session on a shared tablet: `forgetSearchHistory` empties
 * it on both.
 */
export const knownSearchHistory = new Map<SearchScope, string[]>();

export function forgetSearchHistory(): void {
  knownSearchHistory.clear();
}

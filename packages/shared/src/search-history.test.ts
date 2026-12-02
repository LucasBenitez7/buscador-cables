import { describe, expect, it } from "vitest";
import {
  SEARCH_HISTORY_SHOWN,
  matchSearchHistory,
  normalizeSearch,
  searchHistoryEntrySchema,
} from "./search-history";

describe("search history", () => {
  it("keeps the text trimmed and with single spaces", () => {
    expect(normalizeSearch("  99UXA   2 ")).toBe("99UXA 2");
    expect(searchHistoryEntrySchema.parse({ scope: "TRAYS", query: " bomba  1 " })).toEqual({
      scope: "TRAYS",
      query: "bomba 1",
    });
  });

  it("refuses an empty or too long text, and a box that does not exist", () => {
    expect(searchHistoryEntrySchema.safeParse({ scope: "CABLES", query: "   " }).success).toBe(
      false,
    );
    expect(
      searchHistoryEntrySchema.safeParse({ scope: "CABLES", query: "x".repeat(101) }).success,
    ).toBe(false);
    expect(searchHistoryEntrySchema.safeParse({ scope: "USERS", query: "ana" }).success).toBe(
      false,
    );
  });

  it("shows every search with nothing typed, newest first, up to the limit", () => {
    const entries = Array.from({ length: 12 }, (_, i) => `cable ${i}`);
    expect(matchSearchHistory(entries, "")).toEqual(entries.slice(0, SEARCH_HISTORY_SHOWN));
  });

  it("filters by what is typed, capitals aside, without the one typed whole", () => {
    const entries = ["99XAT10W2005", "99xat10", "bomba", "99UXA00L22036"];
    expect(matchSearchHistory(entries, "99xat")).toEqual(["99XAT10W2005", "99xat10"]);
    expect(matchSearchHistory(entries, " 99XAT10 ")).toEqual(["99XAT10W2005"]);
    expect(matchSearchHistory(entries, "zzz")).toEqual([]);
  });
});

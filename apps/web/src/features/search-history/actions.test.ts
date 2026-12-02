// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  listSearchHistory: vi.fn(),
  recordSearch: vi.fn(),
  deleteSearch: vi.fn(),
}));

vi.mock("@/server/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/server/search-history/service", () => ({
  listSearchHistory: mocks.listSearchHistory,
  recordSearch: mocks.recordSearch,
  deleteSearch: mocks.deleteSearch,
}));

const { deleteSearchAction, listSearchHistoryAction, recordSearchAction } =
  await import("./actions");

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.getCurrentUser.mockResolvedValue({ id: "u1" });
});

describe("search history actions", () => {
  it("only reads and writes the history of who is signed in", async () => {
    mocks.listSearchHistory.mockResolvedValue(["bomba"]);

    expect(await listSearchHistoryAction("CABLES")).toEqual(["bomba"]);
    await recordSearchAction("TRAYS", "  99UXA  ");
    await deleteSearchAction("TRAYS", "99UXA");

    expect(mocks.listSearchHistory).toHaveBeenCalledWith("u1", "CABLES");
    expect(mocks.recordSearch).toHaveBeenCalledWith("u1", { scope: "TRAYS", query: "99UXA" });
    expect(mocks.deleteSearch).toHaveBeenCalledWith("u1", { scope: "TRAYS", query: "99UXA" });
  });

  it("does nothing without a session or with data that is not valid", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    expect(await listSearchHistoryAction("CABLES")).toEqual([]);
    await recordSearchAction("CABLES", "bomba");

    mocks.getCurrentUser.mockResolvedValue({ id: "u1" });
    expect(await listSearchHistoryAction("USERS")).toEqual([]);
    await recordSearchAction("CABLES", "   ");

    expect(mocks.listSearchHistory).not.toHaveBeenCalled();
    expect(mocks.recordSearch).not.toHaveBeenCalled();
  });

  it("never fails the page when the database does", async () => {
    mocks.listSearchHistory.mockRejectedValue(new Error("conexión perdida"));
    mocks.recordSearch.mockRejectedValue(new Error("conexión perdida"));

    expect(await listSearchHistoryAction("CABLES")).toEqual([]);
    await expect(recordSearchAction("CABLES", "bomba")).resolves.toBeUndefined();
  });
});

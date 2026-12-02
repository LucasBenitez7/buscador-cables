import { prisma } from "@cables/db";
import { SEARCH_HISTORY_KEEP } from "@cables/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { deleteSearch, listSearchHistory, recordSearch } from "./service";

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "cable_event", "cable", "tray", "location", "cable_type", "color", "manufacturer", "user" CASCADE',
  );
  await prisma.user.createMany({
    data: [
      { id: "u1", name: "Ana", email: "ana@cables.test", approvedAt: new Date() },
      { id: "u2", name: "Bea", email: "bea@cables.test", approvedAt: new Date() },
    ],
  });
});

describe("search history", () => {
  it("lists the latest searches first, each once, capitals aside", async () => {
    await recordSearch("u1", { scope: "CABLES", query: "99xat10" });
    await recordSearch("u1", { scope: "CABLES", query: "bomba" });
    await recordSearch("u1", { scope: "CABLES", query: "99XAT10" });

    expect(await listSearchHistory("u1", "CABLES")).toEqual(["99XAT10", "bomba"]);
  });

  it("keeps each box and each person apart", async () => {
    await recordSearch("u1", { scope: "CABLES", query: "bomba" });
    await recordSearch("u1", { scope: "TRAYS", query: "99UXA" });
    await recordSearch("u2", { scope: "CABLES", query: "motor" });

    expect(await listSearchHistory("u1", "CABLES")).toEqual(["bomba"]);
    expect(await listSearchHistory("u1", "TRAYS")).toEqual(["99UXA"]);
    expect(await listSearchHistory("u2", "CABLES")).toEqual(["motor"]);
  });

  it("keeps only the latest ones of a box", async () => {
    for (let i = 0; i < SEARCH_HISTORY_KEEP + 3; i++) {
      await recordSearch("u1", { scope: "EQUIPMENT", query: `equipo ${i}` });
    }

    const list = await listSearchHistory("u1", "EQUIPMENT");
    expect(list).toHaveLength(SEARCH_HISTORY_KEEP);
    expect(list[0]).toBe(`equipo ${SEARCH_HISTORY_KEEP + 2}`);
    expect(await prisma.searchHistory.count({ where: { userId: "u1" } })).toBe(SEARCH_HISTORY_KEEP);
  });

  it("removes one search, only from that box and that person", async () => {
    await recordSearch("u1", { scope: "CABLES", query: "bomba" });
    await recordSearch("u1", { scope: "HOME", query: "bomba" });
    await recordSearch("u2", { scope: "CABLES", query: "bomba" });

    await deleteSearch("u1", { scope: "CABLES", query: "BOMBA" });

    expect(await listSearchHistory("u1", "CABLES")).toEqual([]);
    expect(await listSearchHistory("u1", "HOME")).toEqual(["bomba"]);
    expect(await listSearchHistory("u2", "CABLES")).toEqual(["bomba"]);
  });

  it("goes away with the account", async () => {
    await recordSearch("u1", { scope: "CABLES", query: "bomba" });
    await prisma.user.delete({ where: { id: "u1" } });

    expect(await prisma.searchHistory.count()).toBe(0);
  });
});

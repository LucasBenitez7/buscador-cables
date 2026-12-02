import "server-only";
import { prisma } from "@cables/db";
import {
  SEARCH_HISTORY_KEEP,
  type SearchHistoryEntryInput,
  type SearchScope,
} from "@cables/shared";

/**
 * The recent searches of a person in one search box (`@cables/shared`, search-history). Only
 * their own: every function takes the user id from the session, never from the request.
 */

/** Newest first. */
export async function listSearchHistory(userId: string, scope: SearchScope): Promise<string[]> {
  const rows = await prisma.searchHistory.findMany({
    where: { userId, scope },
    orderBy: [{ searchedAt: "desc" }, { id: "desc" }],
    take: SEARCH_HISTORY_KEEP,
    select: { query: true },
  });
  return rows.map((row) => row.query);
}

/**
 * Keeps a search at the top: the same text searched before (capitals aside) is replaced, and
 * only the latest `SEARCH_HISTORY_KEEP` of the box stay.
 */
export async function recordSearch(userId: string, entry: SearchHistoryEntryInput): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.searchHistory.deleteMany({
      where: { userId, scope: entry.scope, query: { equals: entry.query, mode: "insensitive" } },
    });
    await tx.searchHistory.create({ data: { userId, scope: entry.scope, query: entry.query } });
    const old = await tx.searchHistory.findMany({
      where: { userId, scope: entry.scope },
      orderBy: [{ searchedAt: "desc" }, { id: "desc" }],
      skip: SEARCH_HISTORY_KEEP,
      select: { id: true },
    });
    if (old.length > 0) {
      await tx.searchHistory.deleteMany({ where: { id: { in: old.map((row) => row.id) } } });
    }
  });
}

/** Removes one search (the ✕ of the list). */
export async function deleteSearch(userId: string, entry: SearchHistoryEntryInput): Promise<void> {
  await prisma.searchHistory.deleteMany({
    where: { userId, scope: entry.scope, query: { equals: entry.query, mode: "insensitive" } },
  });
}

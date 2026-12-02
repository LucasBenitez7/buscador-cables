import "server-only";
import { prisma, type Prisma, type UserEventAction } from "@cables/db";
import {
  accountRequestOf,
  validateRequestDecision,
  type RequestDecision,
  type RequestDecisionInput,
} from "@cables/shared";
import type { CurrentUser } from "@/server/session";

/**
 * Self-registered accounts never approved (`accountRequestOf` in `@cables/shared`). Only the
 * pending ones need an answer: ignored and blocked ones stay on the users page, under their
 * filter, without warning anybody.
 *
 * The menu and the home page warn only about pending requests new since the administrator
 * last opened «Usuarios» (`accountsSeenAt`), as «Pendientes de revisar» does with the Excel
 * discrepancies, but with a field of its own: one never marks the other as seen.
 */

const NEVER_APPROVED: Prisma.UserWhereInput = { active: false, approvedAt: null };

export const PENDING_REQUEST: Prisma.UserWhereInput = {
  ...NEVER_APPROVED,
  ignoredAt: null,
  blockedAt: null,
};
export const IGNORED_REQUEST: Prisma.UserWhereInput = {
  ...NEVER_APPROVED,
  ignoredAt: { not: null },
  blockedAt: null,
};
export const BLOCKED_REQUEST: Prisma.UserWhereInput = {
  ...NEVER_APPROVED,
  blockedAt: { not: null },
};

/** Requests waiting for an answer: what the users page warns about. */
export async function countPendingAccounts(): Promise<number> {
  return prisma.user.count({ where: PENDING_REQUEST });
}

/** Pending requests made since this person last opened «Usuarios»: the menu and home warning. */
export async function countNewAccountRequests(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { accountsSeenAt: true },
  });
  const seen = user?.accountsSeenAt;
  return prisma.user.count({
    where: { ...PENDING_REQUEST, ...(seen ? { createdAt: { gt: seen } } : {}) },
  });
}

/**
 * The person has opened «Usuarios»: the requests there are no longer new to them. Says
 * whether there was something new, the only case in which the warnings change.
 */
export async function markAccountsSeen(userId: string): Promise<boolean> {
  const fresh = await countNewAccountRequests(userId);
  await prisma.user.update({ where: { id: userId }, data: { accountsSeenAt: new Date() } });
  return fresh > 0;
}

const DECISION_EVENT: Record<RequestDecision, UserEventAction> = {
  ignore: "REQUEST_IGNORED",
  block: "REQUEST_BLOCKED",
  unblock: "REQUEST_UNBLOCKED",
};

/** What each decision leaves: unblocking makes it pending again, to approve or not. */
const DECISION_DATA: Record<RequestDecision, () => Prisma.UserUpdateInput> = {
  ignore: () => ({ ignoredAt: new Date() }),
  block: () => ({ blockedAt: new Date(), ignoredAt: null }),
  unblock: () => ({ blockedAt: null, ignoredAt: null }),
};

export class AccountRequestError extends Error {}

/**
 * Ignores, blocks or unblocks a request, with its event in the account changes. Nothing is
 * deleted: the email stays taken, so a blocked person cannot ask again with it. No email is
 * sent to the person: they still only learn that it waits for approval.
 */
export async function decideAccountRequest(
  actor: CurrentUser,
  input: RequestDecisionInput,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: input.userId },
      select: { id: true, active: true, approvedAt: true, ignoredAt: true, blockedAt: true },
    });
    if (!target) throw new AccountRequestError("El usuario no existe.");
    const error = validateRequestDecision({
      actorId: actor.id,
      actor,
      request: accountRequestOf(target),
      decision: input.decision,
    });
    if (error) throw new AccountRequestError(error);

    await tx.user.update({ where: { id: target.id }, data: DECISION_DATA[input.decision]() });
    await tx.userEvent.create({
      data: { action: DECISION_EVENT[input.decision], actorId: actor.id, targetId: target.id },
    });
  });
}

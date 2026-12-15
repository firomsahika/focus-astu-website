import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  calculateNextDueDate,
  DEFAULT_PARTNERSHIP_CONFIG,
  type ContributionFrequencyValue,
} from "@/lib/partnership";

export function createManageToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function normalizeManageToken(
  rawToken: string | null | undefined
): string {
  if (!rawToken) return "";
  return rawToken
    .trim()
    .replace(/\s+/g, "")
    .replace(/[.,;)>\]"']+$/, "");
}

export async function getOrCreatePartnershipConfig() {
  const existing = await prisma.partnershipConfig.findUnique({
    where: { id: "default" },
  });

  if (existing) {
    return existing;
  }

  return prisma.partnershipConfig.create({
    data: {
      id: "default",
      ...DEFAULT_PARTNERSHIP_CONFIG,
    },
  });
}

/**
 * Advances a partner's verified contribution counters and nextDueDate whenever
 * a contribution is logged as VERIFIED or transitions from PENDING -> VERIFIED.
 */
export async function applyVerifiedContributionToPartner(params: {
  partnerId: string;
  paidAt: Date;
  frequency: ContributionFrequencyValue;
  currentNextDueDate: Date;
  tx?: Prisma.TransactionClient;
}) {
  const db = params.tx ?? prisma;
  const anchorDate =
    params.paidAt > params.currentNextDueDate
      ? params.paidAt
      : params.currentNextDueDate;
  const nextDueDate = calculateNextDueDate(anchorDate, params.frequency);

  return db.partner.update({
    where: { id: params.partnerId },
    data: {
      status: "ACTIVE",
      lastContributionAt: params.paidAt,
      nextDueDate,
      verifiedContributionsCount: { increment: 1 },
    },
  });
}

/**
 * Recomputes verified contribution counters, lastContributionAt, and nextDueDate
 * from remaining VERIFIED contributions when a contribution is unverified or rejected.
 */
export async function recalculatePartnerContributionState(params: {
  partnerId: string;
  startDate: Date;
  frequency: ContributionFrequencyValue;
  tx?: Prisma.TransactionClient;
}) {
  const db = params.tx ?? prisma;
  const verifiedContributions = await db.contribution.findMany({
    where: {
      partnerId: params.partnerId,
      status: "VERIFIED",
    },
    orderBy: { paidAt: "asc" },
    select: { paidAt: true },
  });

  let nextDueDate = calculateNextDueDate(params.startDate, params.frequency);
  for (const entry of verifiedContributions) {
    const anchorDate =
      entry.paidAt > nextDueDate ? entry.paidAt : nextDueDate;
    nextDueDate = calculateNextDueDate(anchorDate, params.frequency);
  }

  const lastContributionAt =
    verifiedContributions.length > 0
      ? verifiedContributions[verifiedContributions.length - 1].paidAt
      : null;

  return db.partner.update({
    where: { id: params.partnerId },
    data: {
      verifiedContributionsCount: verifiedContributions.length,
      lastContributionAt,
      nextDueDate,
    },
  });
}

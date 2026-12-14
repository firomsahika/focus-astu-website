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

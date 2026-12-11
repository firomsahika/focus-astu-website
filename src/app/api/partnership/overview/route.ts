import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getParticipationStatus,
  type ParticipationLevel,
} from "@/lib/partnership";
import { getOrCreatePartnershipConfig } from "@/lib/partnership-server";

export const dynamic = "force-dynamic";

const LEVEL_ORDER: Record<ParticipationLevel, number> = {
  green: 0,
  yellow: 1,
  red: 2,
};

export async function GET() {
  try {
    const [config, partners, updates] = await Promise.all([
      getOrCreatePartnershipConfig(),
      prisma.partner.findMany({
        where: {
          status: { in: ["ACTIVE", "PAUSED"] },
        },
        select: {
          id: true,
          fullName: true,
          showcaseName: true,
          affiliation: true,
          graduationBatch: true,
          frequency: true,
          status: true,
          showInShowcase: true,
          startDate: true,
          nextDueDate: true,
          lastContributionAt: true,
          verifiedContributionsCount: true,
          createdAt: true,
          contributions: {
            where: { status: "PENDING" },
            select: { id: true },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.partnershipUpdate.findMany({
        where: { isPublished: true },
        orderBy: { publishedAt: "desc" },
        take: 12,
      }),
    ]);

    const now = new Date();
    let greenCount = 0;
    let yellowCount = 0;
    let redCount = 0;

    const participationById = new Map<
      string,
      ReturnType<typeof getParticipationStatus>
    >();

    for (const partner of partners) {
      const participation = getParticipationStatus(
        {
          status: partner.status,
          startDate: partner.startDate,
          nextDueDate: partner.nextDueDate,
          lastContributionAt: partner.lastContributionAt,
          hasPendingContribution: partner.contributions.length > 0,
        },
        now
      );
      participationById.set(partner.id, participation);

      if (partner.status === "ACTIVE") {
        if (participation.level === "green") greenCount += 1;
        else if (participation.level === "yellow") yellowCount += 1;
        else redCount += 1;
      }
    }

    const leaderboard = partners
      .filter((partner) => partner.showInShowcase)
      .map((partner) => {
        const participation = participationById.get(partner.id)!;

        return {
          id: partner.id,
          fullName: partner.showcaseName?.trim() || partner.fullName,
          affiliation: partner.affiliation,
          graduationBatch: partner.graduationBatch,
          frequency: partner.frequency,
          verifiedContributionsCount: partner.verifiedContributionsCount,
          participation,
        };
      })
      .sort((a, b) => {
        const levelDiff =
          LEVEL_ORDER[a.participation.level] - LEVEL_ORDER[b.participation.level];
        if (levelDiff !== 0) return levelDiff;
        if (b.verifiedContributionsCount !== a.verifiedContributionsCount) {
          return b.verifiedContributionsCount - a.verifiedContributionsCount;
        }
        return a.fullName.localeCompare(b.fullName);
      });

    const totalActivePartners = partners.filter(
      (p) => p.status === "ACTIVE"
    ).length;

    return NextResponse.json(
      {
        success: true,
        config: {
          targetPartnersCount: config.targetPartnersCount,
          bankName: config.bankName,
          accountNumber: config.accountNumber,
          accountHolder: config.accountHolder,
          contactPhones: config.contactPhones,
        },
        stats: {
          totalActivePartners,
          greenCount,
          yellowCount,
          redCount,
          targetPartnersCount: config.targetPartnersCount,
        },
        leaderboard,
        updates,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=0, s-maxage=10, stale-while-revalidate=20",
        },
      }
    );
  } catch (error) {
    console.error("Partnership overview error:", error);
    return NextResponse.json(
      { error: "Unable to load partnership overview right now." },
      { status: 500 }
    );
  }
}

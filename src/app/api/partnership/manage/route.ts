import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  partnerManageUpdateSchema,
  partnerReceiptSubmissionSchema,
} from "@/lib/validation";
import {
  calculateNextDueDate,
  FREQUENCY_META,
  getParticipationStatus,
} from "@/lib/partnership";
import { getOrCreatePartnershipConfig } from "@/lib/partnership-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token")?.trim();

    if (!token) {
      return NextResponse.json(
        { error: "Management token is required." },
        { status: 400 }
      );
    }

    const [partner, config] = await Promise.all([
      prisma.partner.findUnique({
        where: { manageToken: token },
        include: {
          contributions: {
            orderBy: { paidAt: "desc" },
            take: 25,
          },
        },
      }),
      getOrCreatePartnershipConfig(),
    ]);

    if (!partner) {
      return NextResponse.json(
        { error: "Partnership link not found or expired." },
        { status: 404 }
      );
    }

    const participation = getParticipationStatus({
      status: partner.status,
      startDate: partner.startDate,
      nextDueDate: partner.nextDueDate,
      lastContributionAt: partner.lastContributionAt,
      hasPendingContribution: partner.contributions.some(
        (c) => c.status === "PENDING"
      ),
    });

    return NextResponse.json({
      success: true,
      partner: {
        id: partner.id,
        fullName: partner.fullName,
        email: partner.email,
        affiliation: partner.affiliation,
        graduationBatch: partner.graduationBatch,
        frequency: partner.frequency,
        amountEtb: partner.amountEtb,
        isCustomAmount: partner.isCustomAmount,
        status: partner.status,
        showInShowcase: partner.showInShowcase,
        startDate: partner.startDate,
        nextDueDate: partner.nextDueDate,
        lastContributionAt: partner.lastContributionAt,
        verifiedContributionsCount: partner.verifiedContributionsCount,
        participation,
        contributions: partner.contributions,
      },
      bankConfig: {
        bankName: config.bankName,
        accountNumber: config.accountNumber,
        accountHolder: config.accountHolder,
        contactPhones: config.contactPhones,
      },
    });
  } catch (error) {
    console.error("Partner manage GET error:", error);
    return NextResponse.json(
      { error: "Unable to load your partnership record." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action as string | undefined;

    if (action === "submit_receipt") {
      const parsed = partnerReceiptSubmissionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Invalid transfer submission.",
          },
          { status: 400 }
        );
      }

      const partner = await prisma.partner.findUnique({
        where: { manageToken: parsed.data.token },
      });

      if (!partner) {
        return NextResponse.json(
          { error: "Partnership record not found." },
          { status: 404 }
        );
      }

      const contribution = await prisma.contribution.create({
        data: {
          partnerId: partner.id,
          amountEtb: parsed.data.amountEtb,
          method: parsed.data.method,
          referenceNumber: parsed.data.referenceNumber,
          note: parsed.data.note || null,
          status: "PENDING",
        },
      });

      return NextResponse.json({
        success: true,
        message:
          "Transfer reference submitted. Our team will verify it shortly—thank you!",
        contribution,
      });
    }

    const parsed = partnerManageUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid pledge update data.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.partner.findUnique({
      where: { manageToken: parsed.data.token },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Partnership record not found." },
        { status: 404 }
      );
    }

    const nextFrequency = parsed.data.frequency ?? existing.frequency;
    const nextAmount = parsed.data.amountEtb ?? existing.amountEtb;
    const presets = FREQUENCY_META[nextFrequency].presets;
    const isCustomAmount =
      parsed.data.isCustomAmount ?? !presets.includes(nextAmount);

    const frequencyChanged =
      parsed.data.frequency !== undefined &&
      parsed.data.frequency !== existing.frequency;

    const updated = await prisma.partner.update({
      where: { id: existing.id },
      data: {
        frequency: nextFrequency,
        amountEtb: nextAmount,
        isCustomAmount,
        ...(frequencyChanged
          ? {
              nextDueDate: calculateNextDueDate(
                existing.lastContributionAt ?? existing.startDate,
                nextFrequency
              ),
            }
          : {}),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Your partnership preferences have been updated.",
      partner: {
        frequency: updated.frequency,
        amountEtb: updated.amountEtb,
        status: updated.status,
        showInShowcase: updated.showInShowcase,
        nextDueDate: updated.nextDueDate,
      },
    });
  } catch (error) {
    console.error("Partner manage PATCH error:", error);
    return NextResponse.json(
      { error: "Unable to update partnership settings." },
      { status: 500 }
    );
  }
}

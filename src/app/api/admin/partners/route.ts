import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { adminPartnerPatchSchema } from "@/lib/validation";
import {
  calculateNextDueDate,
  FREQUENCY_META,
  getParticipationStatus,
} from "@/lib/partnership";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const partners = await prisma.partner.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        tgUsername: true,
        affiliation: true,
        graduationBatch: true,
        location: true,
        frequency: true,
        amountEtb: true,
        isCustomAmount: true,
        status: true,
        showInShowcase: true,
        startDate: true,
        nextDueDate: true,
        lastContributionAt: true,
        verifiedContributionsCount: true,
        manageToken: true,
        createdAt: true,
        updatedAt: true,
        contributions: {
          orderBy: { paidAt: "desc" },
          take: 5,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();
    const enriched = partners.map((partner) => ({
      ...partner,
      participation: getParticipationStatus(
        {
          status: partner.status,
          startDate: partner.startDate,
          nextDueDate: partner.nextDueDate,
          lastContributionAt: partner.lastContributionAt,
          hasPendingContribution: partner.contributions.some(
            (c) => c.status === "PENDING"
          ),
        },
        now
      ),
    }));

    return NextResponse.json({
      success: true,
      count: enriched.length,
      partners: enriched,
    });
  } catch (error) {
    console.error("Admin partners GET error:", error);
    return NextResponse.json(
      { error: "Unable to load partners." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = adminPartnerPatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const existing = await prisma.partner.findUnique({
      where: { id: parsed.data.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Partner not found." }, { status: 404 });
    }

    const nextFrequency = parsed.data.frequency ?? existing.frequency;
    const nextAmount = parsed.data.amountEtb ?? existing.amountEtb;
    const isCustomAmount = !FREQUENCY_META[nextFrequency].presets.includes(
      nextAmount
    );
    const frequencyChanged =
      parsed.data.frequency !== undefined &&
      parsed.data.frequency !== existing.frequency;

    const updated = await prisma.partner.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status ?? existing.status,
        frequency: nextFrequency,
        amountEtb: nextAmount,
        isCustomAmount,
        showInShowcase: parsed.data.showInShowcase ?? existing.showInShowcase,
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

    return NextResponse.json({ success: true, partner: updated });
  } catch (error) {
    console.error("Admin partners PATCH error:", error);
    return NextResponse.json(
      { error: "Unable to update partner." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let payload: { id?: string } = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  if (!payload.id || typeof payload.id !== "string") {
    return NextResponse.json(
      { error: "Partner id is required." },
      { status: 400 }
    );
  }

  try {
    const deletedPartner = await prisma.partner.delete({
      where: { id: payload.id },
    });
    return NextResponse.json({ success: true, deletedPartner });
  } catch {
    return NextResponse.json({ error: "Partner not found." }, { status: 404 });
  }
}

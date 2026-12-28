import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import {
  adminContributionCreateSchema,
  adminContributionReviewSchema,
} from "@/lib/validation";
import {
  applyVerifiedContributionToPartner,
  recalculatePartnerContributionState,
} from "@/lib/partnership-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const contributions = await prisma.contribution.findMany({
      include: {
        partner: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phoneNumber: true,
            frequency: true,
          },
        },
        receipt: {
          select: {
            id: true,
            fileName: true,
            mimeType: true,
            sizeBytes: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { paidAt: "desc" }],
    });

    return NextResponse.json({
      success: true,
      contributions,
    });
  } catch (error) {
    console.error("Admin contributions GET error:", error);
    return NextResponse.json(
      { error: "Unable to load contributions." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = adminContributionCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid contribution data.",
        },
        { status: 400 }
      );
    }

    const partner = await prisma.partner.findUnique({
      where: { id: parsed.data.partnerId },
    });

    if (!partner) {
      return NextResponse.json({ error: "Partner not found." }, { status: 404 });
    }

    const paidAt = parsed.data.paidAt ? new Date(parsed.data.paidAt) : new Date();
    const validPaidAt = Number.isNaN(paidAt.getTime()) ? new Date() : paidAt;

    const contribution = await prisma.$transaction(async (tx) => {
      const created = await tx.contribution.create({
        data: {
          partnerId: partner.id,
          amountEtb: parsed.data.amountEtb,
          method: parsed.data.method,
          referenceNumber: parsed.data.referenceNumber || null,
          note: parsed.data.note || null,
          paidAt: validPaidAt,
          status: "VERIFIED",
          verifiedByEmail: admin.email,
          verifiedAt: new Date(),
        },
      });

      await applyVerifiedContributionToPartner({
        partnerId: partner.id,
        paidAt: validPaidAt,
        frequency: partner.frequency,
        currentNextDueDate: partner.nextDueDate,
        tx,
      });

      return created;
    });

    return NextResponse.json(
      {
        success: true,
        message: "Contribution logged and verified.",
        contribution,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin contributions POST error:", error);
    return NextResponse.json(
      { error: "Unable to log contribution." },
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
    const parsed = adminContributionReviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review payload." },
        { status: 400 }
      );
    }

    const existing = await prisma.contribution.findUnique({
      where: { id: parsed.data.id },
      include: { partner: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Contribution not found." },
        { status: 404 }
      );
    }

    const wasAlreadyVerified = existing.status === "VERIFIED";
    const isRevertingFromVerified =
      wasAlreadyVerified && parsed.data.status !== "VERIFIED";

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.contribution.update({
        where: { id: existing.id },
        data: {
          status: parsed.data.status,
          note: parsed.data.note ?? existing.note,
          verifiedByEmail:
            parsed.data.status === "PENDING" ? null : admin.email,
          verifiedAt: parsed.data.status === "PENDING" ? null : new Date(),
        },
      });

      if (parsed.data.status === "VERIFIED" && !wasAlreadyVerified) {
        await applyVerifiedContributionToPartner({
          partnerId: existing.partnerId,
          paidAt: existing.paidAt,
          frequency: existing.partner.frequency,
          currentNextDueDate: existing.partner.nextDueDate,
          tx,
        });
      } else if (isRevertingFromVerified) {
        await recalculatePartnerContributionState({
          partnerId: existing.partnerId,
          startDate: existing.partner.startDate,
          frequency: existing.partner.frequency,
          tx,
        });
      }

      return next;
    });

    return NextResponse.json({
      success: true,
      contribution: updated,
    });
  } catch (error) {
    console.error("Admin contributions PATCH error:", error);
    return NextResponse.json(
      { error: "Unable to review contribution." },
      { status: 500 }
    );
  }
}

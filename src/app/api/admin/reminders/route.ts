import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { adminReminderSendSchema } from "@/lib/validation";
import { getParticipationStatus } from "@/lib/partnership";
import {
  dispatchPartnerReminderEmail,
  sendAndLogWelcomeEmail,
} from "@/lib/partnership-reminders";
import { getOrCreatePartnershipConfig } from "@/lib/partnership-server";
import { getRequestBaseUrl } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const [partners, logs] = await Promise.all([
      prisma.partner.findMany({
        where: { status: "ACTIVE" },
        include: {
          contributions: {
            where: { status: "PENDING" },
            select: { id: true },
            take: 1,
          },
          reminders: {
            where: { type: "WELCOME" },
            orderBy: { sentAt: "desc" },
            take: 1,
            select: { status: true },
          },
        },
        orderBy: { nextDueDate: "asc" },
      }),
      prisma.reminderLog.findMany({
        include: {
          partner: {
            select: { fullName: true },
          },
        },
        orderBy: { sentAt: "desc" },
        take: 40,
      }),
    ]);

    const now = new Date();
    const queue = partners.map((partner) => ({
      id: partner.id,
      fullName: partner.fullName,
      email: partner.email,
      phoneNumber: partner.phoneNumber,
      tgUsername: partner.tgUsername,
      frequency: partner.frequency,
      amountEtb: partner.amountEtb,
      nextDueDate: partner.nextDueDate,
      lastContributionAt: partner.lastContributionAt,
      lastWelcomeStatus: (partner.reminders[0]?.status ?? "NONE") as
        | "SENT"
        | "FAILED"
        | "NONE",
      participation: getParticipationStatus(
        {
          status: partner.status,
          startDate: partner.startDate,
          nextDueDate: partner.nextDueDate,
          lastContributionAt: partner.lastContributionAt,
          hasPendingContribution: partner.contributions.length > 0,
        },
        now
      ),
    }));

    return NextResponse.json({
      success: true,
      queue,
      logs,
    });
  } catch (error) {
    console.error("Admin reminders GET error:", error);
    return NextResponse.json(
      { error: "Unable to load reminders." },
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
    const parsed = adminReminderSendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid reminder request.",
        },
        { status: 400 }
      );
    }

    if (
      parsed.data.mode === "ENCOURAGEMENT" &&
      (!parsed.data.subject || !parsed.data.message)
    ) {
      return NextResponse.json(
        { error: "Subject and message are required for encouragement emails." },
        { status: 400 }
      );
    }

    const partners = await prisma.partner.findMany({
      where: {
        id: { in: parsed.data.partnerIds },
      },
    });

    const config =
      parsed.data.mode === "WELCOME"
        ? await getOrCreatePartnershipConfig()
        : null;

    let sentCount = 0;
    let failedCount = 0;
    const now = new Date();
    const baseUrl = getRequestBaseUrl(request);

    for (const partner of partners) {
      if (parsed.data.mode === "WELCOME" && config) {
        const result = await sendAndLogWelcomeEmail({
          partnerId: partner.id,
          fullName: partner.fullName,
          email: partner.email,
          frequency: partner.frequency,
          amountEtb: partner.amountEtb,
          nextDueDate: partner.nextDueDate,
          manageToken: partner.manageToken,
          baseUrl,
          bankName: config.bankName,
          accountNumber: config.accountNumber,
          accountHolder: config.accountHolder,
          contactPhones: config.contactPhones,
        });
        if (result.ok) sentCount += 1;
        else failedCount += 1;
        continue;
      }

      const reminderType =
        parsed.data.mode === "ENCOURAGEMENT"
          ? "ENCOURAGEMENT"
          : partner.nextDueDate <= now
            ? "DUE"
            : "UPCOMING";

      const result = await dispatchPartnerReminderEmail({
        partner,
        type: reminderType,
        baseUrl,
        customSubject: parsed.data.subject,
        customMessage: parsed.data.message,
      });

      if (result.ok) sentCount += 1;
      else failedCount += 1;
    }

    return NextResponse.json({
      success: true,
      sentCount,
      failedCount,
      message:
        failedCount === 0
          ? `Sent ${sentCount} reminder email(s).`
          : `Sent ${sentCount} email(s), ${failedCount} failed (check SMTP_USER / SMTP_PASS and reminder logs).`,
    });
  } catch (error) {
    console.error("Admin reminders POST error:", error);
    return NextResponse.json(
      { error: "Unable to send reminders." },
      { status: 500 }
    );
  }
}

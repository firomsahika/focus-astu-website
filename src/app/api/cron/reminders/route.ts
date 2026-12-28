import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dispatchPartnerReminderEmail } from "@/lib/partnership-reminders";
import { getRequestBaseUrl } from "@/lib/email";

export const dynamic = "force-dynamic";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const now = new Date();
    const upcomingWindowEnd = new Date(now.getTime() + 3 * MS_PER_DAY);
    const dedupeCutoff = new Date(now.getTime() - 7 * MS_PER_DAY);

    const candidatePartners = await prisma.partner.findMany({
      where: {
        status: "ACTIVE",
        nextDueDate: {
          lte: upcomingWindowEnd,
        },
      },
      include: {
        reminders: {
          where: {
            sentAt: { gte: dedupeCutoff },
            type: { in: ["UPCOMING", "DUE"] },
            status: "SENT",
          },
          select: { type: true, sentAt: true },
        },
        contributions: {
          where: { status: "PENDING" },
          select: { id: true },
          take: 1,
        },
      },
    });

    let sent = 0;
    let skipped = 0;
    let failed = 0;
    const baseUrl = getRequestBaseUrl(request);

    for (const partner of candidatePartners) {
      if (partner.contributions.length > 0) {
        skipped += 1;
        continue;
      }

      const reminderType = partner.nextDueDate <= now ? "DUE" : "UPCOMING";
      const alreadySentRecently = partner.reminders.some(
        (log) => log.type === reminderType
      );

      if (alreadySentRecently) {
        skipped += 1;
        continue;
      }

      const result = await dispatchPartnerReminderEmail({
        partner,
        type: reminderType,
        baseUrl,
      });

      if (result.ok) sent += 1;
      else failed += 1;
    }

    return NextResponse.json({
      success: true,
      checked: candidatePartners.length,
      sent,
      skipped,
      failed,
    });
  } catch (error) {
    console.error("Cron reminders error:", error);
    return NextResponse.json(
      { error: "Cron reminder job failed." },
      { status: 500 }
    );
  }
}

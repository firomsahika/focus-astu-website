import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { partnerResendLinkSchema } from "@/lib/validation";
import { getOrCreatePartnershipConfig } from "@/lib/partnership-server";
import { getRequestBaseUrl } from "@/lib/email";
import { sendAndLogWelcomeEmail } from "@/lib/partnership-reminders";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = partnerResendLinkSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid email." },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const [partner, config] = await Promise.all([
      prisma.partner.findFirst({
        where: {
          email: normalizedEmail,
          status: { not: "INACTIVE" },
        },
        orderBy: { createdAt: "desc" },
      }),
      getOrCreatePartnershipConfig(),
    ]);

    if (!partner) {
      return NextResponse.json(
        {
          error:
            "No active partnership was found for that email address. Please check your spelling or register below.",
        },
        { status: 404 }
      );
    }

    const cooldownCutoff = new Date(Date.now() - 2 * 60 * 1000);
    const recentWelcome = await prisma.reminderLog.findFirst({
      where: {
        partnerId: partner.id,
        type: "WELCOME",
        status: "SENT",
        sentAt: { gte: cooldownCutoff },
      },
      select: { id: true },
    });

    if (recentWelcome) {
      return NextResponse.json(
        {
          error:
            "A manage link was already sent to this address less than 2 minutes ago. Please check your Inbox and Spam/Promotions folder.",
        },
        { status: 429 }
      );
    }

    const emailResult = await sendAndLogWelcomeEmail({
      partnerId: partner.id,
      fullName: partner.fullName,
      email: partner.email,
      frequency: partner.frequency,
      amountEtb: partner.amountEtb,
      nextDueDate: partner.nextDueDate,
      manageToken: partner.manageToken,
      baseUrl: getRequestBaseUrl(request),
      bankName: config.bankName,
      accountNumber: config.accountNumber,
      accountHolder: config.accountHolder,
      contactPhones: config.contactPhones,
    });

    if (!emailResult.ok) {
      return NextResponse.json(
        {
          error:
            "We could not deliver the email right now. Please contact our partnership team so they can share your manage link directly.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Your personal partnership manage link has been sent. Please check your Inbox (and Spam/Promotions folder if you don't see it right away).",
    });
  } catch (error) {
    console.error("Resend manage link error:", error);
    return NextResponse.json(
      { error: "Unable to resend manage link right now." },
      { status: 500 }
    );
  }
}

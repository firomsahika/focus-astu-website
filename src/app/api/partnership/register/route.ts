import { after, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { partnerRegistrationSchema } from "@/lib/validation";
import {
  calculateNextDueDate,
  FREQUENCY_META,
  type ContributionFrequencyValue,
} from "@/lib/partnership";
import {
  createManageToken,
  getOrCreatePartnershipConfig,
} from "@/lib/partnership-server";
import {
  buildWelcomeEmail,
  getAppBaseUrl,
  sendPartnershipEmail,
} from "@/lib/email";
import {
  parseUploadedReceipt,
  type ParsedReceiptUpload,
} from "@/lib/receipt-server";

async function sendAndLogWelcomeEmail(params: {
  partnerId: string;
  fullName: string;
  email: string;
  frequency: ContributionFrequencyValue;
  amountEtb: number;
  nextDueDate: Date;
  manageToken: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  contactPhones: string;
}) {
  const emailContent = buildWelcomeEmail({
    fullName: params.fullName,
    frequency: params.frequency,
    amountEtb: params.amountEtb,
    nextDueDate: params.nextDueDate,
    manageToken: params.manageToken,
    bankName: params.bankName,
    accountNumber: params.accountNumber,
    accountHolder: params.accountHolder,
    contactPhones: params.contactPhones,
  });

  const emailResult = await sendPartnershipEmail({
    to: params.email,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text,
  });

  await prisma.reminderLog
    .create({
      data: {
        partnerId: params.partnerId,
        channel: "EMAIL",
        type: "WELCOME",
        recipientEmail: params.email,
        subject: emailContent.subject,
        status: emailResult.ok ? "SENT" : "FAILED",
        errorMessage: emailResult.error || null,
      },
    })
    .catch((logErr) => {
      console.error("Failed to record welcome email log:", logErr);
    });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let rawPayload: Record<string, unknown> = {};
    let uploadedReceipt: ParsedReceiptUpload | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawPayload = {
        fullName: formData.get("fullName"),
        showcaseName: formData.get("showcaseName") ?? "",
        email: formData.get("email"),
        phoneNumber: formData.get("phoneNumber"),
        tgUsername: formData.get("tgUsername") ?? "",
        affiliation: formData.get("affiliation"),
        graduationBatch: formData.get("graduationBatch") ?? "",
        location: formData.get("location") ?? "",
        frequency: formData.get("frequency"),
        amountEtb: formData.get("amountEtb"),
        isCustomAmount: formData.get("isCustomAmount") === "true",
        showInShowcase: formData.has("showInShowcase")
          ? formData.get("showInShowcase") === "true"
          : true,
      };

      try {
        uploadedReceipt = await parseUploadedReceipt(formData.get("receipt"));
      } catch (uploadError) {
        return NextResponse.json(
          {
            error:
              uploadError instanceof Error
                ? uploadError.message
                : "Invalid receipt file.",
          },
          { status: 400 }
        );
      }
    } else {
      rawPayload = await request.json();
    }

    const parsed = partnerRegistrationSchema.safeParse(rawPayload);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid partnership registration data.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedEmail = data.email.toLowerCase();

    const [config, existingPartner] = await Promise.all([
      getOrCreatePartnershipConfig(),
      prisma.partner.findFirst({
        where: { email: normalizedEmail },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    if (existingPartner && existingPartner.status !== "INACTIVE") {
      const cooldownCutoff = new Date(Date.now() - 10 * 60 * 1000);
      const recentWelcome = await prisma.reminderLog.findFirst({
        where: {
          partnerId: existingPartner.id,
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
              "This email is already registered as a partner. Please check your inbox for your manage link (another link can be requested after 10 minutes).",
          },
          { status: 409 }
        );
      }

      after(async () => {
        await sendAndLogWelcomeEmail({
          partnerId: existingPartner.id,
          fullName: existingPartner.fullName,
          email: existingPartner.email,
          frequency: existingPartner.frequency,
          amountEtb: existingPartner.amountEtb,
          nextDueDate: existingPartner.nextDueDate,
          manageToken: existingPartner.manageToken,
          bankName: config.bankName,
          accountNumber: config.accountNumber,
          accountHolder: config.accountHolder,
          contactPhones: config.contactPhones,
        });
      });

      return NextResponse.json(
        {
          error:
            "This email is already registered as a partner. We have resent your personal manage link to your inbox.",
        },
        { status: 409 }
      );
    }

    const now = new Date();
    const nextDueDate = calculateNextDueDate(now, data.frequency);
    const manageToken = createManageToken();
    const presets = FREQUENCY_META[data.frequency].presets;
    const isCustomAmount =
      data.isCustomAmount || !presets.includes(data.amountEtb);

    const partner = await prisma.partner.create({
      data: {
        fullName: data.fullName,
        showcaseName: data.showcaseName || null,
        email: normalizedEmail,
        phoneNumber: data.phoneNumber,
        tgUsername: data.tgUsername || null,
        affiliation: data.affiliation,
        graduationBatch: data.graduationBatch || null,
        location: data.location || null,
        frequency: data.frequency,
        amountEtb: data.amountEtb,
        isCustomAmount,
        status: "ACTIVE",
        showInShowcase: data.showInShowcase,
        startDate: now,
        nextDueDate,
        manageToken,
        ...(uploadedReceipt
          ? {
              contributions: {
                create: {
                  amountEtb: data.amountEtb,
                  method: "CBE",
                  status: "PENDING",
                  note: "Receipt uploaded during partner registration",
                  receipt: {
                    create: {
                      fileName: uploadedReceipt.fileName,
                      mimeType: uploadedReceipt.mimeType,
                      sizeBytes: uploadedReceipt.sizeBytes,
                      data: uploadedReceipt.data,
                    },
                  },
                },
              },
            }
          : {}),
      },
    });

    after(async () => {
      await sendAndLogWelcomeEmail({
        partnerId: partner.id,
        fullName: partner.fullName,
        email: partner.email,
        frequency: partner.frequency,
        amountEtb: partner.amountEtb,
        nextDueDate: partner.nextDueDate,
        manageToken: partner.manageToken,
        bankName: config.bankName,
        accountNumber: config.accountNumber,
        accountHolder: config.accountHolder,
        contactPhones: config.contactPhones,
      });
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "Welcome to FOCUS ASTU Partnership! Your commitment has been registered.",
        partner: {
          id: partner.id,
          fullName: partner.fullName,
          frequency: partner.frequency,
          amountEtb: partner.amountEtb,
          nextDueDate: partner.nextDueDate,
          showInShowcase: partner.showInShowcase,
        },
        managePath: `/partnership/manage?token=${encodeURIComponent(partner.manageToken)}`,
        manageUrl: `${getAppBaseUrl()}/partnership/manage?token=${encodeURIComponent(partner.manageToken)}`,
        bankConfig: {
          bankName: config.bankName,
          accountNumber: config.accountNumber,
          accountHolder: config.accountHolder,
          contactPhones: config.contactPhones,
        },
        emailQueued: true,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Partner registration error:", error);
    return NextResponse.json(
      {
        error: "Something went wrong while registering your partnership.",
      },
      { status: 500 }
    );
  }
}

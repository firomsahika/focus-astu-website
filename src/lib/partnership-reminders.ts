import { prisma } from "@/lib/prisma";
import {
  buildEncouragementEmail,
  buildReminderEmail,
  buildWelcomeEmail,
  sendPartnershipEmail,
  type EmailSendResult,
} from "@/lib/email";
import { getOrCreatePartnershipConfig } from "@/lib/partnership-server";
import type { ContributionFrequencyValue } from "@/lib/partnership";

type PartnerEmailTarget = {
  id: string;
  fullName: string;
  email: string;
  frequency: ContributionFrequencyValue;
  amountEtb: number;
  nextDueDate: Date;
  manageToken: string;
};

export async function sendAndLogWelcomeEmail(params: {
  partnerId: string;
  fullName: string;
  email: string;
  frequency: ContributionFrequencyValue;
  amountEtb: number;
  nextDueDate: Date;
  manageToken: string;
  baseUrl?: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  contactPhones: string;
}): Promise<EmailSendResult> {
  const emailContent = buildWelcomeEmail({
    fullName: params.fullName,
    frequency: params.frequency,
    amountEtb: params.amountEtb,
    nextDueDate: params.nextDueDate,
    manageToken: params.manageToken,
    baseUrl: params.baseUrl,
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

  return emailResult;
}

export async function dispatchPartnerReminderEmail(params: {
  partner: PartnerEmailTarget;
  type: "UPCOMING" | "DUE" | "ENCOURAGEMENT";
  baseUrl?: string;
  customSubject?: string;
  customMessage?: string;
}) {
  const config = await getOrCreatePartnershipConfig();
  const { partner, type } = params;

  const emailPayload =
    type === "ENCOURAGEMENT"
      ? buildEncouragementEmail({
          fullName: partner.fullName,
          subject:
            params.customSubject ||
            "Thank You for Standing With FOCUS ASTU",
          message:
            params.customMessage ||
            "Thank you for your faithful partnership with FOCUS ASTU. What may seem small in one person's hands becomes a great blessing when we stand together.",
          manageToken: partner.manageToken,
          baseUrl: params.baseUrl,
        })
      : buildReminderEmail(
          {
            fullName: partner.fullName,
            frequency: partner.frequency,
            amountEtb: partner.amountEtb,
            nextDueDate: partner.nextDueDate,
            manageToken: partner.manageToken,
            baseUrl: params.baseUrl,
            bankName: config.bankName,
            accountNumber: config.accountNumber,
            accountHolder: config.accountHolder,
            contactPhones: config.contactPhones,
          },
          type
        );

  const result = await sendPartnershipEmail({
    to: partner.email,
    subject: emailPayload.subject,
    html: emailPayload.html,
    text: emailPayload.text,
  });

  await prisma.reminderLog.create({
    data: {
      partnerId: partner.id,
      channel: "EMAIL",
      type,
      recipientEmail: partner.email,
      subject: emailPayload.subject,
      status: result.ok ? "SENT" : "FAILED",
      errorMessage: result.error || null,
    },
  });

  return result;
}

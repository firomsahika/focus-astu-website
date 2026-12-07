import { prisma } from "@/lib/prisma";
import {
  buildEncouragementEmail,
  buildReminderEmail,
  sendPartnershipEmail,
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

export async function dispatchPartnerReminderEmail(params: {
  partner: PartnerEmailTarget;
  type: "UPCOMING" | "DUE" | "ENCOURAGEMENT";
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
            "Thank You for Standing With FOCUS ASTU!",
          message:
            params.customMessage ||
            "Thank you for your faithful partnership with FOCUS ASTU. What may seem small in one person's hands becomes a great blessing when we stand together!",
          manageToken: partner.manageToken,
        })
      : buildReminderEmail(
          {
            fullName: partner.fullName,
            frequency: partner.frequency,
            amountEtb: partner.amountEtb,
            nextDueDate: partner.nextDueDate,
            manageToken: partner.manageToken,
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

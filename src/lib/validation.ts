import { z } from "zod";

export const registrationSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required."),
  phoneNumber: z.string().trim().min(7, "Phone number is required."),
  tgUsername: z.string().trim().min(2, "Telegram username is required."),
  location: z.string().trim().min(2, "Location/city is required."),
  batch: z.string().trim().min(2, "Batch is required."),
  faculty: z.string().trim().min(2, "Faculty is required."),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(6, "Password is required."),
});

export const adminPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters long."),
    confirmPassword: z.string().min(8, "Please confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const partnerRegistrationSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required."),
  showcaseName: z.string().trim().max(80).optional().default(""),
  email: z.string().trim().email("Enter a valid email address."),
  phoneNumber: z.string().trim().min(7, "Phone number is required."),
  tgUsername: z.string().trim().optional().default(""),
  affiliation: z.enum(["ALUMNI", "SUPPORTER"]),
  graduationBatch: z.string().trim().optional().default(""),
  location: z.string().trim().optional().default(""),
  frequency: z.enum([
    "MONTHLY",
    "EVERY_3_MONTHS",
    "EVERY_6_MONTHS",
    "YEARLY",
  ]),
  amountEtb: z.coerce
    .number()
    .int("Contribution amount must be a whole number.")
    .min(50, "Minimum contribution is 50 ETB.")
    .max(10000000, "Please enter a valid ETB amount."),
  isCustomAmount: z.boolean().optional().default(false),
  showInShowcase: z.boolean().optional().default(true),
  initialReference: z.string().trim().optional().default(""),
});

export const partnerManageUpdateSchema = z.object({
  token: z.string().trim().min(10, "Valid management token is required."),
  frequency: z
    .enum(["MONTHLY", "EVERY_3_MONTHS", "EVERY_6_MONTHS", "YEARLY"])
    .optional(),
  amountEtb: z.coerce
    .number()
    .int("Contribution amount must be a whole number.")
    .min(50, "Minimum contribution is 50 ETB.")
    .max(10000000, "Please enter a valid ETB amount.")
    .optional(),
  isCustomAmount: z.boolean().optional(),
  showcaseName: z.string().trim().max(80).optional(),
  showInShowcase: z.boolean().optional(),
});

export const partnerReceiptSubmissionSchema = z.object({
  token: z.string().trim().min(10, "Valid management token is required."),
  amountEtb: z.coerce
    .number()
    .int("Contribution amount must be a whole number.")
    .min(50, "Minimum contribution is 50 ETB.")
    .max(10000000, "Please enter a valid ETB amount."),
  method: z.enum(["CBE", "CASH", "OTHER"]).default("CBE"),
  note: z.string().trim().max(500).optional().default(""),
});

export const partnerResendLinkSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const adminPartnerPatchSchema = z.object({
  id: z.string().min(1, "Partner ID is required."),
  status: z.enum(["ACTIVE", "PAUSED", "INACTIVE"]).optional(),
  frequency: z
    .enum(["MONTHLY", "EVERY_3_MONTHS", "EVERY_6_MONTHS", "YEARLY"])
    .optional(),
  amountEtb: z.coerce.number().int().min(50).max(10000000).optional(),
  showInShowcase: z.boolean().optional(),
});

export const adminContributionCreateSchema = z.object({
  partnerId: z.string().min(1, "Partner is required."),
  amountEtb: z.coerce
    .number()
    .int("Amount must be a whole number.")
    .min(1, "Amount must be greater than 0."),
  method: z.enum(["CBE", "CASH", "OTHER"]).default("CBE"),
  referenceNumber: z.string().trim().optional().default(""),
  note: z.string().trim().max(500).optional().default(""),
  paidAt: z.string().optional(),
});

export const adminContributionReviewSchema = z.object({
  id: z.string().min(1, "Contribution ID is required."),
  status: z.enum(["PENDING", "VERIFIED", "REJECTED"]),
  note: z.string().trim().max(500).optional(),
});

export const partnershipUpdateSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3, "Title is required.").max(140),
  category: z.enum(["ANNOUNCEMENT", "MINISTRY_ACTIVITY", "MILESTONE"]),
  summary: z.string().trim().min(10, "Summary is required.").max(320),
  content: z.string().trim().min(10, "Content is required."),
  isPublished: z.boolean().default(true),
});

export const partnershipConfigSchema = z.object({
  targetPartnersCount: z.coerce.number().int().min(1).max(100000),
  bankName: z.string().trim().min(2),
  accountNumber: z.string().trim().min(4),
  accountHolder: z.string().trim().min(2),
  contactPhones: z.string().trim().min(5),
});

export const adminReminderSendSchema = z.object({
  mode: z.enum(["WELCOME", "DUE_REMINDER", "ENCOURAGEMENT"]),
  partnerIds: z.array(z.string().min(1)).min(1, "Select at least one partner."),
  subject: z.string().trim().optional().default(""),
  message: z.string().trim().optional().default(""),
});

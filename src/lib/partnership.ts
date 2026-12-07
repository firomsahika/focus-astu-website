export const CONTRIBUTION_FREQUENCIES = [
  "MONTHLY",
  "EVERY_3_MONTHS",
  "EVERY_6_MONTHS",
  "YEARLY",
] as const;

export type ContributionFrequencyValue = (typeof CONTRIBUTION_FREQUENCIES)[number];

export const PARTNER_AFFILIATIONS = ["ALUMNI", "SUPPORTER"] as const;
export type PartnerAffiliationValue = (typeof PARTNER_AFFILIATIONS)[number];

export const PARTNER_STATUSES = ["ACTIVE", "PAUSED", "INACTIVE"] as const;
export type PartnerStatusValue = (typeof PARTNER_STATUSES)[number];

export const PAYMENT_METHODS = ["CBE", "CASH", "OTHER"] as const;
export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number];

export const CONTRIBUTION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
export type ContributionStatusValue = (typeof CONTRIBUTION_STATUSES)[number];

export const UPDATE_CATEGORIES = [
  "ANNOUNCEMENT",
  "MINISTRY_ACTIVITY",
  "MILESTONE",
] as const;
export type UpdateCategoryValue = (typeof UPDATE_CATEGORIES)[number];

export const FREQUENCY_META: Record<
  ContributionFrequencyValue,
  { label: string; shortLabel: string; months: number; presets: number[] }
> = {
  MONTHLY: {
    label: "Monthly",
    shortLabel: "Monthly",
    months: 1,
    presets: [100, 300, 500, 1000, 1500, 2000, 5000],
  },
  EVERY_3_MONTHS: {
    label: "Every 3 Months",
    shortLabel: "3 Months",
    months: 3,
    presets: [300, 500, 1000, 1500, 2000, 5000, 8000],
  },
  EVERY_6_MONTHS: {
    label: "Every 6 Months",
    shortLabel: "6 Months",
    months: 6,
    presets: [500, 1000, 1500, 2000, 3000, 5000, 10000],
  },
  YEARLY: {
    label: "Yearly",
    shortLabel: "Yearly",
    months: 12,
    presets: [1000, 2000, 5000, 10000, 15000],
  },
};

export const AFFILIATION_LABELS: Record<PartnerAffiliationValue, string> = {
  ALUMNI: "FOCUS ASTU Alumni",
  SUPPORTER: "Friend & Supporter",
};

export const UPDATE_CATEGORY_LABELS: Record<UpdateCategoryValue, string> = {
  ANNOUNCEMENT: "Announcement",
  MINISTRY_ACTIVITY: "Ministry Activity",
  MILESTONE: "Milestone",
};

export const MINISTRY_PURPOSES = [
  {
    title: "Evangelism & Gospel Outreach",
    description:
      "Equipping students to share the Gospel on campus and through mission outreaches.",
  },
  {
    title: "Chapel & Fellowship House Rental",
    description:
      "Sustaining a welcoming space where students gather to worship, pray, and grow together.",
  },
  {
    title: "Spiritual Programs & Discipleship",
    description:
      "Supporting Bible study circles, discipleship tracks, and leadership mentoring.",
  },
  {
    title: "Fellowship Activities & Events",
    description:
      "Powering Friday fellowships, Agape gatherings, conferences, and campus-wide programs.",
  },
  {
    title: "Ministry & Organizational Needs",
    description:
      "Covering essential operational and ministry resources that keep the fellowship strong.",
  },
] as const;

export const DEFAULT_PARTNERSHIP_CONFIG = {
  targetPartnersCount: 100,
  bankName: "Commercial Bank of Ethiopia (CBE)",
  accountNumber: "1000626655247",
  accountHolder: "Focus Ministry ASTU",
  contactPhones: "+251903721164 / +251960379119",
};

/**
 * Adds whole calendar months while clamping to the end of the target month
 * so dates like Jan 31 advance to Feb 28/29 instead of rolling into March.
 */
export function calculateNextDueDate(
  fromDate: Date,
  frequency: ContributionFrequencyValue
): Date {
  const monthsToAdd = FREQUENCY_META[frequency].months;
  const result = new Date(fromDate.getTime());
  const originalDay = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + monthsToAdd);

  const lastDayOfTargetMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(originalDay, lastDayOfTargetMonth));
  return result;
}

export function formatEtb(amount: number): string {
  return `${amount.toLocaleString("en-US")} ETB`;
}

export type ParticipationLevel = "green" | "yellow" | "red";

export type ParticipationSummary = {
  level: ParticipationLevel;
  label: string;
  description: string;
};

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Computes the green/yellow/red participation indicator for a partner without
 * exposing any individual contribution amounts.
 */
export function getParticipationStatus(
  partner: {
    status: PartnerStatusValue;
    startDate: Date | string;
    nextDueDate: Date | string;
    lastContributionAt: Date | string | null;
    hasPendingContribution?: boolean;
  },
  now: Date = new Date()
): ParticipationSummary {
  if (partner.status === "INACTIVE") {
    return {
      level: "red",
      label: "Needs Renewal",
      description: "Partnership currently inactive",
    };
  }

  if (partner.status === "PAUSED") {
    return {
      level: "yellow",
      label: "Paused",
      description: "Temporarily paused by partner",
    };
  }

  const nextDue = new Date(partner.nextDueDate);
  const started = new Date(partner.startDate);
  const daysUntilDue = Math.ceil((nextDue.getTime() - now.getTime()) / MS_PER_DAY);
  const daysSinceJoin = Math.floor((now.getTime() - started.getTime()) / MS_PER_DAY);

  if (partner.hasPendingContribution) {
    return {
      level: "yellow",
      label: "Pending Verification",
      description: "Transfer submitted and awaiting confirmation",
    };
  }

  if (!partner.lastContributionAt) {
    if (daysSinceJoin <= 14) {
      return {
        level: "yellow",
        label: "New Partner",
        description: "Joined recently — awaiting first contribution",
      };
    }

    return {
      level: "red",
      label: "Awaiting First Gift",
      description: "First contribution is ready for follow-up",
    };
  }

  if (daysUntilDue < 0) {
    return {
      level: "red",
      label: "Due for Renewal",
      description: "Current cycle has passed due date",
    };
  }

  if (daysUntilDue <= 7) {
    return {
      level: "yellow",
      label: "Due Soon",
      description: "Upcoming renewal within 7 days",
    };
  }

  return {
    level: "green",
    label: "Active & Up to Date",
    description: "Participating consistently in current cycle",
  };
}

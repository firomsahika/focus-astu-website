-- CreateEnum
CREATE TYPE "PartnerAffiliation" AS ENUM ('ALUMNI', 'SUPPORTER');

-- CreateEnum
CREATE TYPE "ContributionFrequency" AS ENUM ('MONTHLY', 'EVERY_3_MONTHS', 'EVERY_6_MONTHS', 'YEARLY');

-- CreateEnum
CREATE TYPE "PartnerStatus" AS ENUM ('ACTIVE', 'PAUSED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CBE', 'CASH', 'OTHER');

-- CreateEnum
CREATE TYPE "ContributionStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReminderChannel" AS ENUM ('EMAIL');

-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('WELCOME', 'UPCOMING', 'DUE', 'ENCOURAGEMENT');

-- CreateEnum
CREATE TYPE "ReminderDeliveryStatus" AS ENUM ('SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "UpdateCategory" AS ENUM ('ANNOUNCEMENT', 'MINISTRY_ACTIVITY', 'MILESTONE');

-- CreateTable
CREATE TABLE "Partner" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "tgUsername" TEXT,
    "affiliation" "PartnerAffiliation" NOT NULL DEFAULT 'ALUMNI',
    "graduationBatch" TEXT,
    "location" TEXT,
    "frequency" "ContributionFrequency" NOT NULL,
    "amountEtb" INTEGER NOT NULL,
    "isCustomAmount" BOOLEAN NOT NULL DEFAULT false,
    "status" "PartnerStatus" NOT NULL DEFAULT 'ACTIVE',
    "showInShowcase" BOOLEAN NOT NULL DEFAULT true,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextDueDate" TIMESTAMP(3) NOT NULL,
    "lastContributionAt" TIMESTAMP(3),
    "verifiedContributionsCount" INTEGER NOT NULL DEFAULT 0,
    "manageToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Partner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contribution" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "amountEtb" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL DEFAULT 'CBE',
    "referenceNumber" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ContributionStatus" NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "verifiedByEmail" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderLog" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "channel" "ReminderChannel" NOT NULL DEFAULT 'EMAIL',
    "type" "ReminderType" NOT NULL,
    "recipientEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" "ReminderDeliveryStatus" NOT NULL DEFAULT 'SENT',
    "errorMessage" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReminderLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnershipUpdate" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "UpdateCategory" NOT NULL DEFAULT 'ANNOUNCEMENT',
    "summary" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnershipUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnershipConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "targetPartnersCount" INTEGER NOT NULL DEFAULT 100,
    "bankName" TEXT NOT NULL DEFAULT 'Commercial Bank of Ethiopia (CBE)',
    "accountNumber" TEXT NOT NULL DEFAULT '1000626655247',
    "accountHolder" TEXT NOT NULL DEFAULT 'Focus Ministry ASTU',
    "contactPhones" TEXT NOT NULL DEFAULT '+251903721164 / +251960379119',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnershipConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Partner_manageToken_key" ON "Partner"("manageToken");

-- CreateIndex
CREATE INDEX "Partner_email_idx" ON "Partner"("email");

-- CreateIndex
CREATE INDEX "Partner_status_showInShowcase_idx" ON "Partner"("status", "showInShowcase");

-- CreateIndex
CREATE INDEX "Partner_nextDueDate_idx" ON "Partner"("nextDueDate");

-- CreateIndex
CREATE INDEX "Contribution_partnerId_status_idx" ON "Contribution"("partnerId", "status");

-- CreateIndex
CREATE INDEX "Contribution_paidAt_idx" ON "Contribution"("paidAt");

-- CreateIndex
CREATE INDEX "ReminderLog_partnerId_type_sentAt_idx" ON "ReminderLog"("partnerId", "type", "sentAt");

-- CreateIndex
CREATE INDEX "PartnershipUpdate_isPublished_publishedAt_idx" ON "PartnershipUpdate"("isPublished", "publishedAt");

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

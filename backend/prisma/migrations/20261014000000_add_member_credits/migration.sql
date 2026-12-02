-- CreateEnum
CREATE TYPE "CreditBatchSource" AS ENUM ('PAYMENT', 'BACKFILL', 'MANUAL');

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "creditsPerPeriod" INTEGER NOT NULL DEFAULT 12,
ADD COLUMN     "creditValidityDays" INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE "Checkin" ADD COLUMN     "creditBatchId" TEXT,
ADD COLUMN     "creditBalanceAfter" INTEGER;

-- CreateTable
CREATE TABLE "MemberCreditBatch" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "creditsGranted" INTEGER NOT NULL,
    "creditsUsed" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "source" "CreditBatchSource" NOT NULL DEFAULT 'MANUAL',
    "paymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemberCreditBatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MemberCreditBatch_memberId_expiresAt_idx" ON "MemberCreditBatch"("memberId", "expiresAt");

-- CreateIndex
CREATE INDEX "MemberCreditBatch_expiresAt_idx" ON "MemberCreditBatch"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "MemberCreditBatch_paymentId_key" ON "MemberCreditBatch"("paymentId");

-- CreateIndex
CREATE INDEX "Checkin_creditBatchId_idx" ON "Checkin"("creditBatchId");

-- AddForeignKey
ALTER TABLE "MemberCreditBatch" ADD CONSTRAINT "MemberCreditBatch_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Checkin" ADD CONSTRAINT "Checkin_creditBatchId_fkey" FOREIGN KEY ("creditBatchId") REFERENCES "MemberCreditBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

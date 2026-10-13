-- CreateEnum
CREATE TYPE "CheckinMethod" AS ENUM ('QR', 'REMOTE', 'MANUAL');

-- CreateEnum
CREATE TYPE "QrCredentialType" AS ENUM ('PERMANENT', 'DYNAMIC');

-- AlterTable
ALTER TABLE "Checkin" ADD COLUMN "idempotencyKey" TEXT,
ADD COLUMN "method" "CheckinMethod" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN "qrCredentialId" TEXT,
ADD COLUMN "registeredBy" TEXT;

-- CreateTable
CREATE TABLE "QrCredential" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "tokenEnc" TEXT,
    "type" "QrCredentialType" NOT NULL DEFAULT 'PERMANENT',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "usedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "QrCredential_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QrCredential_active_idx" ON "QrCredential"("active");

-- CreateIndex
CREATE INDEX "QrCredential_memberId_idx" ON "QrCredential"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "QrCredential_tokenHash_key" ON "QrCredential"("tokenHash");

-- CreateIndex
CREATE INDEX "Checkin_method_idx" ON "Checkin"("method");

-- CreateIndex
CREATE UNIQUE INDEX "Checkin_idempotencyKey_key" ON "Checkin"("idempotencyKey");

-- AddForeignKey
ALTER TABLE "QrCredential" ADD CONSTRAINT "QrCredential_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
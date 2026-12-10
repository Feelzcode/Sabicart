-- CreateEnum
CREATE TYPE "PurchaseKind" AS ENUM ('PLAN', 'SLOTS', 'TEMPLATE', 'BADGE', 'DOMAIN_CONNECT', 'DOMAIN_NEW', 'WA_CREDITS');

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'DUPLICATE', 'REFUNDED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "planVersion" INTEGER NOT NULL DEFAULT 2;

-- Everyone who joined before the new limits keeps what they were promised (Starter: 25 products).
UPDATE "User" SET "planVersion" = 1;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "scheduledPlan" "Plan",
ADD COLUMN     "periodStart" TIMESTAMP(3),
ADD COLUMN     "paidAmount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "credit" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "cardAuthEnc" TEXT,
ADD COLUMN     "cardEmail" TEXT,
ADD COLUMN     "cardBrand" TEXT,
ADD COLUMN     "cardLast4" VARCHAR(4),
ADD COLUMN     "cardExp" VARCHAR(7),
ADD COLUMN     "autoRenew" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "renewTries" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "remindedAt" TIMESTAMP(3),
ADD COLUMN     "grantedById" TEXT,
ADD COLUMN     "grantNote" TEXT;

-- CreateTable
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "storeId" TEXT,
    "kind" "PurchaseKind" NOT NULL,
    "item" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "creditUsed" INTEGER NOT NULL DEFAULT 0,
    "checkout" TEXT NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'PENDING',
    "meta" JSONB,
    "expiresAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "slotKey" TEXT,
    "tplKey" TEXT,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaLedger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "ref" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WaLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_slotKey_key" ON "Purchase"("slotKey");

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_tplKey_key" ON "Purchase"("tplKey");

-- CreateIndex
CREATE INDEX "Purchase_checkout_idx" ON "Purchase"("checkout");

-- CreateIndex
CREATE INDEX "Purchase_userId_createdAt_idx" ON "Purchase"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Purchase_storeId_idx" ON "Purchase"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "WaLedger_ref_key" ON "WaLedger"("ref");

-- CreateIndex
CREATE INDEX "WaLedger_userId_idx" ON "WaLedger"("userId");

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaLedger" ADD CONSTRAINT "WaLedger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

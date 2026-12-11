-- CreateEnum
CREATE TYPE "DeliveryMethod" AS ENUM ('FIXED', 'QUOTE', 'RIDER', 'PICKUP');
CREATE TYPE "DeliveryFeeStatus" AS ENUM ('NEEDED', 'SENT', 'CHECKING', 'PAID');
CREATE TYPE "RefundStatus" AS ENUM ('PROCESSING', 'REFUNDED', 'FAILED', 'SELLER_TO_REFUND', 'SELLER_SENT', 'DISPUTED');
CREATE TYPE "PaymentPurpose" AS ENUM ('ORDER', 'DELIVERY');

-- AlterTable
ALTER TABLE "DeliveryZone" ADD COLUMN "method" "DeliveryMethod" NOT NULL DEFAULT 'FIXED',
ADD COLUMN "areas" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "eta" TEXT,
ADD COLUMN "deliveredBy" TEXT,
ADD COLUMN "feeLow" INTEGER,
ADD COLUMN "feeHigh" INTEGER,
ADD COLUMN "pickupAddress" TEXT;

-- Existing delivery areas become fixed-fee options; pickup stays pickup. Nothing else changes.
UPDATE "DeliveryZone" SET "method" = 'PICKUP' WHERE "isPickup" = true;

ALTER TABLE "Order" ADD COLUMN "deliveryMethod" "DeliveryMethod" NOT NULL DEFAULT 'FIXED',
ADD COLUMN "deliveryRange" TEXT,
ADD COLUMN "deliveryStatus" "DeliveryFeeStatus",
ADD COLUMN "deliveryDue" INTEGER,
ADD COLUMN "deliveryCourier" TEXT,
ADD COLUMN "deliveryEta" TEXT,
ADD COLUMN "deliveryNote" TEXT,
ADD COLUMN "deliveryRef" TEXT,
ADD COLUMN "deliverySentAt" TIMESTAMP(3),
ADD COLUMN "deliveryDueAt" TIMESTAMP(3),
ADD COLUMN "deliveryPaidAt" TIMESTAMP(3),
ADD COLUMN "refundStatus" "RefundStatus",
ADD COLUMN "refundAmount" INTEGER,
ADD COLUMN "refundNote" TEXT,
ADD COLUMN "refundUpdatedAt" TIMESTAMP(3);

UPDATE "Order" SET "deliveryMethod" = 'PICKUP' WHERE "deliveryZoneName" = 'Pickup';

CREATE UNIQUE INDEX "Order_deliveryRef_key" ON "Order"("deliveryRef");
CREATE INDEX "Order_deliveryStatus_deliveryDueAt_idx" ON "Order"("deliveryStatus", "deliveryDueAt");

ALTER TABLE "Payment" ADD COLUMN "purpose" "PaymentPurpose" NOT NULL DEFAULT 'ORDER';
ALTER TABLE "PaymentReceipt" ADD COLUMN "purpose" "PaymentPurpose" NOT NULL DEFAULT 'ORDER';

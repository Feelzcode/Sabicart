-- AlterTable
ALTER TABLE "PaymentSettings" ADD COLUMN     "onlineEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "showFirst" TEXT NOT NULL DEFAULT 'ONLINE',
ADD COLUMN     "transferEnabled" BOOLEAN NOT NULL DEFAULT false;

-- Existing stores keep working the way they were set up.
UPDATE "PaymentSettings" SET "transferEnabled" = true WHERE "mode" = 'MANUAL';
UPDATE "PaymentSettings" SET "onlineEnabled" = true WHERE "mode" IN ('SABI_PAY', 'OWN_PAYSTACK');

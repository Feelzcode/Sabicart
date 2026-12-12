-- Product configuration: prices on option choices, paid extras, buyer questions, and an order-line snapshot.
ALTER TABLE "OptionValue" ADD COLUMN "priceDelta" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN "extras" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Product" ADD COLUMN "questions" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "OrderItem" ADD COLUMN "config" JSONB;

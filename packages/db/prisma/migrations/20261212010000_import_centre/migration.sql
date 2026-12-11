ALTER TABLE "Product" ADD COLUMN "sku" TEXT;
CREATE INDEX "Product_storeId_sku_idx" ON "Product"("storeId", "sku");

CREATE TABLE "ImportJob" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "rows" INTEGER NOT NULL DEFAULT 0,
    "products" INTEGER NOT NULL DEFAULT 0,
    "added" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "hidden" INTEGER NOT NULL DEFAULT 0,
    "photosTotal" INTEGER NOT NULL DEFAULT 0,
    "photosDone" INTEGER NOT NULL DEFAULT 0,
    "photosFailed" INTEGER NOT NULL DEFAULT 0,
    "notImported" JSONB NOT NULL DEFAULT '[]',
    "addedIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "before" JSONB NOT NULL DEFAULT '[]',
    "photoQueue" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "undoneAt" TIMESTAMP(3),
    CONSTRAINT "ImportJob_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ImportJob_storeId_createdAt_idx" ON "ImportJob"("storeId", "createdAt");
CREATE INDEX "ImportJob_createdAt_idx" ON "ImportJob"("createdAt");
ALTER TABLE "ImportJob" ADD CONSTRAINT "ImportJob_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

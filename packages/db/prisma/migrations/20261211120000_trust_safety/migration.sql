CREATE TYPE "CaseStage" AS ENUM ('OPEN', 'OFFERED', 'DECLINED', 'ESCALATED', 'REFUND', 'REPLACEMENT', 'SELLER_WON', 'WITHDRAWN');
CREATE TYPE "CaseFrom" AS ENUM ('BUYER', 'SELLER', 'KOBACART');
CREATE TYPE "ReviewStatus" AS ENUM ('VISIBLE', 'PENDING', 'HIDDEN');
CREATE TYPE "ReviewFlag" AS ENUM ('AUTO', 'SELLER', 'BUYER');
CREATE TYPE "DataRequestType" AS ENUM ('DELETE', 'EXPORT', 'CORRECT');
CREATE TYPE "DataRequestStatus" AS ENUM ('PENDING_CODE', 'CONFIRMED', 'DONE', 'CANCELLED');

ALTER TABLE "User" ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3),
ADD COLUMN "policyAcceptedAt" TIMESTAMP(3),
ADD COLUMN "policyVersion" TEXT;

ALTER TABLE "Store" ADD COLUMN "trustedOverride" BOOLEAN;

CREATE TABLE "Case" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "photos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "stage" "CaseStage" NOT NULL DEFAULT 'OPEN',
    "offer" JSONB,
    "evidence" JSONB,
    "sellerFault" BOOLEAN,
    "outcome" TEXT,
    "decidedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    CONSTRAINT "Case_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Case_orderId_key" ON "Case"("orderId");
CREATE INDEX "Case_storeId_stage_idx" ON "Case"("storeId", "stage");
CREATE INDEX "Case_stage_createdAt_idx" ON "Case"("stage", "createdAt");
ALTER TABLE "Case" ADD CONSTRAINT "Case_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Case" ADD CONSTRAINT "Case_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CaseMessage" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "from" "CaseFrom" NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CaseMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CaseMessage_caseId_createdAt_idx" ON "CaseMessage"("caseId", "createdAt");
ALTER TABLE "CaseMessage" ADD CONSTRAINT "CaseMessage_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "sellerRating" INTEGER NOT NULL,
    "deliveryRating" INTEGER NOT NULL,
    "body" TEXT,
    "photoUrl" TEXT,
    "buyerName" TEXT NOT NULL,
    "productName" TEXT,
    "reply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "status" "ReviewStatus" NOT NULL DEFAULT 'VISIBLE',
    "flag" "ReviewFlag",
    "flagReason" TEXT,
    "hiddenReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Review_orderId_key" ON "Review"("orderId");
CREATE INDEX "Review_storeId_status_createdAt_idx" ON "Review"("storeId", "status", "createdAt");
CREATE INDEX "Review_flag_status_idx" ON "Review"("flag", "status");
ALTER TABLE "Review" ADD CONSTRAINT "Review_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "DataRequest" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "userId" TEXT,
    "type" "DataRequestType" NOT NULL,
    "status" "DataRequestStatus" NOT NULL DEFAULT 'PENDING_CODE',
    "codeHash" TEXT,
    "codeExpires" TIMESTAMP(3),
    "reason" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    CONSTRAINT "DataRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DataRequest_reference_key" ON "DataRequest"("reference");
CREATE INDEX "DataRequest_status_createdAt_idx" ON "DataRequest"("status", "createdAt");

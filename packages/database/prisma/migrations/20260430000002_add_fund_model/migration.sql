-- CreateEnum
CREATE TYPE "public"."FundStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'CLOSED');

-- CreateTable
CREATE TABLE "public"."Fund" (
    "id" TEXT NOT NULL,
    "fundRef" TEXT NOT NULL,
    "donorName" TEXT NOT NULL,
    "grantRef" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "amountCommitted" DOUBLE PRECISION NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "status" "public"."FundStatus" NOT NULL DEFAULT 'ACTIVE',
    "programmeId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Fund_fundRef_key" ON "public"."Fund"("fundRef");

-- CreateIndex
CREATE INDEX "Fund_status_idx" ON "public"."Fund"("status");

-- AlterTable — add fundId to Order
ALTER TABLE "public"."Order" ADD COLUMN "fundId" TEXT;

-- CreateIndex
CREATE INDEX "Order_fundId_idx" ON "public"."Order"("fundId");

-- AddForeignKey
ALTER TABLE "public"."Fund" ADD CONSTRAINT "Fund_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "public"."Programme"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "public"."Fund"("id") ON DELETE SET NULL ON UPDATE CASCADE;

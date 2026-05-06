-- Make Order.facilityId nullable
ALTER TABLE "public"."Order" ALTER COLUMN "facilityId" DROP NOT NULL;

-- Add participantId and magicTokenId to Order
ALTER TABLE "public"."Order" ADD COLUMN "participantId" TEXT;
ALTER TABLE "public"."Order" ADD COLUMN "magicTokenId" TEXT;
CREATE UNIQUE INDEX "Order_magicTokenId_key" ON "public"."Order"("magicTokenId");

-- Create enums
CREATE TYPE "public"."ParticipantType" AS ENUM ('PROVINCE', 'DISTRICT');
CREATE TYPE "public"."NotifyLevel" AS ENUM ('PROVINCE', 'DISTRICT', 'BOTH');
CREATE TYPE "public"."DemandWindowStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');
CREATE TYPE "public"."MagicTokenType" AS ENUM ('ORDER', 'POD');

-- Create Participant table
CREATE TABLE "public"."Participant" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" "public"."ParticipantType" NOT NULL,
  "parentId" TEXT,
  "province" TEXT NOT NULL,
  "contactName" TEXT NOT NULL,
  "contactEmail" TEXT,
  "contactPhone" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Participant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Participant_type_idx" ON "public"."Participant"("type");
CREATE INDEX "Participant_active_idx" ON "public"."Participant"("active");

ALTER TABLE "public"."Participant" ADD CONSTRAINT "Participant_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "public"."Participant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Create DemandWindow table
CREATE TABLE "public"."DemandWindow" (
  "id" TEXT NOT NULL,
  "declarationId" TEXT NOT NULL,
  "programmeId" TEXT,
  "notifyLevel" "public"."NotifyLevel" NOT NULL DEFAULT 'PROVINCE',
  "status" "public"."DemandWindowStatus" NOT NULL DEFAULT 'OPEN',
  "opensAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closesAt" TIMESTAMP(3) NOT NULL,
  "totalAvailable" INTEGER NOT NULL,
  "notes" TEXT,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DemandWindow_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public"."DemandWindow"
  ADD CONSTRAINT "DemandWindow_closesAt_after_opensAt"
  CHECK ("closesAt" > "opensAt");

CREATE INDEX "DemandWindow_status_idx" ON "public"."DemandWindow"("status");
CREATE INDEX "DemandWindow_programmeId_idx" ON "public"."DemandWindow"("programmeId");

ALTER TABLE "public"."DemandWindow" ADD CONSTRAINT "DemandWindow_declarationId_fkey"
  FOREIGN KEY ("declarationId") REFERENCES "public"."SupplierStockDeclaration"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."DemandWindow" ADD CONSTRAINT "DemandWindow_programmeId_fkey"
  FOREIGN KEY ("programmeId") REFERENCES "public"."Programme"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Create MagicToken table
CREATE TABLE "public"."MagicToken" (
  "id" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "type" "public"."MagicTokenType" NOT NULL,
  "participantId" TEXT,
  "demandWindowId" TEXT,
  "deliveryId" TEXT,
  "used" BOOLEAN NOT NULL DEFAULT false,
  "usedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MagicToken_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public"."MagicToken" ADD CONSTRAINT "MagicToken_token_key" UNIQUE ("token");
CREATE INDEX "MagicToken_demandWindowId_idx" ON "public"."MagicToken"("demandWindowId");
CREATE INDEX "MagicToken_expiresAt_idx" ON "public"."MagicToken"("expiresAt");

ALTER TABLE "public"."MagicToken" ADD CONSTRAINT "MagicToken_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "public"."Participant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."MagicToken" ADD CONSTRAINT "MagicToken_demandWindowId_fkey"
  FOREIGN KEY ("demandWindowId") REFERENCES "public"."DemandWindow"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."MagicToken" ADD CONSTRAINT "MagicToken_deliveryId_fkey"
  FOREIGN KEY ("deliveryId") REFERENCES "public"."Delivery"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Add FK from Order to Participant and MagicToken
ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "public"."Participant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_magicTokenId_fkey"
  FOREIGN KEY ("magicTokenId") REFERENCES "public"."MagicToken"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Order_participantId_idx" ON "public"."Order"("participantId");

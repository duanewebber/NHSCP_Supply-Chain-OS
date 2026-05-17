-- Create enums
CREATE TYPE "public"."StockoutUrgency" AS ENUM ('CRITICAL', 'URGENT', 'NORMAL');
CREATE TYPE "public"."StockoutStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');

-- Create StockoutAlert table
CREATE TABLE "public"."StockoutAlert" (
  "id"              TEXT NOT NULL,
  "referenceNumber" TEXT NOT NULL,
  "participantId"   TEXT NOT NULL,
  "productId"       TEXT,
  "facilityId"      TEXT,
  "rawMessage"      TEXT NOT NULL,
  "parsedProduct"   TEXT,
  "parsedFacility"  TEXT,
  "urgency"         "public"."StockoutUrgency" NOT NULL DEFAULT 'NORMAL',
  "status"          "public"."StockoutStatus" NOT NULL DEFAULT 'OPEN',
  "resolvedAt"      TIMESTAMP(3),
  "resolvedBy"      TEXT,
  "notes"           TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StockoutAlert_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StockoutAlert_referenceNumber_key" ON "public"."StockoutAlert"("referenceNumber");
CREATE INDEX "StockoutAlert_status_idx" ON "public"."StockoutAlert"("status");
CREATE INDEX "StockoutAlert_participantId_idx" ON "public"."StockoutAlert"("participantId");

ALTER TABLE "public"."StockoutAlert"
  ADD CONSTRAINT "StockoutAlert_participantId_fkey"
  FOREIGN KEY ("participantId") REFERENCES "public"."Participant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."StockoutAlert"
  ADD CONSTRAINT "StockoutAlert_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "public"."Product"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."StockoutAlert"
  ADD CONSTRAINT "StockoutAlert_facilityId_fkey"
  FOREIGN KEY ("facilityId") REFERENCES "public"."HealthFacility"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Add managerPhone to Programme
ALTER TABLE "public"."Programme" ADD COLUMN "managerPhone" TEXT;

-- Composite index for filtering alerts by status + urgency
CREATE INDEX "StockoutAlert_status_urgency_idx" ON "public"."StockoutAlert"("status", "urgency");

-- Auto-update updatedAt on row changes (Postgres does not do this natively)
CREATE OR REPLACE FUNCTION "public".set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "StockoutAlert_updatedAt"
BEFORE UPDATE ON "public"."StockoutAlert"
FOR EACH ROW EXECUTE FUNCTION "public".set_updated_at();

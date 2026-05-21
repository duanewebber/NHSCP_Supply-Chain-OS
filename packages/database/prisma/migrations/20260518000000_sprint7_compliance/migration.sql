-- Sprint 7: PFMA Foundation — Compliance Fields
-- All new columns are nullable or carry defaults; no existing rows are broken.

-- ─── AuditAction enum ────────────────────────────────────────────────────────
CREATE TYPE "public"."AuditAction" AS ENUM (
  'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT',
  'DISPATCH', 'DELIVER', 'ALLOCATE', 'RESOLVE',
  'LOGIN', 'LOGOUT', 'EXPORT', 'IMPORT'
);

-- ─── AuditLog table ──────────────────────────────────────────────────────────
CREATE TABLE "public"."AuditLog" (
    "id"          TEXT NOT NULL,
    "userId"      TEXT,
    "userEmail"   TEXT,
    "action"      "public"."AuditAction" NOT NULL,
    "entityType"  TEXT NOT NULL,
    "entityId"    TEXT NOT NULL,
    "programmeId" TEXT,
    "before"      JSONB,
    "after"       JSONB,
    "ipAddress"   TEXT,
    "userAgent"   TEXT,
    "notes"       TEXT,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "public"."AuditLog"("entityType", "entityId");
CREATE INDEX "AuditLog_userId_idx"              ON "public"."AuditLog"("userId");
CREATE INDEX "AuditLog_programmeId_idx"         ON "public"."AuditLog"("programmeId");
CREATE INDEX "AuditLog_createdAt_idx"           ON "public"."AuditLog"("createdAt");

-- ─── OrderType enum ───────────────────────────────────────────────────────────
CREATE TYPE "public"."OrderType" AS ENUM ('ROUTINE', 'EMERGENCY', 'BUY_OUT');

-- ─── Order: add orderType, orderNumber, motivationText ───────────────────────
ALTER TABLE "public"."Order" ADD COLUMN "orderType"      "public"."OrderType" NOT NULL DEFAULT 'ROUTINE';
ALTER TABLE "public"."Order" ADD COLUMN "orderNumber"    TEXT;
ALTER TABLE "public"."Order" ADD COLUMN "motivationText" TEXT;
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "public"."Order"("orderNumber");

-- ─── BbbeeLevel enum ──────────────────────────────────────────────────────────
CREATE TYPE "public"."BbbeeLevel" AS ENUM (
  'LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4',
  'LEVEL_5', 'LEVEL_6', 'LEVEL_7', 'LEVEL_8',
  'NON_COMPLIANT', 'EME', 'QSE'
);

-- ─── Supplier: CSD number + B-BBEE compliance ────────────────────────────────
ALTER TABLE "public"."Supplier" ADD COLUMN "csdNumber"       TEXT;
ALTER TABLE "public"."Supplier" ADD COLUMN "bbbeeLevel"      "public"."BbbeeLevel";
ALTER TABLE "public"."Supplier" ADD COLUMN "bbbeeExpiryDate" TIMESTAMP(3);
ALTER TABLE "public"."Supplier" ADD COLUMN "pppfaPoints"     DOUBLE PRECISION;

-- ─── Product: INN name + EML flag + Schedule code ────────────────────────────
ALTER TABLE "public"."Product" ADD COLUMN "innName"      TEXT;
ALTER TABLE "public"."Product" ADD COLUMN "emlListed"    BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "public"."Product" ADD COLUMN "scheduleCode" INTEGER;

-- ─── HealthFacility: capacity + DHIS2 link ───────────────────────────────────
ALTER TABLE "public"."HealthFacility" ADD COLUMN "bedCount"            INTEGER;
ALTER TABLE "public"."HealthFacility" ADD COLUMN "catchmentPopulation" INTEGER;
ALTER TABLE "public"."HealthFacility" ADD COLUMN "dhis2OrgUnitId"      TEXT;

-- ─── Delivery: formal GRN number ─────────────────────────────────────────────
ALTER TABLE "public"."Delivery" ADD COLUMN "grnNumber" TEXT;
CREATE UNIQUE INDEX "Delivery_grnNumber_key" ON "public"."Delivery"("grnNumber");

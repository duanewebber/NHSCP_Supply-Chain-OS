-- Migration: Add Programme multi-tenancy model
-- Apply manually via psql using DIRECT_URL (port 5432)
-- NEVER use prisma migrate deploy or db push

-- Enums
CREATE TYPE public."ProgrammeSector" AS ENUM (
  'HEALTH', 'IT', 'FLEET', 'CONSTRUCTION', 'STATIONERY', 'SECURITY', 'OTHER'
);

CREATE TYPE public."ProgrammeStatus" AS ENUM (
  'DRAFT', 'ACTIVE', 'SUSPENDED', 'CLOSED'
);

-- Programme table
CREATE TABLE public."Programme" (
  "id"            TEXT NOT NULL DEFAULT gen_random_uuid(),
  "contractRef"   TEXT NOT NULL,
  "name"          TEXT NOT NULL,
  "shortName"     TEXT,
  "sector"        public."ProgrammeSector" NOT NULL,
  "status"        public."ProgrammeStatus" NOT NULL DEFAULT 'DRAFT',
  "contractStart" TIMESTAMP(3),
  "contractEnd"   TIMESTAMP(3),
  "country"       TEXT NOT NULL DEFAULT 'ZA',
  "currency"      TEXT NOT NULL DEFAULT 'ZAR',
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Programme_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Programme_contractRef_key" ON public."Programme"("contractRef");
CREATE INDEX "Programme_sector_idx" ON public."Programme"("sector");
CREATE INDEX "Programme_status_idx" ON public."Programme"("status");

-- UserProgrammeAccess junction table
CREATE TABLE public."UserProgrammeAccess" (
  "id"          TEXT NOT NULL DEFAULT gen_random_uuid(),
  "userId"      TEXT NOT NULL,
  "programmeId" TEXT NOT NULL,
  "role"        public."UserRole" NOT NULL,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserProgrammeAccess_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UserProgrammeAccess_programmeId_fkey" FOREIGN KEY ("programmeId")
    REFERENCES public."Programme"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "UserProgrammeAccess_userId_programmeId_key"
  ON public."UserProgrammeAccess"("userId", "programmeId");
CREATE INDEX "UserProgrammeAccess_userId_idx" ON public."UserProgrammeAccess"("userId");

-- Add isGlobalObserver to UserProfile
ALTER TABLE public."UserProfile"
  ADD COLUMN "isGlobalObserver" BOOLEAN NOT NULL DEFAULT false;

-- Add programmeId to ContractLine
ALTER TABLE public."ContractLine"
  ADD COLUMN "programmeId" TEXT;

ALTER TABLE public."ContractLine"
  ADD CONSTRAINT "ContractLine_programmeId_fkey"
    FOREIGN KEY ("programmeId") REFERENCES public."Programme"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Drop old unique constraint, add new one with programmeId
ALTER TABLE public."ContractLine"
  DROP CONSTRAINT "ContractLine_supplierId_productId_key";

CREATE UNIQUE INDEX "ContractLine_supplierId_productId_programmeId_key"
  ON public."ContractLine"("supplierId", "productId", "programmeId");

CREATE INDEX "ContractLine_programmeId_idx" ON public."ContractLine"("programmeId");

-- Add programmeId + stageCode to SupplierStockDeclaration
ALTER TABLE public."SupplierStockDeclaration"
  ADD COLUMN "programmeId" TEXT,
  ADD COLUMN "stageCode"   TEXT;

ALTER TABLE public."SupplierStockDeclaration"
  ADD CONSTRAINT "SupplierStockDeclaration_programmeId_fkey"
    FOREIGN KEY ("programmeId") REFERENCES public."Programme"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "SupplierStockDeclaration_programmeId_idx"
  ON public."SupplierStockDeclaration"("programmeId");

-- Add programmeId to Order
ALTER TABLE public."Order"
  ADD COLUMN "programmeId" TEXT;

ALTER TABLE public."Order"
  ADD CONSTRAINT "Order_programmeId_fkey"
    FOREIGN KEY ("programmeId") REFERENCES public."Programme"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Order_programmeId_idx" ON public."Order"("programmeId");

-- Add programmeId to Delivery
ALTER TABLE public."Delivery"
  ADD COLUMN "programmeId" TEXT;

ALTER TABLE public."Delivery"
  ADD CONSTRAINT "Delivery_programmeId_fkey"
    FOREIGN KEY ("programmeId") REFERENCES public."Programme"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Delivery_programmeId_idx" ON public."Delivery"("programmeId");

-- Seed RT75-2025 Programme record
INSERT INTO public."Programme" (
  "id", "contractRef", "name", "shortName", "sector", "status",
  "contractStart", "contractEnd", "country", "currency"
) VALUES (
  'prog_rt75_2025',
  'RT75-2025',
  'RT75-2025 National Condom Programme',
  'RT75',
  'HEALTH',
  'ACTIVE',
  '2025-04-01 00:00:00',
  '2027-03-31 00:00:00',
  'ZA',
  'ZAR'
);

-- Backfill programmeId on existing ContractLines
UPDATE public."ContractLine"
SET "programmeId" = 'prog_rt75_2025'
WHERE "programmeId" IS NULL;

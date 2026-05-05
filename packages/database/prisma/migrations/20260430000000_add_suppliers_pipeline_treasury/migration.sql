-- CreateEnum
CREATE TYPE "public"."StockPipelineStatus" AS ENUM ('SABS_QUEUE', 'SABS_PASSED_TRANSIT', 'IN_WAREHOUSE', 'ALLOCATED', 'DISPATCHED');

-- AlterEnum: add new UserRole values
ALTER TYPE "public"."UserRole" ADD VALUE 'NATIONAL_TREASURY_OBSERVER';
ALTER TYPE "public"."UserRole" ADD VALUE 'SUPPLIER_ADMIN';

-- AlterTable: add supplierId to UserProfile
ALTER TABLE "public"."UserProfile" ADD COLUMN "supplierId" TEXT;

-- CreateTable: Supplier
CREATE TABLE "public"."Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "supplierCode" TEXT NOT NULL,
    "registrationNo" TEXT,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "saLocalManufacturer" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ContractLine
CREATE TABLE "public"."ContractLine" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "unitPriceZar" DECIMAL(10,4) NOT NULL,
    "allocatedQty" INTEGER,
    "localContentPct" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable: SupplierStockDeclaration
CREATE TABLE "public"."SupplierStockDeclaration" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "quantityUnits" INTEGER NOT NULL,
    "pipelineStatus" "public"."StockPipelineStatus" NOT NULL,
    "sabsReportRef" TEXT,
    "sabsPassedAt" TIMESTAMP(3),
    "estimatedArrival" TIMESTAMP(3),
    "warehouseId" TEXT,
    "declaredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierStockDeclaration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_supplierCode_key" ON "public"."Supplier"("supplierCode");
CREATE INDEX "Supplier_saLocalManufacturer_idx" ON "public"."Supplier"("saLocalManufacturer");
CREATE UNIQUE INDEX "ContractLine_supplierId_productId_key" ON "public"."ContractLine"("supplierId", "productId");
CREATE INDEX "SupplierStockDeclaration_pipelineStatus_idx" ON "public"."SupplierStockDeclaration"("pipelineStatus");
CREATE INDEX "SupplierStockDeclaration_supplierId_idx" ON "public"."SupplierStockDeclaration"("supplierId");
CREATE INDEX "SupplierStockDeclaration_estimatedArrival_idx" ON "public"."SupplierStockDeclaration"("estimatedArrival");

-- AddForeignKey
ALTER TABLE "public"."ContractLine" ADD CONSTRAINT "ContractLine_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "public"."Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."ContractLine" ADD CONSTRAINT "ContractLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."SupplierStockDeclaration" ADD CONSTRAINT "SupplierStockDeclaration_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "public"."Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."SupplierStockDeclaration" ADD CONSTRAINT "SupplierStockDeclaration_productId_fkey" FOREIGN KEY ("productId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."SupplierStockDeclaration" ADD CONSTRAINT "SupplierStockDeclaration_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "public"."Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

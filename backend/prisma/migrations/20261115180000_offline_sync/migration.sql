-- CreateEnum
CREATE TYPE "SyncDiscrepancyKind" AS ENUM ('NEGATIVE_STOCK', 'OLD_PRICE', 'INACTIVE_PRODUCT');

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "syncedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SyncDiscrepancy" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "kind" "SyncDiscrepancyKind" NOT NULL,
    "detail" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,

    CONSTRAINT "SyncDiscrepancy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SyncDiscrepancy_companyId_resolvedAt_idx" ON "SyncDiscrepancy"("companyId", "resolvedAt");

-- AddForeignKey
ALTER TABLE "SyncDiscrepancy" ADD CONSTRAINT "SyncDiscrepancy_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncDiscrepancy" ADD CONSTRAINT "SyncDiscrepancy_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncDiscrepancy" ADD CONSTRAINT "SyncDiscrepancy_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


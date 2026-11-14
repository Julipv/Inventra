-- AlterEnum
ALTER TYPE "InventoryMovementType" ADD VALUE 'ADJUSTMENT_IN';
ALTER TYPE "InventoryMovementType" ADD VALUE 'ADJUSTMENT_OUT';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN "nodeId" TEXT;

-- AlterTable
ALTER TABLE "InventoryStock" ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(12,2);

-- CreateIndex
CREATE INDEX "InventoryMovement_companyId_createdAt_idx" ON "InventoryMovement"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryMovement_companyId_status_idx" ON "InventoryMovement"("companyId", "status");

-- CreateIndex
CREATE INDEX "SyncQueueEntry_companyId_status_idx" ON "SyncQueueEntry"("companyId", "status");

-- CreateIndex
CREATE INDEX "Product_companyId_idx" ON "Product"("companyId");

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "Node"("id") ON DELETE SET NULL ON UPDATE CASCADE;

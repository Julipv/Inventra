-- AlterTable
ALTER TABLE "InventoryMovement" ADD COLUMN "providerId" TEXT;

-- CreateIndex
CREATE INDEX "InventoryMovement_productId_providerId_idx" ON "InventoryMovement"("productId", "providerId");

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

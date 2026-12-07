-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE 'CREDIT';

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "logo" TEXT,
ADD COLUMN     "nextSaleNumber" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "salePrefix" TEXT NOT NULL DEFAULT 'V';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "cost" DECIMAL(12,2),
ADD COLUMN     "minStock" DECIMAL(12,2);

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "discountTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "number" INTEGER,
ADD COLUMN     "numberPrefix" TEXT;

-- AlterTable
ALTER TABLE "SaleItem" ADD COLUMN     "discount" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "CustomerPayment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "cashSessionId" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomerPayment_companyId_customerId_idx" ON "CustomerPayment"("companyId", "customerId");

-- CreateIndex
CREATE INDEX "CustomerPayment_cashSessionId_idx" ON "CustomerPayment"("cashSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Sale_companyId_number_key" ON "Sale"("companyId", "number");

-- AddForeignKey
ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_cashSessionId_fkey" FOREIGN KEY ("cashSessionId") REFERENCES "CashSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: las ventas que ya existían reciben su consecutivo en orden de fecha, por empresa.
UPDATE "Sale" AS s
SET "number" = n.rn, "numberPrefix" = 'V'
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "companyId" ORDER BY "createdAt", "id") AS rn
  FROM "Sale"
) AS n
WHERE s."id" = n."id";

UPDATE "Company" AS c
SET "nextSaleNumber" = COALESCE((SELECT MAX("number") FROM "Sale" WHERE "companyId" = c."id"), 0) + 1;

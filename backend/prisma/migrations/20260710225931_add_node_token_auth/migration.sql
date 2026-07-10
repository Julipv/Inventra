-- AlterTable
ALTER TABLE "Node" ADD COLUMN     "tokenHash" TEXT,
ADD COLUMN     "tokenLastRotatedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Node_tokenHash_key" ON "Node"("tokenHash");

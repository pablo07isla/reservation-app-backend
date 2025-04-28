/*
  Warnings:

  - You are about to drop the column `document` on the `Guest` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[documentType,documentNumber]` on the table `Guest` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Guest" DROP COLUMN "document",
ADD COLUMN     "documentNumber" TEXT,
ADD COLUMN     "documentType" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Guest_documentType_documentNumber_key" ON "Guest"("documentType", "documentNumber");

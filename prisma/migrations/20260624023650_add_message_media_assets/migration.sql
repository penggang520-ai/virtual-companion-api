-- CreateEnum
CREATE TYPE "MediaAssetType" AS ENUM ('audio', 'image', 'video');

-- CreateEnum
CREATE TYPE "MediaAssetStatus" AS ENUM ('pending', 'completed', 'failed');

-- CreateTable
CREATE TABLE "MessageMediaAsset" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "type" "MediaAssetType" NOT NULL,
    "status" "MediaAssetStatus" NOT NULL DEFAULT 'pending',
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "url" TEXT,
    "mimeType" TEXT,
    "durationMs" INTEGER,
    "sizeBytes" INTEGER,
    "metadata" JSONB,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageMediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MessageMediaAsset_messageId_type_idx" ON "MessageMediaAsset"("messageId", "type");

-- AddForeignKey
ALTER TABLE "MessageMediaAsset" ADD CONSTRAINT "MessageMediaAsset_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

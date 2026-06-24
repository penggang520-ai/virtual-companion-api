-- CreateEnum
CREATE TYPE "CharacterStatus" AS ENUM ('draft', 'compiled', 'testing', 'published', 'disabled');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('user', 'assistant', 'system');

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "apiKeyHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Character" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "creatorType" TEXT NOT NULL DEFAULT 'platform_admin',
    "visibility" TEXT NOT NULL DEFAULT 'private',
    "createdByExternalUserId" TEXT,
    "relationshipType" TEXT NOT NULL,
    "genderIdentity" TEXT NOT NULL,
    "targetLocale" TEXT NOT NULL,
    "descriptionCn" TEXT NOT NULL,
    "personalityCn" JSONB NOT NULL,
    "speakingStyleCn" TEXT NOT NULL,
    "profileCn" JSONB NOT NULL,
    "mediaAssets" JSONB NOT NULL,
    "memoryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "status" "CharacterStatus" NOT NULL DEFAULT 'draft',
    "runtimeCard" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Character_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterVariant" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "nameCn" TEXT NOT NULL,
    "creditMultiplier" DECIMAL(65,30) NOT NULL,
    "intensity" TEXT NOT NULL,
    "descriptionCn" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "externalUserId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "activeVariantId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "userTimezone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserCharacterMemory" (
    "id" TEXT NOT NULL,
    "externalUserId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "nickname" TEXT,
    "userAvatarUrl" TEXT,
    "preferredLanguage" TEXT,
    "preferredNames" JSONB NOT NULL,
    "likes" JSONB NOT NULL,
    "boundaries" JSONB NOT NULL,
    "relationshipState" JSONB NOT NULL,
    "importantEvents" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserCharacterMemory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeSwitchEvent" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "fromVariantId" TEXT,
    "toVariantId" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModeSwitchEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelCallLog" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "latencyMs" INTEGER,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModelCallLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Client_apiKeyHash_key" ON "Client"("apiKeyHash");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterVariant_characterId_variantId_key" ON "CharacterVariant"("characterId", "variantId");

-- CreateIndex
CREATE INDEX "Conversation_externalUserId_characterId_idx" ON "Conversation"("externalUserId", "characterId");

-- CreateIndex
CREATE UNIQUE INDEX "UserCharacterMemory_externalUserId_characterId_key" ON "UserCharacterMemory"("externalUserId", "characterId");

-- AddForeignKey
ALTER TABLE "CharacterVariant" ADD CONSTRAINT "CharacterVariant_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModeSwitchEvent" ADD CONSTRAINT "ModeSwitchEvent_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

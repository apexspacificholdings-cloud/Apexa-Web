-- Additive migration: AI private attachment staging/verified tracking & KnowledgeDocument R2 metadata
-- Safe & idempotent: does not modify or drop any existing data.

-- 1. Optional R2 source reference and ingestion mode on KnowledgeDocument
ALTER TABLE "KnowledgeDocument"
  ADD COLUMN IF NOT EXISTS "r2Key" TEXT,
  ADD COLUMN IF NOT EXISTS "ingestionMode" TEXT NOT NULL DEFAULT 'TEXT_EXTRACTION';

-- 2. Private AI chat attachments table (two-prefix staging -> verified lifecycle)
CREATE TABLE IF NOT EXISTS "AiChatAttachment" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT,
  "messageId" TEXT,
  "ownerRole" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "stagingKey" TEXT,
  "r2Key" TEXT,
  "fileName" TEXT NOT NULL,
  "detectedMime" TEXT,
  "sizeBytes" INTEGER,
  "sha256" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING_UPLOAD',
  "summary" TEXT,
  "extractedText" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AiChatAttachment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiChatAttachment_sessionId_fkey"
    FOREIGN KEY ("sessionId") REFERENCES "AiChatSession"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AiChatAttachment_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "AiChatMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 3. Unique constraints & query indexes
CREATE UNIQUE INDEX IF NOT EXISTS "AiChatAttachment_stagingKey_key"
  ON "AiChatAttachment"("stagingKey");

CREATE UNIQUE INDEX IF NOT EXISTS "AiChatAttachment_r2Key_key"
  ON "AiChatAttachment"("r2Key");

CREATE INDEX IF NOT EXISTS "AiChatAttachment_ownerRole_ownerId_createdAt_idx"
  ON "AiChatAttachment"("ownerRole", "ownerId", "createdAt");

CREATE INDEX IF NOT EXISTS "AiChatAttachment_sessionId_idx"
  ON "AiChatAttachment"("sessionId");

CREATE INDEX IF NOT EXISTS "AiChatAttachment_status_expiresAt_idx"
  ON "AiChatAttachment"("status", "expiresAt");

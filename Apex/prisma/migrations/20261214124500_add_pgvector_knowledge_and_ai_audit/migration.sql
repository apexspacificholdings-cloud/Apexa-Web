-- Enable pgvector extension (safe & idempotent)
CREATE EXTENSION IF NOT EXISTS vector;

-- Create KnowledgeChunk table for RAG vector storage
CREATE TABLE IF NOT EXISTS "KnowledgeChunk" (
    "id" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL DEFAULT 0,
    "visibility" TEXT NOT NULL DEFAULT 'PUBLIC',
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "embedding" vector(768),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KnowledgeChunk_pkey" PRIMARY KEY ("id")
);

-- Indexes for fast filtering & deduplication
CREATE UNIQUE INDEX IF NOT EXISTS "KnowledgeChunk_sourceType_sourceId_chunkIndex_key"
    ON "KnowledgeChunk"("sourceType", "sourceId", "chunkIndex");

CREATE INDEX IF NOT EXISTS "KnowledgeChunk_sourceType_sourceId_idx"
    ON "KnowledgeChunk"("sourceType", "sourceId");

CREATE INDEX IF NOT EXISTS "KnowledgeChunk_visibility_idx"
    ON "KnowledgeChunk"("visibility");

-- HNSW index for fast cosine similarity search (<=>)
CREATE INDEX IF NOT EXISTS "KnowledgeChunk_embedding_hnsw_idx"
    ON "KnowledgeChunk" USING hnsw ("embedding" vector_cosine_ops);

-- Create AiAuditLog table for AI observability & cost tracking
CREATE TABLE IF NOT EXISTS "AiAuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "userRole" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "cacheHit" BOOLEAN NOT NULL DEFAULT false,
    "latencyMs" INTEGER NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "status" TEXT NOT NULL,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AiAuditLog_userId_createdAt_idx"
    ON "AiAuditLog"("userId", "createdAt");

CREATE INDEX IF NOT EXISTS "AiAuditLog_task_status_createdAt_idx"
    ON "AiAuditLog"("task", "status", "createdAt");

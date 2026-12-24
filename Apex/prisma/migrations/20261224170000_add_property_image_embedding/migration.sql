-- Additive migration: Semantic property image similarity embeddings + durable job lease/retry columns
-- Safe & idempotent: does not modify or drop any existing tables or rows.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS "PropertyImageEmbedding" (
  "id" TEXT NOT NULL,
  "propertyImageId" TEXT NOT NULL,
  "propertyId" TEXT NOT NULL,
  "imageHash" TEXT,
  "visualDescriptor" JSONB,
  "descriptorText" TEXT,
  "descriptorVersion" TEXT NOT NULL DEFAULT 'v1',
  "visionProvider" TEXT,
  "visionModel" TEXT,
  "embeddingModel" TEXT,
  "embedding" vector(768),
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "nextRunAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedAt" TIMESTAMP(3),
  "lockedBy" TEXT,
  "leaseExpiresAt" TIMESTAMP(3),
  "lastError" TEXT,
  "indexedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "PropertyImageEmbedding_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PropertyImageEmbedding_propertyImageId_fkey"
    FOREIGN KEY ("propertyImageId") REFERENCES "PropertyImage"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PropertyImageEmbedding_propertyId_fkey"
    FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "PropertyImageEmbedding_propertyImageId_key"
  ON "PropertyImageEmbedding"("propertyImageId");

CREATE INDEX IF NOT EXISTS "PropertyImageEmbedding_propertyId_idx"
  ON "PropertyImageEmbedding"("propertyId");

CREATE INDEX IF NOT EXISTS "PropertyImageEmbedding_status_nextRunAt_idx"
  ON "PropertyImageEmbedding"("status", "nextRunAt");

CREATE INDEX IF NOT EXISTS "PropertyImageEmbedding_status_leaseExpiresAt_idx"
  ON "PropertyImageEmbedding"("status", "leaseExpiresAt");

CREATE INDEX IF NOT EXISTS "PropertyImageEmbedding_imageHash_idx"
  ON "PropertyImageEmbedding"("imageHash");

-- HNSW cosine similarity index (<=>) for fast semantic visual search
CREATE INDEX IF NOT EXISTS "PropertyImageEmbedding_embedding_hnsw_idx"
  ON "PropertyImageEmbedding" USING hnsw ("embedding" vector_cosine_ops);

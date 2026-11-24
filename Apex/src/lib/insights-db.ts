import { db } from '@/lib/db'

export async function ensureInsightArticleTableExists() {
  try {
    await db.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "InsightArticle" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "slug" TEXT NOT NULL UNIQUE,
        "title" TEXT NOT NULL,
        "excerpt" TEXT NOT NULL,
        "content" TEXT NOT NULL,
        "coverImageUrl" TEXT,
        "category" TEXT NOT NULL DEFAULT 'Market Analysis',
        "authorName" TEXT NOT NULL DEFAULT 'Apex Pacific Advisory',
        "authorRole" TEXT DEFAULT 'Senior Acquisition Partner',
        "readTime" TEXT DEFAULT '5 min read',
        "isPublished" BOOLEAN NOT NULL DEFAULT true,
        "isFeatured" BOOLEAN NOT NULL DEFAULT false,
        "displayOrder" INTEGER NOT NULL DEFAULT 0,
        "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "faqs" JSONB,
        "metaTitle" TEXT,
        "metaDescription" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "InsightArticle_isPublished_publishedAt_idx" ON "InsightArticle"("isPublished", "publishedAt" DESC);
      CREATE INDEX IF NOT EXISTS "InsightArticle_slug_idx" ON "InsightArticle"("slug");
    `)
  } catch (err) {
    console.warn('[InsightArticle] ensureInsightArticleTableExists notice:', err)
  }
}

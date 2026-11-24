import React from 'react'
import { db } from '@/lib/db'
import InsightsListClient from '@/components/admin/InsightsListClient'
import { ensureInsightArticleTableExists } from '@/lib/insights-db'

export const dynamic = 'force-dynamic'

export default async function AdminInsightsPage() {
  await ensureInsightArticleTableExists()

  let articles: any[] = []
  try {
    articles = await (db as any).insightArticle.findMany({
      orderBy: [
        { displayOrder: 'asc' },
        { publishedAt: 'desc' },
      ],
    })
  } catch (err) {
    console.error('Failed to load insight articles in admin:', err)
  }

  const serialized = articles.map((a) => ({
    ...a,
    publishedAt: a.publishedAt ? a.publishedAt.toISOString() : new Date().toISOString(),
    createdAt: a.createdAt ? a.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: a.updatedAt ? a.updatedAt.toISOString() : new Date().toISOString(),
  }))

  return <InsightsListClient initialArticles={serialized} />
}

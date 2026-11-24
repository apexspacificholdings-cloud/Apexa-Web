import React from 'react'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import InsightForm from '@/components/admin/InsightForm'
import { ensureInsightArticleTableExists } from '@/lib/insights-db'

export const dynamic = 'force-dynamic'

export default async function EditInsightPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await ensureInsightArticleTableExists()
  const { id } = await params

  let article: any = null
  try {
    article = await (db as any).insightArticle.findUnique({
      where: { id },
    })
  } catch (err) {
    console.error('Failed to load article:', err)
  }

  if (!article) {
    notFound()
  }

  const serialized = {
    ...article,
    publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
    createdAt: article.createdAt ? article.createdAt.toISOString() : null,
    updatedAt: article.updatedAt ? article.updatedAt.toISOString() : null,
  }

  return <InsightForm initialArticle={serialized} />
}

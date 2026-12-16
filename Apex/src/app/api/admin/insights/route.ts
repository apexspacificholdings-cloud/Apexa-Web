import { NextRequest, NextResponse } from 'next/server'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { scheduleKnowledgeSync } from '@/lib/ai/knowledgeSync'
import {
  getAllArticlesAdmin,
  isSlugTaken,
  createInsightArticle,
} from '@/lib/insights-db'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_READ)
  if (auth instanceof Response) return auth

  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const status = searchParams.get('status')
    const search = searchParams.get('search')

    const articles = await getAllArticlesAdmin({ category, status, search })
    return NextResponse.json(articles)
  } catch (error) {
    console.error('Error fetching insight articles:', error)
    return NextResponse.json({ error: 'Failed to fetch insights' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_UPDATE)
  if (auth instanceof Response) return auth

  try {
    const body = await request.json()
    const {
      title,
      slug,
      excerpt,
      content,
      coverImageUrl,
      category,
      authorName,
      authorRole,
      readTime,
      isPublished,
      isFeatured,
      displayOrder,
      publishedAt,
      faqs,
      metaTitle,
      metaDescription,
    } = body

    if (!title || !slug || !excerpt || !content) {
      return NextResponse.json(
        { error: 'Title, slug, excerpt, and content are required' },
        { status: 400 }
      )
    }

    // Clean slug
    const cleanSlug = slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')

    // Check unique slug
    const taken = await isSlugTaken(cleanSlug)
    if (taken) {
      return NextResponse.json(
        { error: 'An article with this URL slug already exists. Please choose a unique slug.' },
        { status: 400 }
      )
    }

    const article = await createInsightArticle({
      title,
      slug: cleanSlug,
      excerpt,
      content,
      coverImageUrl: coverImageUrl || null,
      category: category || 'Market Analysis',
      authorName: authorName || 'Apex Pacific Advisory',
      authorRole: authorRole || 'Senior Acquisition Partner',
      readTime: readTime || '5 min read',
      isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
      isFeatured: Boolean(isFeatured),
      displayOrder: Number(displayOrder) || 0,
      publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
      faqs: Array.isArray(faqs) ? faqs : [],
      metaTitle: metaTitle || title,
      metaDescription: metaDescription || excerpt,
    })

    if (article?.id) {
      scheduleKnowledgeSync('INSIGHT', article.id)
    }

    return NextResponse.json(article, { status: 201 })
  } catch (error: any) {
    console.error('Error creating insight article:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to create article' },
      { status: 500 }
    )
  }
}

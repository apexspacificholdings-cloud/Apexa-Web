import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { ensureInsightArticleTableExists } from '@/lib/insights-db'

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_READ)
  if (auth instanceof Response) return auth

  try {
    await ensureInsightArticleTableExists()

    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const status = searchParams.get('status')
    const search = searchParams.get('search')

    const where: any = {}
    if (category && category !== 'ALL') {
      where.category = category
    }
    if (status === 'published') {
      where.isPublished = true
    } else if (status === 'draft') {
      where.isPublished = false
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { excerpt: { contains: search, mode: 'insensitive' } },
      ]
    }

    const articles = await (db as any).insightArticle.findMany({
      where,
      orderBy: [
        { displayOrder: 'asc' },
        { publishedAt: 'desc' },
      ],
    })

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
    await ensureInsightArticleTableExists()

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
    const existing = await (db as any).insightArticle.findUnique({
      where: { slug: cleanSlug },
    })
    if (existing) {
      return NextResponse.json(
        { error: 'An article with this URL slug already exists. Please choose a unique slug.' },
        { status: 400 }
      )
    }

    const article = await (db as any).insightArticle.create({
      data: {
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
      },
    })

    return NextResponse.json(article, { status: 201 })
  } catch (error: any) {
    console.error('Error creating insight article:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to create article' },
      { status: 500 }
    )
  }
}

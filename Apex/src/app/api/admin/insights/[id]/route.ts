import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { ensureInsightArticleTableExists } from '@/lib/insights-db'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_READ)
  if (auth instanceof Response) return auth

  try {
    await ensureInsightArticleTableExists()
    const { id } = await params

    const article = await (db as any).insightArticle.findUnique({
      where: { id },
    })

    if (!article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 })
    }

    return NextResponse.json(article)
  } catch (error) {
    console.error('Error fetching insight article:', error)
    return NextResponse.json({ error: 'Failed to fetch article' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_UPDATE)
  if (auth instanceof Response) return auth

  try {
    await ensureInsightArticleTableExists()
    const { id } = await params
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

    const cleanSlug = slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')

    // Check slug collision with other articles
    const existing = await (db as any).insightArticle.findFirst({
      where: {
        slug: cleanSlug,
        NOT: { id },
      },
    })
    if (existing) {
      return NextResponse.json(
        { error: 'Another article is already using this URL slug.' },
        { status: 400 }
      )
    }

    const updated = await (db as any).insightArticle.update({
      where: { id },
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
        publishedAt: publishedAt ? new Date(publishedAt) : undefined,
        faqs: Array.isArray(faqs) ? faqs : [],
        metaTitle: metaTitle || title,
        metaDescription: metaDescription || excerpt,
      },
    })

    return NextResponse.json(updated)
  } catch (error: any) {
    console.error('Error updating insight article:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to update article' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_UPDATE)
  if (auth instanceof Response) return auth

  try {
    await ensureInsightArticleTableExists()
    const { id } = await params

    await (db as any).insightArticle.delete({
      where: { id },
    })

    return NextResponse.json({ success: true, message: 'Article deleted successfully' })
  } catch (error: any) {
    console.error('Error deleting insight article:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to delete article' },
      { status: 500 }
    )
  }
}

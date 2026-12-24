import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { toResponse, AiError } from '@/lib/ai/errors'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/apex-ai/kb/[id]
 * Returns a KnowledgeDocument record along with its text chunks (without vectors) for preview.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminOnlyAiUser(req)
    const { id } = await context.params

    const doc = await db.knowledgeDocument.findUnique({
      where: { id },
      include: {
        chunks: {
          orderBy: { chunkIndex: 'asc' },
          select: {
            id: true,
            chunkIndex: true,
            content: true,
            metadata: true,
            createdAt: true,
          },
        },
      },
    })

    if (!doc) {
      throw new AiError(404, 'Knowledge document not found.', { code: 'NOT_FOUND' })
    }

    return NextResponse.json({ document: doc })
  } catch (err) {
    return toResponse(err)
  }
}

/**
 * PATCH /api/admin/apex-ai/kb/[id]
 * Toggle isActive or update title of an uploaded KnowledgeDocument.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminOnlyAiUser(req)
    const { id } = await context.params
    const body = await req.json().catch(() => ({}))

    const data: { isActive?: boolean; title?: string } = {}
    if (typeof body.isActive === 'boolean') {
      data.isActive = body.isActive
    }
    if (typeof body.title === 'string' && body.title.trim()) {
      data.title = body.title.trim().slice(0, 200)
    }

    if (Object.keys(data).length === 0) {
      throw new AiError(400, 'No valid update fields provided.', {
        code: 'INVALID_BODY',
      })
    }

    const updated = await db.knowledgeDocument.update({
      where: { id },
      data,
    })

    return NextResponse.json({ success: true, document: updated })
  } catch (err) {
    return toResponse(err)
  }
}

/**
 * DELETE /api/admin/apex-ai/kb/[id]
 * Deletes a KnowledgeDocument and cascades deletion to all linked KnowledgeChunk rows.
 */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminOnlyAiUser(req)
    const { id } = await context.params

    const existing = await db.knowledgeDocument.findUnique({
      where: { id },
      select: { id: true, kbScope: true },
    })
    if (!existing) {
      throw new AiError(404, 'Knowledge document not found.', { code: 'NOT_FOUND' })
    }

    await db.knowledgeDocument.delete({ where: { id } })

    return NextResponse.json({ success: true, deletedId: id })
  } catch (err) {
    return toResponse(err)
  }
}

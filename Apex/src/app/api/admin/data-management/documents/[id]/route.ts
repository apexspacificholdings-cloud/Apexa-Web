import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'

function getClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || null
  return request.headers.get('x-real-ip')
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_WRITE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await context.params
    const existing = await db.vaultDocument.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Vault document not found' }, { status: 404 })
    }

    const body = await request.json()
    const { title, documentTypeId, notes, isConfidential, isArchived } = body

    const updateData: {
      title?: string
      documentTypeId?: string | null
      notes?: string | null
      isConfidential?: boolean
      isArchived?: boolean
      archivedAt?: Date | null
    } = {}

    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return NextResponse.json({ error: 'Document title cannot be empty' }, { status: 400 })
      }
      updateData.title = title.trim()
    }

    if (documentTypeId !== undefined) {
      if (documentTypeId) {
        const dt = await db.masterDocumentType.findUnique({
          where: { id: documentTypeId },
          select: { id: true },
        })
        if (!dt) return NextResponse.json({ error: 'Document type not found' }, { status: 404 })
        updateData.documentTypeId = documentTypeId
      } else {
        updateData.documentTypeId = null
      }
    }

    if (notes !== undefined) {
      updateData.notes = typeof notes === 'string' && notes.trim() ? notes.trim() : null
    }
    if (isConfidential !== undefined) {
      updateData.isConfidential = Boolean(isConfidential)
    }
    if (isArchived !== undefined) {
      updateData.isArchived = Boolean(isArchived)
      updateData.archivedAt = Boolean(isArchived) ? new Date() : null
    }

    const updated = await db.vaultDocument.update({
      where: { id },
      data: updateData,
      include: {
        documentType: {
          select: { id: true, code: true, name: true, scope: true, isRequired: true, isConfidential: true },
        },
        lead: { select: { id: true, leadRef: true, name: true, email: true } },
        agent: { select: { id: true, agentCode: true, name: true, email: true } },
        property: { select: { id: true, slug: true, name: true } },
      },
    })

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'VAULT_DOCUMENT_UPDATED',
        entityType: 'VaultDocument',
        entityId: updated.id,
        summary: `Updated vault document "${updated.title}"`,
        ipAddress: getClientIp(request),
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Error updating vault document:', error)
    return NextResponse.json({ error: 'Failed to update vault document' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_WRITE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await context.params
    const existing = await db.vaultDocument.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Vault document not found' }, { status: 404 })
    }

    await db.vaultDocument.update({
      where: { id },
      data: { isArchived: true, archivedAt: new Date() },
    })

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'VAULT_DOCUMENT_ARCHIVED',
        entityType: 'VaultDocument',
        entityId: id,
        summary: `Archived vault document "${existing.title}" (${existing.scope})`,
        ipAddress: getClientIp(request),
      },
    })

    return NextResponse.json({ archived: true, id })
  } catch (error) {
    console.error('Error archiving vault document:', error)
    return NextResponse.json({ error: 'Failed to archive vault document' }, { status: 500 })
  }
}

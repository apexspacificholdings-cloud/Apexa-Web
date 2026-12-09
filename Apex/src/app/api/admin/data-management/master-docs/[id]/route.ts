import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { VaultDocumentScope } from '@prisma/client'

const VALID_SCOPES = new Set<string>(['LEAD', 'AGENT', 'PROJECT', 'ALL'])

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
    const existing = await db.masterDocumentType.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Master document type not found' }, { status: 404 })
    }

    const body = await request.json()
    const { name, scope, description, isRequired, isConfidential, isActive, sortOrder } = body

    const updateData: {
      name?: string
      scope?: VaultDocumentScope
      description?: string | null
      isRequired?: boolean
      isConfidential?: boolean
      isActive?: boolean
      sortOrder?: number
    } = {}

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return NextResponse.json({ error: 'Document type name cannot be empty' }, { status: 400 })
      }
      updateData.name = name.trim()
    }

    if (scope !== undefined) {
      const normalizedScope = typeof scope === 'string' ? scope.toUpperCase().trim() : ''
      if (!VALID_SCOPES.has(normalizedScope)) {
        return NextResponse.json(
          { error: 'Invalid scope. Must be LEAD, AGENT, PROJECT, or ALL.' },
          { status: 400 }
        )
      }
      updateData.scope = normalizedScope as VaultDocumentScope
    }

    if (description !== undefined) {
      updateData.description = typeof description === 'string' && description.trim() ? description.trim() : null
    }
    if (isRequired !== undefined) updateData.isRequired = Boolean(isRequired)
    if (isConfidential !== undefined) updateData.isConfidential = Boolean(isConfidential)
    if (isActive !== undefined) updateData.isActive = Boolean(isActive)
    if (sortOrder !== undefined && sortOrder !== '' && !Number.isNaN(Number(sortOrder))) {
      updateData.sortOrder = parseInt(String(sortOrder), 10)
    }

    const updated = await db.masterDocumentType.update({
      where: { id },
      data: updateData,
    })

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'MASTER_DOC_TYPE_UPDATED',
        entityType: 'MasterDocumentType',
        entityId: updated.id,
        summary: `Updated master document type "${updated.name}" (${updated.code})`,
        ipAddress: getClientIp(request),
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Error updating master document type:', error)
    return NextResponse.json({ error: 'Failed to update master document type' }, { status: 500 })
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
    const existing = await db.masterDocumentType.findUnique({
      where: { id },
      include: {
        _count: {
          select: { documents: true },
        },
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Master document type not found' }, { status: 404 })
    }

    if (existing._count.documents > 0) {
      const deactivated = await db.masterDocumentType.update({
        where: { id },
        data: { isActive: false },
      })

      await db.adminActivityLog.create({
        data: {
          adminId: auth.id,
          adminEmail: auth.email,
          action: 'MASTER_DOC_TYPE_DEACTIVATED',
          entityType: 'MasterDocumentType',
          entityId: id,
          summary: `Deactivated master document type "${existing.name}" (${existing.code}) because ${existing._count.documents} document(s) reference it`,
          ipAddress: getClientIp(request),
        },
      })

      return NextResponse.json({ deactivated: true, item: deactivated })
    }

    await db.masterDocumentType.delete({ where: { id } })

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'MASTER_DOC_TYPE_DELETED',
        entityType: 'MasterDocumentType',
        entityId: id,
        summary: `Deleted unused master document type "${existing.name}" (${existing.code})`,
        ipAddress: getClientIp(request),
      },
    })

    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    console.error('Error deleting master document type:', error)
    return NextResponse.json({ error: 'Failed to delete master document type' }, { status: 500 })
  }
}

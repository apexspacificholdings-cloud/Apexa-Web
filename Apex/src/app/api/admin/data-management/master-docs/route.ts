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

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_READ)
  if (auth instanceof Response) return auth

  try {
    const { searchParams } = new URL(request.url)
    const scopeParam = searchParams.get('scope')?.toUpperCase()
    const includeInactive = searchParams.get('includeInactive') === 'true'

    const where: {
      isActive?: boolean
      scope?: VaultDocumentScope | { in: VaultDocumentScope[] }
    } = {}

    if (!includeInactive) {
      where.isActive = true
    }

    if (scopeParam && VALID_SCOPES.has(scopeParam)) {
      if (scopeParam === 'ALL') {
        where.scope = 'ALL'
      } else {
        where.scope = { in: [scopeParam as VaultDocumentScope, 'ALL'] }
      }
    }

    const items = await db.masterDocumentType.findMany({
      where,
      include: {
        _count: {
          select: {
            documents: {
              where: { isArchived: false },
            },
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    })

    return NextResponse.json(items)
  } catch (error) {
    console.error('Error fetching master document types:', error)
    return NextResponse.json({ error: 'Failed to fetch master document list' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_WRITE)
  if (auth instanceof Response) return auth

  try {
    const body = await request.json()
    const { name, code, scope, description, isRequired, isConfidential, isActive, sortOrder } = body

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Document type name is required' }, { status: 400 })
    }

    const normalizedScope = typeof scope === 'string' ? scope.toUpperCase().trim() : 'ALL'
    if (!VALID_SCOPES.has(normalizedScope)) {
      return NextResponse.json(
        { error: 'Invalid scope. Must be LEAD, AGENT, PROJECT, or ALL.' },
        { status: 400 }
      )
    }

    const rawCode = typeof code === 'string' && code.trim() ? code.trim() : `${normalizedScope}_${name.trim()}`
    const cleanCode = rawCode
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/(^_+|_+$)/g, '')

    if (!cleanCode) {
      return NextResponse.json({ error: 'A valid document code is required' }, { status: 400 })
    }

    const existing = await db.masterDocumentType.findUnique({ where: { code: cleanCode } })
    if (existing) {
      return NextResponse.json(
        { error: `Document type with code "${cleanCode}" already exists.` },
        { status: 409 }
      )
    }

    const created = await db.masterDocumentType.create({
      data: {
        code: cleanCode,
        name: name.trim(),
        scope: normalizedScope as VaultDocumentScope,
        description: typeof description === 'string' && description.trim() ? description.trim() : null,
        isRequired: Boolean(isRequired),
        isConfidential: Boolean(isConfidential),
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        sortOrder:
          sortOrder !== undefined && sortOrder !== '' && !Number.isNaN(Number(sortOrder))
            ? parseInt(String(sortOrder), 10)
            : 0,
      },
    })

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'MASTER_DOC_TYPE_CREATED',
        entityType: 'MasterDocumentType',
        entityId: created.id,
        summary: `Created master document type "${created.name}" (${created.code}) for ${created.scope}`,
        ipAddress: getClientIp(request),
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Error creating master document type:', error)
    return NextResponse.json({ error: 'Failed to create master document type' }, { status: 500 })
  }
}

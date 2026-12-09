import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { MediaStorageError, uploadVaultDocumentToR2 } from '@/lib/mediaStorage'
import { Prisma, VaultDocumentScope, VaultDocumentSource } from '@prisma/client'

const ENTITY_SCOPES = new Set<string>(['LEAD', 'AGENT', 'PROJECT'])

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
    const scope = searchParams.get('scope')?.toUpperCase()
    const leadId = searchParams.get('leadId')?.trim()
    const agentId = searchParams.get('agentId')?.trim()
    const propertyId = searchParams.get('propertyId')?.trim()
    const documentTypeId = searchParams.get('documentTypeId')?.trim()
    const source = searchParams.get('source')?.toUpperCase()
    const q = searchParams.get('q')?.trim()
    const includeArchived = searchParams.get('includeArchived') === 'true'

    const where: Prisma.VaultDocumentWhereInput = {}
    if (!includeArchived) where.isArchived = false
    if (scope && ENTITY_SCOPES.has(scope)) where.scope = scope as VaultDocumentScope
    if (leadId) where.leadId = leadId
    if (agentId) where.agentId = agentId
    if (propertyId) where.propertyId = propertyId
    if (documentTypeId) where.documentTypeId = documentTypeId
    if (
      source &&
      ['ADMIN_UPLOAD', 'AGENT_ONBOARDING', 'AGENT_PORTAL', 'LEAD_SUBMISSION'].includes(source)
    ) {
      where.source = source as VaultDocumentSource
    }

    if (q) {
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { fileName: { contains: q, mode: 'insensitive' } },
        { notes: { contains: q, mode: 'insensitive' } },
        { lead: { name: { contains: q, mode: 'insensitive' } } },
        { lead: { email: { contains: q, mode: 'insensitive' } } },
        { lead: { leadRef: { contains: q, mode: 'insensitive' } } },
        { agent: { name: { contains: q, mode: 'insensitive' } } },
        { agent: { agentCode: { contains: q, mode: 'insensitive' } } },
        { agent: { email: { contains: q, mode: 'insensitive' } } },
        { property: { name: { contains: q, mode: 'insensitive' } } },
      ]
    }

    const documents = await db.vaultDocument.findMany({
      where,
      include: {
        documentType: {
          select: { id: true, code: true, name: true, scope: true, isRequired: true, isConfidential: true },
        },
        lead: {
          select: { id: true, leadRef: true, name: true, email: true, phone: true },
        },
        agent: {
          select: { id: true, agentCode: true, name: true, email: true, verificationStatus: true },
        },
        property: {
          select: { id: true, slug: true, name: true, cityName: true },
        },
        uploadedByAdmin: {
          select: { id: true, name: true, email: true },
        },
        uploadedByAgent: {
          select: { id: true, agentCode: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    })

    return NextResponse.json(documents)
  } catch (error) {
    console.error('Error fetching vault documents:', error)
    return NextResponse.json({ error: 'Failed to fetch vault documents' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_WRITE)
  if (auth instanceof Response) return auth

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const scopeRaw = String(formData.get('scope') || '').toUpperCase().trim()
    const titleRaw = String(formData.get('title') || '').trim()
    const documentTypeId = String(formData.get('documentTypeId') || '').trim() || null
    const notes = String(formData.get('notes') || '').trim() || null
    const isConfidentialRaw = formData.get('isConfidential')
    const entityIdRaw = String(formData.get('entityId') || '').trim()
    const leadId = scopeRaw === 'LEAD' ? String(formData.get('leadId') || entityIdRaw).trim() : null
    const agentId = scopeRaw === 'AGENT' ? String(formData.get('agentId') || entityIdRaw).trim() : null
    const propertyId =
      scopeRaw === 'PROJECT' ? String(formData.get('propertyId') || entityIdRaw).trim() : null

    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'Document file is required' }, { status: 400 })
    }
    if (!ENTITY_SCOPES.has(scopeRaw)) {
      return NextResponse.json(
        { error: 'Valid scope (LEAD, AGENT, or PROJECT) is required' },
        { status: 400 }
      )
    }

    const targetEntityId = leadId || agentId || propertyId
    if (!targetEntityId) {
      return NextResponse.json(
        { error: `Target ${scopeRaw.toLowerCase()} ID is required` },
        { status: 400 }
      )
    }

    // Verify target entity exists
    if (leadId) {
      const exists = await db.lead.findUnique({ where: { id: leadId }, select: { id: true } })
      if (!exists) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    } else if (agentId) {
      const exists = await db.agent.findUnique({ where: { id: agentId }, select: { id: true } })
      if (!exists) return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    } else if (propertyId) {
      const exists = await db.property.findUnique({ where: { id: propertyId }, select: { id: true } })
      if (!exists) return NextResponse.json({ error: 'Property not found' }, { status: 404 })
    }

    let docTypeConfidential = false
    if (documentTypeId) {
      const docType = await db.masterDocumentType.findUnique({
        where: { id: documentTypeId },
        select: { id: true, isConfidential: true },
      })
      if (!docType) {
        return NextResponse.json({ error: 'Selected document type not found' }, { status: 404 })
      }
      docTypeConfidential = docType.isConfidential
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const uploaded = await uploadVaultDocumentToR2({
      buffer,
      scope: scopeRaw as VaultDocumentScope,
      entityId: targetEntityId,
      originalFilename: file.name,
      providedMime: file.type,
    })

    const isConfidential =
      isConfidentialRaw !== null
        ? String(isConfidentialRaw) === 'true'
        : docTypeConfidential

    const created = await db.vaultDocument.create({
      data: {
        title: titleRaw || file.name.replace(/\.[^/.]+$/, '') || uploaded.fileName,
        fileName: uploaded.fileName,
        r2Key: uploaded.r2Key,
        mimeType: uploaded.mimeType,
        fileSizeBytes: uploaded.fileSizeBytes,
        scope: scopeRaw as VaultDocumentScope,
        source: 'ADMIN_UPLOAD',
        documentTypeId,
        leadId,
        agentId,
        propertyId,
        uploadedByAdminId: auth.id,
        notes,
        isConfidential,
      },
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
        action: 'VAULT_DOCUMENT_UPLOADED',
        entityType: 'VaultDocument',
        entityId: created.id,
        summary: `Uploaded "${created.title}" (${created.scope}) to private vault`,
        metadata: { scope: created.scope, targetEntityId, fileName: created.fileName },
        ipAddress: getClientIp(request),
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    console.error('Error uploading vault document:', error)
    return NextResponse.json({ error: 'Failed to upload vault document' }, { status: 500 })
  }
}

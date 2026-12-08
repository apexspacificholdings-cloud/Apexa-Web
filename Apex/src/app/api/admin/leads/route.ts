import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { autoMarkStaleUnassignedLeads, generateLeadRef, normalizeLeadEmail, normalizeLeadPhone } from '@/lib/leads'
import { LeadSource, LeadStatus, Prisma } from '@prisma/client'

const createLeadSchema = z.object({
  name: z.string().trim().min(2, 'Lead name must be at least 2 characters.'),
  email: z.string().trim().email('Invalid email address.').optional().nullable().or(z.literal('')),
  phone: z.string().trim().min(5, 'Phone number is too short.').optional().nullable().or(z.literal('')),
  country: z.string().trim().optional().nullable(),
  status: z.nativeEnum(LeadStatus).optional(),
  source: z.nativeEnum(LeadSource).optional(),
  notes: z.string().trim().optional().nullable(),
  assignedAdminId: z.string().trim().optional().nullable(),
  propertyIds: z.array(z.string().trim().min(1)).optional(),
})

/**
 * GET /api/admin/leads
 * Searchable, filterable, paginated list of buyer/investor Leads.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    await autoMarkStaleUnassignedLeads(db)
    const sp = request.nextUrl.searchParams
    const search = sp.get('search')?.trim()
    const statusParam = sp.get('status')?.trim().toUpperCase()
    const sourceParam = sp.get('source')?.trim().toUpperCase()
    const deletedOnly = sp.get('deleted')?.trim().toLowerCase() === 'true'
    const assignedAdminId = sp.get('assignedAdminId')?.trim()
    const assignedAgentId = sp.get('assignedAgentId')?.trim()
    const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(sp.get('limit') || '20', 10) || 20))
    const skip = (page - 1) * limit

    const where: Prisma.LeadWhereInput = {
      isDeleted: deletedOnly,
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { leadRef: { contains: search, mode: 'insensitive' } },
        { country: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (statusParam && statusParam !== 'ALL' && Object.values(LeadStatus).includes(statusParam as LeadStatus)) {
      where.status = statusParam as LeadStatus
    }

    if (sourceParam && sourceParam !== 'ALL' && Object.values(LeadSource).includes(sourceParam as LeadSource)) {
      where.source = sourceParam as LeadSource
    }

    if (assignedAdminId && assignedAdminId !== 'ALL') {
      where.assignedAdminId = assignedAdminId
    }

    if (assignedAgentId && assignedAgentId !== 'ALL') {
      where.assignedAgentId = assignedAgentId === 'UNASSIGNED' ? null : assignedAgentId
    }

    const [leads, total] = await Promise.all([
      db.lead.findMany({
        where,
        include: {
          assignedAdmin: { select: { id: true, name: true, email: true } },
          assignedAgent: {
            select: { id: true, agentCode: true, name: true, email: true, verificationStatus: true },
          },
          propertyInterests: {
            include: {
              property: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  cityName: true,
                  area: true,
                  areaSqft: true,
                  commissionRatePerSqft: true,
                },
              },
            },
            orderBy: { createdAt: 'desc' },
          },
          _count: {
            select: {
              enquiries: true,
              followUps: true,
              deals: true,
              propertyInterests: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      db.lead.count({ where }),
    ])

    return NextResponse.json({
      leads,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    })
  } catch (error) {
    console.error('Error listing leads:', error)
    return NextResponse.json({ error: 'Failed to load leads.' }, { status: 500 })
  }
}

/**
 * POST /api/admin/leads
 * Manually create a new buyer/investor Lead in the CRM.
 */
export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_CREATE)
  if (auth instanceof Response) return auth

  try {
    const rawBody = await request.json()
    const parsed = createLeadSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid lead payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const email = normalizeLeadEmail(data.email || null)
    const phone = normalizeLeadPhone(data.phone || null)

    if (email || phone) {
      const duplicate = await db.lead.findFirst({
        where: {
          OR: [
            ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
            ...(phone ? [{ phone }] : []),
          ],
        },
        select: { id: true, leadRef: true, name: true },
      })

      if (duplicate) {
        return NextResponse.json(
          {
            error: `A lead with matching contact details already exists (${duplicate.leadRef}: ${duplicate.name}).`,
            existingLeadId: duplicate.id,
          },
          { status: 409 }
        )
      }
    }

    const status = data.status ?? LeadStatus.NEW
    const propertyIds = data.propertyIds ? Array.from(new Set(data.propertyIds)) : []

    const lead = await db.lead.create({
      data: {
        leadRef: generateLeadRef(),
        name: data.name,
        email,
        phone,
        country: data.country?.trim() || null,
        status,
        source: data.source ?? LeadSource.MANUAL,
        notes: data.notes?.trim() || null,
        assignedAdminId: data.assignedAdminId || null,
        convertedAt: status === LeadStatus.CONVERTED ? new Date() : null,
        propertyInterests:
          propertyIds.length > 0
            ? {
                create: propertyIds.map((propertyId) => ({
                  propertyId,
                  source: 'MANUAL',
                })),
              }
            : undefined,
      },
      include: {
        assignedAdmin: { select: { id: true, name: true, email: true } },
        propertyInterests: {
          include: { property: { select: { id: true, name: true, slug: true } } },
        },
      },
    })

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'CREATE_LEAD',
      entityType: 'LEAD',
      entityId: lead.id,
      summary: `Created lead ${lead.leadRef} (${lead.name})`,
      metadata: { leadRef: lead.leadRef, status: lead.status, source: lead.source },
    })

    return NextResponse.json({ lead }, { status: 201 })
  } catch (error) {
    console.error('Error creating lead:', error)
    return NextResponse.json({ error: 'Failed to create lead.' }, { status: 500 })
  }
}

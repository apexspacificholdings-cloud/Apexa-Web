import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requireVerifiedAgentLead } from '@/lib/agent/agentLeadAuth'
import { isAgentAllowedLeadStatus, requiresOutcomeReason } from '@/lib/leads'
import { LeadStatus } from '@prisma/client'

export const dynamic = 'force-dynamic'

const FORBIDDEN_MASTER_FIELDS = [
  'name',
  'email',
  'phone',
  'assignedAgentId',
  'assignedAdminId',
  'source',
  'convertedAt',
  'leadRef',
]

const agentUpdateLeadSchema = z.object({
  status: z.nativeEnum(LeadStatus).optional(),
  outcomeReason: z.string().trim().optional().nullable(),
  outcomeNotes: z.string().trim().optional().nullable(),
  preferredCountry: z.string().trim().optional().nullable(),
  preferredCategory: z.string().trim().optional().nullable(),
  budgetMin: z.number().nonnegative().optional().nullable(),
  budgetMax: z.number().nonnegative().optional().nullable(),
  budgetCurrency: z.string().trim().max(3).optional().nullable(),
  preferredBedrooms: z.number().int().min(0).max(50).optional().nullable(),
  purchasePurpose: z.string().trim().optional().nullable(),
  preferredChannel: z.string().trim().optional().nullable(),
  requirementsSummary: z.string().trim().optional().nullable(),
})

/**
 * GET /api/agent/leads/[id]
 * Returns full lead details for the assigned verified agent.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  try {
    const lead = await db.lead.findUnique({
      where: { id },
      include: {
        propertyInterests: {
          include: {
            property: {
              select: {
                id: true,
                name: true,
                slug: true,
                cityName: true,
                price: true,
                askingPriceNumeric: true,
                askingCurrency: true,
                type: true,
                beds: true,
                baths: true,
                area: true,
                areaSqft: true,
                commissionRatePerSqft: true,
                hasCompletedDeal: true,
                country: { select: { name: true, slug: true } },
              },
            },
            recommendedByAgent: { select: { id: true, name: true, agentCode: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        enquiries: {
          include: {
            property: { select: { id: true, name: true, slug: true } },
            replies: {
              include: { sender: { select: { id: true, name: true, email: true } } },
              orderBy: { sentAt: 'asc' },
            },
          },
          orderBy: { submittedAt: 'desc' },
        },
        communications: {
          include: {
            agent: { select: { id: true, name: true, agentCode: true } },
            admin: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        followUps: {
          include: {
            property: { select: { id: true, name: true, slug: true } },
          },
          orderBy: { dueAt: 'asc' },
        },
        deals: {
          include: {
            property: {
              select: {
                id: true,
                name: true,
                slug: true,
                cityName: true,
                country: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!lead) {
      return NextResponse.json({ success: false, error: 'Lead not found.' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      lead: {
        ...lead,
        budgetMin: lead.budgetMin !== null ? Number(lead.budgetMin) : null,
        budgetMax: lead.budgetMax !== null ? Number(lead.budgetMax) : null,
        assignedSqft: lead.assignedSqft !== null ? Number(lead.assignedSqft) : null,
        commissionRatePerSqft:
          lead.commissionRatePerSqft !== null ? Number(lead.commissionRatePerSqft) : null,
        estimatedCommission:
          lead.estimatedCommission !== null ? Number(lead.estimatedCommission) : null,
      },
    })
  } catch (error) {
    console.error('Error loading agent lead profile:', error)
    return NextResponse.json({ success: false, error: 'Failed to load lead profile.' }, { status: 500 })
  }
}

/**
 * PATCH /api/agent/leads/[id]
 * Allows the assigned verified agent to update working lead status and buying requirements.
 * Blocks CONVERTED (admin-only) and master contact/assignment edits with 403.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  if (ctx.lead.isDeleted) {
    return NextResponse.json(
      { success: false, error: 'This lead has been removed by Apex Administrator.' },
      { status: 403 }
    )
  }

  try {
    const rawBody = await request.json()

    // Reject attempts to mutate admin-controlled master fields
    for (const forbiddenKey of FORBIDDEN_MASTER_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(rawBody, forbiddenKey)) {
        return NextResponse.json(
          {
            success: false,
            error: `Forbidden: Agents cannot modify master field "${forbiddenKey}".`,
          },
          { status: 403 }
        )
      }
    }

    const parsed = agentUpdateLeadSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid lead update payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data

    if (data.status !== undefined) {
      if (!isAgentAllowedLeadStatus(data.status)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Forbidden: Only administrators can mark a lead as Converted after verifying the transaction.',
          },
          { status: 403 }
        )
      }

      if (requiresOutcomeReason(data.status) && !data.outcomeReason?.trim()) {
        return NextResponse.json(
          {
            success: false,
            error: `A reason is required when marking a lead as ${data.status}.`,
          },
          { status: 400 }
        )
      }
    }

    const updateData: Record<string, any> = {}
    if (data.status !== undefined) updateData.status = data.status
    if (data.outcomeReason !== undefined) updateData.outcomeReason = data.outcomeReason?.trim() || null
    if (data.outcomeNotes !== undefined) updateData.outcomeNotes = data.outcomeNotes?.trim() || null
    if (data.status === LeadStatus.LOST && data.outcomeReason) {
      updateData.lostReason = data.outcomeReason.trim()
    }
    if (data.preferredCountry !== undefined) updateData.preferredCountry = data.preferredCountry?.trim() || null
    if (data.preferredCategory !== undefined) updateData.preferredCategory = data.preferredCategory?.trim() || null
    if (data.budgetMin !== undefined) updateData.budgetMin = data.budgetMin
    if (data.budgetMax !== undefined) updateData.budgetMax = data.budgetMax
    if (data.budgetCurrency !== undefined) {
      updateData.budgetCurrency = data.budgetCurrency?.trim().toUpperCase() || null
    }
    if (data.preferredBedrooms !== undefined) updateData.preferredBedrooms = data.preferredBedrooms
    if (data.purchasePurpose !== undefined) updateData.purchasePurpose = data.purchasePurpose?.trim() || null
    if (data.preferredChannel !== undefined) updateData.preferredChannel = data.preferredChannel?.trim() || null
    if (data.requirementsSummary !== undefined) {
      updateData.requirementsSummary = data.requirementsSummary?.trim() || null
    }

    const updated = await db.lead.update({
      where: { id },
      data: updateData,
    })

    if (data.status === LeadStatus.QUALIFIED) {
      const interests = await db.leadPropertyInterest.findMany({
        where: { leadId: id },
        include: { property: { select: { name: true } } },
        take: 3,
      })
      const propNames =
        interests.map((i) => i.property.name).filter(Boolean).join(', ') || 'General Portfolio'

      await db.adminActivityLog
        .create({
          data: {
            adminEmail: ctx.agent.email,
            action: 'AGENT_QUALIFIED_LEAD',
            entityType: 'Lead',
            entityId: id,
            summary: `Agent ${ctx.agent.name} (${ctx.agent.agentCode}) qualified lead ${ctx.lead.name} (${ctx.lead.leadRef}) for ${propNames}`,
            metadata: {
              leadId: id,
              leadRef: ctx.lead.leadRef,
              leadName: ctx.lead.name,
              agentId: ctx.agent.id,
              agentName: ctx.agent.name,
              agentCode: ctx.agent.agentCode,
              propertyNames: propNames,
            },
          },
        })
        .catch(() => {})
    }

    return NextResponse.json({
      success: true,
      lead: {
        ...updated,
        budgetMin: updated.budgetMin !== null ? Number(updated.budgetMin) : null,
        budgetMax: updated.budgetMax !== null ? Number(updated.budgetMax) : null,
      },
    })
  } catch (error) {
    console.error('Error updating agent lead:', error)
    return NextResponse.json({ success: false, error: 'Failed to update lead.' }, { status: 500 })
  }
}

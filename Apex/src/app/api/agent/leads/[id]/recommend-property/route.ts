import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { LeadStatus } from '@prisma/client'
import { db } from '@/lib/db'
import { requireVerifiedAgentLead } from '@/lib/agent/agentLeadAuth'
import { parseAreaSqft } from '@/lib/agent/financialCalculator'
import { isAgentAllowedLeadStatus } from '@/lib/leads'

export const dynamic = 'force-dynamic'

const recommendSchema = z.object({
  propertyId: z.string().trim().min(1, 'propertyId is required.'),
  notes: z.string().trim().optional().nullable(),
})

/**
 * POST /api/agent/leads/[id]/recommend-property
 * Associates an existing Apex property listing with the assigned Lead as a recommendation.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  try {
    const rawBody = await request.json()
    const parsed = recommendSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid payload.' },
        { status: 400 }
      )
    }

    const { propertyId, notes } = parsed.data
    const property = await db.property.findFirst({
      where: { id: propertyId, isArchived: false },
      select: { id: true, name: true, cityName: true, askingCurrency: true },
    })
    if (!property) {
      return NextResponse.json({ success: false, error: 'Property not found.' }, { status: 404 })
    }

    const interest = await db.leadPropertyInterest.upsert({
      where: {
        leadId_propertyId: { leadId: id, propertyId: property.id },
      },
      update: {
        recommendedByAgentId: ctx.agent.id,
        notes: notes?.trim() || undefined,
      },
      create: {
        leadId: id,
        propertyId: property.id,
        recommendedByAgentId: ctx.agent.id,
        source: 'AGENT_RECOMMENDED',
        notes: notes?.trim() || null,
      },
      include: {
        property: {
          select: {
            id: true,
            name: true,
            slug: true,
            cityName: true,
            price: true,
            askingCurrency: true,
            country: { select: { name: true } },
          },
        },
        recommendedByAgent: { select: { id: true, name: true, agentCode: true } },
      },
    })

    return NextResponse.json({ success: true, interest }, { status: 201 })
  } catch (error) {
    console.error('Error recommending property to lead:', error)
    return NextResponse.json({ success: false, error: 'Failed to recommend property.' }, { status: 500 })
  }
}

const patchInterestSchema = z
  .object({
    interestId: z.string().trim().min(1),
    interestState: z.enum(['EXPLICIT_INTEREST', 'NOT_INTERESTED', 'AGENT_RECOMMENDED']).optional(),
    pipelineStatus: z.nativeEnum(LeadStatus).optional(),
  })
  .refine((d) => d.interestState !== undefined || d.pipelineStatus !== undefined, {
    message: 'Provide interestState or pipelineStatus.',
  })

/**
 * PATCH /api/agent/leads/[id]/recommend-property
 * Allows the assigned agent to switch a property between Explicit Interest, Recommended, and Not Interested.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  try {
    const rawBody = await request.json()
    const parsed = patchInterestSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid interest update.' },
        { status: 400 }
      )
    }

    if (parsed.data.pipelineStatus && !isAgentAllowedLeadStatus(parsed.data.pipelineStatus)) {
      return NextResponse.json(
        {
          success: false,
          error: `Agents cannot set property status to ${parsed.data.pipelineStatus}. Use Submit Deal for Closure instead.`,
        },
        { status: 403 }
      )
    }

    const existing = await db.leadPropertyInterest.findFirst({
      where: { id: parsed.data.interestId, leadId: id },
      include: {
        property: { select: { id: true, name: true, area: true, areaSqft: true } },
      },
    })
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Property interest not found.' }, { status: 404 })
    }

    const updated = await db.$transaction(async (tx) => {
      const updatePayload: Record<string, any> = {}
      if (parsed.data.interestState !== undefined) {
        updatePayload.source = parsed.data.interestState
        if (parsed.data.interestState === 'EXPLICIT_INTEREST') {
          updatePayload.recommendedByAgentId = ctx.agent.id
        }
      }
      if (parsed.data.pipelineStatus !== undefined) {
        updatePayload.pipelineStatus = parsed.data.pipelineStatus
      }

      const row = await tx.leadPropertyInterest.update({
        where: { id: existing.id },
        data: updatePayload,
      })

      if (parsed.data.interestState === 'EXPLICIT_INTEREST') {
        const nextSqft =
          existing.property.areaSqft !== null
            ? Number(existing.property.areaSqft)
            : parseAreaSqft(existing.property.area)

        await tx.lead.update({
          where: { id },
          data: {
            assignedSqft: nextSqft,
            commissionRatePerSqft: null,
            estimatedCommission: null,
            commissionStatus: 'PENDING_RATE_REVIEW',
          },
        })

        await tx.adminActivityLog.create({
          data: {
            adminEmail: ctx.agent.email,
            action: 'AGENT_SWITCHED_PROPERTY_INTEREST',
            entityType: 'Lead',
            entityId: id,
            summary: `Agent ${ctx.agent.name} (${ctx.agent.agentCode}) switched ${ctx.lead.name} (${ctx.lead.leadRef}) to "${existing.property.name}"${nextSqft ? ` (${nextSqft.toLocaleString()} sqft)` : ''} — Rate Review Needed`,
            metadata: {
              leadId: id,
              leadRef: ctx.lead.leadRef,
              propertyId: existing.property.id,
              propertyName: existing.property.name,
              sqft: nextSqft,
            },
          },
        })
      }

      const summaryParts: string[] = []
      if (parsed.data.interestState) {
        summaryParts.push(`interest to ${parsed.data.interestState.replaceAll('_', ' ')}`)
      }
      if (parsed.data.pipelineStatus) {
        summaryParts.push(`stage to ${parsed.data.pipelineStatus.replaceAll('_', ' ')}`)
      }

      await tx.leadCommunication.create({
        data: {
          leadId: id,
          agentId: ctx.agent.id,
          channel: 'OTHER',
          direction: 'OUTBOUND',
          summary: `Updated "${existing.property.name}" (${summaryParts.join(', ')}).`,
          isInternalNote: true,
        },
      })

      return row
    })

    return NextResponse.json({ success: true, interest: updated })
  } catch (error) {
    console.error('Error updating property interest state:', error)
    return NextResponse.json({ success: false, error: 'Failed to update property interest.' }, { status: 500 })
  }
}

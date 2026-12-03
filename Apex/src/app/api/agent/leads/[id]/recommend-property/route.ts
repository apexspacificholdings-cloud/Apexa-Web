import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requireVerifiedAgentLead } from '@/lib/agent/agentLeadAuth'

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

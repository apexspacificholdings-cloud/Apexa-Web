import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { customAlphabet } from 'nanoid'
import { Prisma, LeadStatus, CommunicationChannel, CommunicationDirection } from '@prisma/client'
import { db } from '@/lib/db'
import { requireVerifiedAgentLead } from '@/lib/agent/agentLeadAuth'
import { sendClientDealSubmittedEmail } from '@/lib/email'
import { computePerSqftCommission, parseAreaSqft } from '@/lib/agent/financialCalculator'
import {
  SUPPORTED_CURRENCY_CODES,
  SUPPORTED_CURRENCY_REGISTRY,
  SupportedCurrencyCode,
  validateCurrencyMinorUnits,
} from '@/config/currencies'

export const dynamic = 'force-dynamic'

const generateDealRef = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 8)

const submitDealSchema = z.object({
  propertyId: z.string().trim().min(1, 'Property selection is required.'),
  actualSalePrice: z.number().positive('Agreed sale price must be greater than zero.'),
  currency: z.string().trim().min(3).max(3),
  buyerName: z.string().trim().optional().nullable(),
  buyerContact: z.string().trim().optional().nullable(),
  transactionDate: z.string().optional().nullable(),
  soldAreaSqft: z.number().positive().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  closingDocs: z
    .array(z.object({ name: z.string().trim().min(1), url: z.string().trim().min(1) }))
    .min(1, 'At least one closing document must be uploaded before submitting.'),
})

/**
 * POST /api/agent/leads/[id]/submit-deal
 * Agent submits a negotiated deal for Admin verification & closure.
 * Sets Deal.status = UNDER_CONTRACT and Lead.status = DEAL_SUBMITTED.
 * NEVER marks Lead as CONVERTED or Property as sold (admin-only via Close Deal & Mark as Sold).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  const { agent, lead } = ctx

  try {
    const rawBody = await request.json()
    const parsed = submitDealSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid deal submission payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const currencyCode = data.currency.toUpperCase() as SupportedCurrencyCode
    if (!SUPPORTED_CURRENCY_CODES.includes(currencyCode)) {
      return NextResponse.json(
        { success: false, error: `Unsupported currency "${data.currency}".` },
        { status: 400 }
      )
    }

    const priceDecimal = new Prisma.Decimal(data.actualSalePrice.toString())
    if (!validateCurrencyMinorUnits(priceDecimal, currencyCode)) {
      const allowed = SUPPORTED_CURRENCY_REGISTRY[currencyCode]?.minorUnits ?? 2
      return NextResponse.json(
        {
          success: false,
          error: `${currencyCode} does not permit more than ${allowed} decimal place${allowed === 1 ? '' : 's'}.`,
        },
        { status: 400 }
      )
    }

    const property = await db.property.findFirst({
      where: { id: data.propertyId, isArchived: false },
      include: {
        deals: {
          where: { status: { not: 'LOST' } },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!property) {
      return NextResponse.json({ success: false, error: 'Property not found.' }, { status: 404 })
    }

    if (property.hasCompletedDeal) {
      return NextResponse.json(
        { success: false, error: 'This property already has a completed sale.' },
        { status: 409 }
      )
    }

    const txDate = data.transactionDate ? new Date(data.transactionDate) : new Date()
    if (isNaN(txDate.getTime())) {
      return NextResponse.json({ success: false, error: 'Invalid transactionDate.' }, { status: 400 })
    }

    const resolvedBuyerName = data.buyerName?.trim() || lead.name
    const resolvedBuyerContact = data.buyerContact?.trim() || lead.email || lead.phone || null

    const result = await db.$transaction(async (tx) => {
      const existingOpenDeal = property.deals.find(
        (d) => d.status !== 'COMPLETED' && d.status !== 'LOST'
      )

      const resolvedSqft =
        data.soldAreaSqft ??
        (lead.assignedSqft !== null ? Number(lead.assignedSqft) : null) ??
        (property.areaSqft !== null ? Number(property.areaSqft) : null) ??
        parseAreaSqft(property.area)

      const resolvedRate =
        (lead.commissionRatePerSqft !== null ? Number(lead.commissionRatePerSqft) : null) ??
        (property.commissionRatePerSqft !== null ? Number(property.commissionRatePerSqft) : null)

      const computedComm =
        resolvedSqft && resolvedRate ? computePerSqftCommission(resolvedSqft, resolvedRate) : null

      const dealPayload = {
        leadId: lead.id,
        buyerName: resolvedBuyerName,
        buyerContact: resolvedBuyerContact,
        actualSalePrice: priceDecimal,
        saleCurrency: currencyCode,
        soldAreaSqft: resolvedSqft,
        commissionRatePerSqft: resolvedRate,
        commissionAmount: computedComm,
        commissionCurrency: (lead.commissionCurrency || 'INR').toUpperCase(),
        status: 'UNDER_CONTRACT' as const,
        submittedByAgentId: agent.id,
        submittedAt: new Date(),
        transactionDate: txDate,
        closingDocs: data.closingDocs ? (data.closingDocs as any) : undefined,
        notes: data.notes?.trim() || `Submitted by agent ${agent.name} (${agent.agentCode})`,
      }

      const deal = existingOpenDeal
        ? await tx.deal.update({
            where: { id: existingOpenDeal.id },
            data: dealPayload,
          })
        : await tx.deal.create({
            data: {
              dealRef: `DEAL-${generateDealRef()}`,
              propertyId: property.id,
              ...dealPayload,
            },
          })

      const updatedLead = await tx.lead.update({
        where: { id: lead.id },
        data: { status: LeadStatus.DEAL_SUBMITTED },
      })

      await tx.leadPropertyInterest.upsert({
        where: { leadId_propertyId: { leadId: lead.id, propertyId: property.id } },
        update: { recommendedByAgentId: agent.id, pipelineStatus: LeadStatus.DEAL_SUBMITTED },
        create: {
          leadId: lead.id,
          propertyId: property.id,
          recommendedByAgentId: agent.id,
          source: 'DEAL_SUBMITTED',
          pipelineStatus: LeadStatus.DEAL_SUBMITTED,
        },
      })

      await tx.leadCommunication.create({
        data: {
          leadId: lead.id,
          agentId: agent.id,
          channel: CommunicationChannel.OTHER,
          direction: CommunicationDirection.OUTBOUND,
          summary: `Submitted deal ${deal.dealRef} for "${property.name}" at ${currencyCode} ${Number(
            priceDecimal
          ).toLocaleString()} for admin verification.`,
          isInternalNote: true,
        },
      })

      await tx.adminActivityLog.create({
        data: {
          adminEmail: agent.email,
          action: 'AGENT_SUBMITTED_DEAL',
          entityType: 'Deal',
          entityId: deal.id,
          summary: `Agent ${agent.name} (${agent.agentCode}) submitted deal ${deal.dealRef} for "${property.name}" (${currencyCode} ${priceDecimal.toString()})`,
          metadata: {
            leadId: lead.id,
            leadRef: lead.leadRef,
            propertyId: property.id,
            agentId: agent.id,
            actualSalePrice: priceDecimal.toString(),
            saleCurrency: currencyCode,
          },
        },
      })

      return { deal, lead: updatedLead }
    })

    if (lead.email) {
      sendClientDealSubmittedEmail({
        clientName: resolvedBuyerName,
        clientEmail: lead.email,
        propertyName: property.name,
        dealRef: result.deal.dealRef,
        salePrice: Number(priceDecimal),
        currency: currencyCode,
        agentName: agent.name,
      }).catch(() => {})
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Deal submitted for admin verification and closure.',
        deal: {
          ...result.deal,
          actualSalePrice: result.deal.actualSalePrice ? Number(result.deal.actualSalePrice) : null,
        },
        leadStatus: result.lead.status,
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error submitting deal for closure:', error)
    return NextResponse.json({ success: false, error: 'Failed to submit deal.' }, { status: 500 })
  }
}

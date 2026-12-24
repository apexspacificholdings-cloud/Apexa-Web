import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { closeDealTransaction } from '@/../prisma/deal_service'
import { revalidatePropertyCms } from '@/lib/revalidate'
import { sendAgentDealClosedEmail, sendClientDealClosedEmail } from '@/lib/email'
import { computePerSqftCommission, parseAreaSqft } from '@/lib/agent/financialCalculator'
import { formatCurrencyAmount } from '@/config/currencies'
import { customAlphabet } from 'nanoid'

const generateDealRef = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 8)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.DEALS_CLOSE)
  if (auth instanceof Response) return auth

  try {
    const { id: propertyId } = await params
    const body = await request.json()
    const {
      actualSalePrice,
      currency,
      keepPubliclyVisible,
      buyerName,
      buyerContact,
      notes,
      leadId,
      createLead,
      soldAreaSqft,
      commissionRatePerSqft,
      commissionCurrency,
    } = body

    if (actualSalePrice === undefined || actualSalePrice === null) {
      return NextResponse.json({ error: 'Actual sale price is required.' }, { status: 400 })
    }

    if (!currency || typeof currency !== 'string') {
      return NextResponse.json({ error: 'Sale currency is required.' }, { status: 400 })
    }

    if (keepPubliclyVisible === undefined || typeof keepPubliclyVisible !== 'boolean') {
      return NextResponse.json(
        { error: 'Selection required: keepPubliclyVisible must be boolean (Option A vs Option B).' },
        { status: 400 }
      )
    }

    const property = await db.property.findUnique({
      where: { id: propertyId },
      include: {
        country: { select: { slug: true } },
        deals: {
          where: { status: { not: 'LOST' } },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!property) {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 })
    }

    if (property.hasCompletedDeal) {
      return NextResponse.json(
        { error: 'This property already has a completed deal. A property cannot have more than one completed sale.' },
        { status: 409 }
      )
    }

    // Find eligible open deal or create one
    let targetDeal = property.deals.find((d) => d.status !== 'COMPLETED' && d.status !== 'LOST')

    if (!targetDeal) {
      targetDeal = await db.deal.create({
        data: {
          dealRef: `DEAL-${generateDealRef()}`,
          propertyId,
          buyerName: buyerName?.trim() || null,
          buyerContact: buyerContact?.trim() || null,
          status: 'UNDER_CONTRACT',
          notes: notes?.trim() || 'Direct closure via Current Projects',
        },
      })
    } else if (buyerName || buyerContact) {
      targetDeal = await db.deal.update({
        where: { id: targetDeal.id },
        data: {
          buyerName: buyerName?.trim() || targetDeal.buyerName,
          buyerContact: buyerContact?.trim() || targetDeal.buyerContact,
        },
      })
    }

    const result = await closeDealTransaction(db as any, {
      dealId: targetDeal.id,
      propertyId,
      adminUserId: auth.id,
      adminUserEmail: auth.email,
      actualSalePrice,
      currency,
      keepPubliclyVisible,
      notes: notes?.trim(),
      leadId: typeof leadId === 'string' && leadId.trim() ? leadId.trim() : null,
      createLead:
        createLead && typeof createLead === 'object' && typeof createLead.name === 'string'
          ? createLead
          : null,
    })

    // Snapshot per-sqft commission payout on the closed deal
    const linkedLead = result.lead?.id
      ? await db.lead.findUnique({
          where: { id: result.lead.id },
          select: { assignedSqft: true, commissionRatePerSqft: true, commissionCurrency: true },
        })
      : null

    const finalSqft =
      soldAreaSqft !== undefined && soldAreaSqft !== null && Number(soldAreaSqft) > 0
        ? Number(soldAreaSqft)
        : targetDeal.soldAreaSqft !== null
        ? Number(targetDeal.soldAreaSqft)
        : linkedLead?.assignedSqft !== null && linkedLead?.assignedSqft !== undefined
        ? Number(linkedLead.assignedSqft)
        : property.areaSqft !== null
        ? Number(property.areaSqft)
        : parseAreaSqft(property.area)

    const finalRatePerSqft =
      commissionRatePerSqft !== undefined &&
      commissionRatePerSqft !== null &&
      Number(commissionRatePerSqft) >= 0
        ? Number(commissionRatePerSqft)
        : targetDeal.commissionRatePerSqft !== null
        ? Number(targetDeal.commissionRatePerSqft)
        : linkedLead?.commissionRatePerSqft !== null && linkedLead?.commissionRatePerSqft !== undefined
        ? Number(linkedLead.commissionRatePerSqft)
        : property.commissionRatePerSqft !== null
        ? Number(property.commissionRatePerSqft)
        : null

    const finalCommissionCurrency = (
      (typeof commissionCurrency === 'string' && commissionCurrency.trim()) ||
      targetDeal.commissionCurrency ||
      linkedLead?.commissionCurrency ||
      'INR'
    ).toUpperCase()

    let finalCommissionAmount: number | null = null
    if (finalSqft && finalRatePerSqft && finalSqft > 0 && finalRatePerSqft > 0) {
      finalCommissionAmount = computePerSqftCommission(finalSqft, finalRatePerSqft)
      await db.deal.update({
        where: { id: targetDeal.id },
        data: {
          soldAreaSqft: finalSqft,
          commissionRatePerSqft: finalRatePerSqft,
          commissionAmount: finalCommissionAmount,
          commissionCurrency: finalCommissionCurrency,
        },
      })
    }

    revalidatePropertyCms({
      slug: property.slug,
      countrySlug: property.country?.slug,
    })

    // Notify & email listing agent (property.agentId) AND/OR buyer-side submitting agent (targetDeal.submittedByAgentId)
    const notifyAgentIds = Array.from(
      new Set([property.agentId, targetDeal.submittedByAgentId].filter((x): x is string => Boolean(x)))
    )
    const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
    const salePriceNum = Number(actualSalePrice) || 0

    for (const notifyAgentId of notifyAgentIds) {
      try {
        const agent = await db.agent.findUnique({
          where: { id: notifyAgentId },
          select: { name: true, email: true, agentCode: true, defaultCommissionPct: true },
        })

        if (agent) {
          const commissionPct =
            property.agentCommissionPct !== null && property.agentCommissionPct !== undefined
              ? Number(property.agentCommissionPct)
              : 0
          const commissionAmount =
            finalCommissionAmount !== null
              ? finalCommissionAmount
              : (salePriceNum * commissionPct) / 100
          const commDisplay =
            finalCommissionAmount !== null && finalSqft && finalRatePerSqft
              ? `${formatCurrencyAmount(finalCommissionAmount, finalCommissionCurrency)} (${finalSqft.toLocaleString()} sqft × ${formatCurrencyAmount(finalRatePerSqft, finalCommissionCurrency)}/sqft)`
              : `${currency} ${commissionAmount.toLocaleString()} (${commissionPct}%)`

          await db.agentNotification.create({
            data: {
              agentId: notifyAgentId,
              title: 'Congratulations — Deal Verified & Closed!',
              message: `Deal ${targetDeal.dealRef} for "${property.name}" has been verified and closed by Admin (${currency} ${salePriceNum.toLocaleString()}). Your commission payout: ${commDisplay}.`,
              type: 'DEAL_CLOSED',
              linkUrl: '/agent/commissions',
            },
          }).catch(() => {})

          sendAgentDealClosedEmail({
            agentName: agent.name,
            agentEmail: agent.email,
            agentCode: agent.agentCode,
            propertyName: property.name,
            city: property.cityName,
            salePrice: salePriceNum,
            currency,
            agentCommissionPct: commissionPct,
            commissionAmount,
            dealRef: targetDeal.dealRef,
            baseUrl: requestOrigin,
          }).catch((err) => {
            console.error('Non-fatal: Failed to send deal closed notification email to agent:', err)
          })
        }
      } catch (agentErr) {
        console.error('Non-fatal: Error querying agent for deal closed email:', agentErr)
      }
    }

    // Send final deal closed confirmation email to the buyer/lead
    let leadEmail: string | null = null
    if (result.lead?.id) {
      const leadRow = await db.lead.findUnique({
        where: { id: result.lead.id },
        select: { email: true },
      })
      leadEmail = leadRow?.email || null
    }
    const buyerEmailCandidate =
      leadEmail ||
      (targetDeal.buyerContact && targetDeal.buyerContact.includes('@') ? targetDeal.buyerContact : null)
    if (buyerEmailCandidate) {
      sendClientDealClosedEmail({
        clientName: result.lead?.name || targetDeal.buyerName || 'Valued Client',
        clientEmail: buyerEmailCandidate,
        propertyName: property.name,
        dealRef: targetDeal.dealRef,
        salePrice: salePriceNum,
        currency,
      }).catch(() => {})
    }

    return NextResponse.json({
      ok: true,
      message: `Deal closed successfully (${keepPubliclyVisible ? 'Option A: Public Acquired' : 'Option B: Unlisted Sold'}).`,
      deal: result.deal,
      property: result.property,
      lead: result.lead,
    })
  } catch (error: any) {
    console.error('Error closing deal on property:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to close deal.' },
      { status: 400 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { closeDealTransaction } from '@/../prisma/deal_service'
import { revalidatePropertyCms } from '@/lib/revalidate'
import { sendAgentDealClosedEmail } from '@/lib/email'

/**
 * POST /api/admin/deals/[id]/complete
 * Completes a transaction with mandatory Option A vs Option B public-visibility selection.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.DEALS_CLOSE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const body = await request.json()
    const { actualSalePrice, currency, keepPubliclyVisible, notes } = body

    if (actualSalePrice === undefined || actualSalePrice === null) {
      return NextResponse.json({ error: 'Actual sale price is required.' }, { status: 400 })
    }

    if (!currency || typeof currency !== 'string') {
      return NextResponse.json({ error: 'Sale currency is required.' }, { status: 400 })
    }

    if (keepPubliclyVisible === undefined || typeof keepPubliclyVisible !== 'boolean') {
      return NextResponse.json(
        { error: 'Mandatory choice required: keepPubliclyVisible must be a boolean (true for Option A, false for Option B).' },
        { status: 400 }
      )
    }

    // Fetch deal to get propertyId & slug for cache revalidation
    const deal = await db.deal.findUnique({
      where: { id },
      select: {
        id: true,
        dealRef: true,
        propertyId: true,
        status: true,
        property: {
          select: {
            name: true,
            cityName: true,
            slug: true,
            agentId: true,
            agentCommissionPct: true,
            country: { select: { slug: true } },
            agent: { select: { name: true, email: true, agentCode: true } },
          },
        },
      },
    })

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    const result = await closeDealTransaction(db, {
      dealId: id,
      propertyId: deal.propertyId,
      adminUserId: auth.id,
      adminUserEmail: auth.email,
      actualSalePrice,
      currency,
      keepPubliclyVisible,
      notes,
    })

    revalidatePropertyCms({
      slug: deal.property?.slug,
      countrySlug: deal.property?.country?.slug,
    })

    if (deal.property?.agentId && deal.property?.agent) {
      const commissionPct =
        deal.property.agentCommissionPct !== null && deal.property.agentCommissionPct !== undefined
          ? Number(deal.property.agentCommissionPct)
          : 0
      const salePriceNum = Number(actualSalePrice) || 0
      const commissionAmount = (salePriceNum * commissionPct) / 100

      await db.agentNotification.create({
        data: {
          agentId: deal.property.agentId,
          title: 'Congratulations — Your Project Got Sold!',
          message: `Your property "${deal.property.name}" has been marked SOLD (${currency} ${salePriceNum.toLocaleString()}). You will receive a confirmation call soon from our team to discuss your commission (${commissionPct}%) and settlement details.`,
          type: 'DEAL_CLOSED',
          linkUrl: '/agent/commissions',
        },
      }).catch(() => {})

      const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
      sendAgentDealClosedEmail({
        agentName: deal.property.agent.name,
        agentEmail: deal.property.agent.email,
        agentCode: deal.property.agent.agentCode,
        propertyName: deal.property.name,
        city: deal.property.cityName,
        salePrice: salePriceNum,
        currency,
        agentCommissionPct: commissionPct,
        commissionAmount,
        dealRef: deal.dealRef,
        baseUrl: requestOrigin,
      }).catch((err) => {
        console.error('Non-fatal: Failed to send deal closed email to agent:', err)
      })
    }

    return NextResponse.json({
      ok: true,
      message: `Deal marked as COMPLETED (${keepPubliclyVisible ? 'Option A: Public Acquired' : 'Option B: Unlisted Sold'}).`,
      deal: result.deal,
      property: result.property,
    })
  } catch (error: any) {
    if (error?.message?.startsWith('Conflict')) {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    if (error?.message?.startsWith('Invalid Transition') || error?.message?.startsWith('Integrity Violation')) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    if (error?.message?.includes('minorUnits') || error?.message?.includes('currency code') || error?.message?.includes('greater than zero')) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Error completing deal:', error)
    return NextResponse.json({ error: error?.message || 'Failed to complete deal' }, { status: 500 })
  }
}

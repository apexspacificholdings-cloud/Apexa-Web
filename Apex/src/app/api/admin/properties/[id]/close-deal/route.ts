import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { closeDealTransaction } from '@/../prisma/deal_service'
import { revalidatePropertyCms } from '@/lib/revalidate'
import { sendAgentDealClosedEmail } from '@/lib/email'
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

    revalidatePropertyCms({
      slug: property.slug,
      countrySlug: property.country?.slug,
    })

    // If listing is an agent-represented mandate, notify agent of sale & calculated commission
    if (property.agentId) {
      try {
        const agent = await db.agent.findUnique({
          where: { id: property.agentId },
          select: { name: true, email: true, agentCode: true },
        })

        if (agent) {
          const commissionPct = Number(property.agentCommissionPct || 2.0)
          const salePriceNum = Number(actualSalePrice) || 0
          const commissionAmount = (salePriceNum * commissionPct) / 100

          await db.agentNotification.create({
            data: {
              agentId: property.agentId,
              title: 'Congratulations — Your Project Got Sold!',
              message: `Your property "${property.name}" has been marked SOLD (${currency} ${salePriceNum.toLocaleString()}). You will receive a confirmation call soon from our team to discuss your commission (${commissionPct}%) and settlement details.`,
              type: 'DEAL_CLOSED',
              linkUrl: '/agent/commissions',
            },
          }).catch(() => {})

          const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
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

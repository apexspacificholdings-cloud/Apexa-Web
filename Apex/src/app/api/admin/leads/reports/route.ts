import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { DealStatus, LeadStatus, Prisma } from '@prisma/client'

function getStartDateFromRange(range: string): Date | null {
  const now = new Date()
  switch (range) {
    case '7d':
      return new Date(now.getTime() - 7 * 86400_000)
    case '30d':
      return new Date(now.getTime() - 30 * 86400_000)
    case '90d':
      return new Date(now.getTime() - 90 * 86400_000)
    case 'ytd':
      return new Date(now.getFullYear(), 0, 1)
    default:
      return null
  }
}

function escapeCsv(val: unknown): string {
  let str = val === null || val === undefined ? '' : String(val)
  // Guard against CSV/Excel formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * GET /api/admin/leads/reports
 * Production analytics: conversion funnel, source/country/property attribution,
 * response-time SLA metrics, revenue breakdown, and optional CSV export (?format=csv).
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_REPORTS)
  if (auth instanceof Response) return auth

  try {
    const sp = request.nextUrl.searchParams
    const range = (sp.get('range') || 'all').toLowerCase()
    const format = (sp.get('format') || 'json').toLowerCase()
    const startDate = getStartDateFromRange(range)

    const leadWhere: Prisma.LeadWhereInput = startDate ? { createdAt: { gte: startDate } } : {}
    const dealWhere: Prisma.DealWhereInput = {
      status: DealStatus.COMPLETED,
      leadId: { not: null },
      ...(startDate ? { closedAt: { gte: startDate } } : {}),
    }

    const [leads, completedDeals, buyerEnquiries] = await Promise.all([
      db.lead.findMany({
        where: leadWhere,
        include: {
          propertyInterests: {
            include: { property: { select: { id: true, name: true, slug: true } } },
          },
          deals: {
            where: { status: DealStatus.COMPLETED },
            select: { id: true, actualSalePrice: true, saleCurrency: true, actualSalePriceBase: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.deal.findMany({
        where: dealWhere,
        select: {
          id: true,
          propertyId: true,
          actualSalePrice: true,
          saleCurrency: true,
          actualSalePriceBase: true,
          property: { select: { id: true, name: true } },
        },
      }),
      db.enquiry.findMany({
        where: {
          leadId: { not: null },
          ...(startDate ? { submittedAt: { gte: startDate } } : {}),
        },
        select: {
          id: true,
          submittedAt: true,
          replies: {
            where: { direction: 'OUTBOUND' },
            select: { sentAt: true },
            orderBy: { sentAt: 'asc' },
            take: 1,
          },
        },
      }),
    ])

    const funnel: Record<LeadStatus, number> = {
      NEW: 0,
      IN_PROGRESS: 0,
      QUALIFIED: 0,
      CONVERTED: 0,
      LOST: 0,
    }
    const sourceMap = new Map<string, { source: string; total: number; converted: number }>()
    const countryMap = new Map<string, { country: string; total: number; converted: number }>()
    const propertyMap = new Map<
      string,
      { propertyId: string; name: string; interestedLeads: number; completedDeals: number }
    >()

    for (const lead of leads) {
      funnel[lead.status] += 1

      const srcKey = lead.source
      const srcEntry = sourceMap.get(srcKey) || { source: srcKey, total: 0, converted: 0 }
      srcEntry.total += 1
      if (lead.status === LeadStatus.CONVERTED) srcEntry.converted += 1
      sourceMap.set(srcKey, srcEntry)

      const countryKey = lead.country?.trim() || 'Unspecified'
      const countryEntry = countryMap.get(countryKey) || { country: countryKey, total: 0, converted: 0 }
      countryEntry.total += 1
      if (lead.status === LeadStatus.CONVERTED) countryEntry.converted += 1
      countryMap.set(countryKey, countryEntry)

      for (const interest of lead.propertyInterests) {
        const propEntry = propertyMap.get(interest.propertyId) || {
          propertyId: interest.propertyId,
          name: interest.property.name,
          interestedLeads: 0,
          completedDeals: 0,
        }
        propEntry.interestedLeads += 1
        propertyMap.set(interest.propertyId, propEntry)
      }
    }

    const revenueByCurrency: Record<string, { currency: string; amount: number; count: number }> = {}
    let totalRevenueBase = 0

    for (const deal of completedDeals) {
      if (deal.actualSalePriceBase !== null) {
        totalRevenueBase += Number(deal.actualSalePriceBase)
      }
      if (deal.saleCurrency && deal.actualSalePrice !== null) {
        const cur = deal.saleCurrency.toUpperCase()
        if (!revenueByCurrency[cur]) {
          revenueByCurrency[cur] = { currency: cur, amount: 0, count: 0 }
        }
        revenueByCurrency[cur].amount += Number(deal.actualSalePrice)
        revenueByCurrency[cur].count += 1
      }
      const propEntry = propertyMap.get(deal.propertyId) || {
        propertyId: deal.propertyId,
        name: deal.property.name,
        interestedLeads: 0,
        completedDeals: 0,
      }
      propEntry.completedDeals += 1
      propertyMap.set(deal.propertyId, propEntry)
    }

    let repliedCount = 0
    let totalResponseHours = 0
    for (const enq of buyerEnquiries) {
      const firstReply = enq.replies[0]
      if (firstReply) {
        repliedCount += 1
        const diffHours = Math.max(0, (firstReply.sentAt.getTime() - enq.submittedAt.getTime()) / 3600_000)
        totalResponseHours += diffHours
      }
    }

    const totalLeads = leads.length
    const conversionRate = totalLeads > 0 ? Number(((funnel.CONVERTED / totalLeads) * 100).toFixed(2)) : 0
    const avgFirstResponseHours =
      repliedCount > 0 ? Number((totalResponseHours / repliedCount).toFixed(2)) : null

    if (format === 'csv') {
      const headers = [
        'Lead Ref',
        'Name',
        'Email',
        'Phone',
        'Country',
        'Status',
        'Source',
        'Interested Properties',
        'Completed Deals',
        'Created At',
        'Converted At',
      ]
      const rows = leads.map((lead) => [
        escapeCsv(lead.leadRef),
        escapeCsv(lead.name),
        escapeCsv(lead.email),
        escapeCsv(lead.phone),
        escapeCsv(lead.country),
        escapeCsv(lead.status),
        escapeCsv(lead.source),
        escapeCsv(lead.propertyInterests.map((p) => p.property.name).join('; ')),
        escapeCsv(lead.deals.length),
        escapeCsv(lead.createdAt.toISOString()),
        escapeCsv(lead.convertedAt ? lead.convertedAt.toISOString() : ''),
      ])
      const csvBody = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')

      return new NextResponse(csvBody, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="lead-management-report-${range}.csv"`,
        },
      })
    }

    return NextResponse.json({
      range,
      funnel: {
        ...funnel,
        total: totalLeads,
        conversionRate,
      },
      bySource: Array.from(sourceMap.values()).sort((a, b) => b.total - a.total),
      byCountry: Array.from(countryMap.values()).sort((a, b) => b.total - a.total),
      topProperties: Array.from(propertyMap.values())
        .sort((a, b) => b.interestedLeads - a.interestedLeads || b.completedDeals - a.completedDeals)
        .slice(0, 10),
      responseMetrics: {
        totalBuyerEnquiries: buyerEnquiries.length,
        repliedCount,
        avgFirstResponseHours,
      },
      revenue: {
        completedDealsCount: completedDeals.length,
        totalRevenueBase: Number(totalRevenueBase.toFixed(2)),
        byCurrency: Object.values(revenueByCurrency).map((item) => ({
          ...item,
          amount: Number(item.amount.toFixed(2)),
        })),
      },
    })
  } catch (error) {
    console.error('Error generating lead reports:', error)
    return NextResponse.json({ error: 'Failed to generate lead reports.' }, { status: 500 })
  }
}

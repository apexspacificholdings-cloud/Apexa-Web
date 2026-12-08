'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Award, Search, ExternalLink, Building2, UserCheck } from 'lucide-react'

interface ClosedLeadRow {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  convertedAt: string | null
  assignedAgent: { id: string; name: string; agentCode: string } | null
  deals: Array<{
    id: string
    dealRef: string
    status: string
    actualSalePrice: number | null
    saleCurrency: string | null
    closedAt: string | null
    property: { id: string; name: string; cityName: string | null }
  }>
  _count: {
    communications: number
    followUps: number
  }
}

export default function ClosedLeadsClient({
  initialLeads,
}: {
  initialLeads: ClosedLeadRow[]
}) {
  const [search, setSearch] = useState('')

  const filtered = initialLeads.filter((l) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      l.name.toLowerCase().includes(q) ||
      l.leadRef.toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      (l.assignedAgent?.name || '').toLowerCase().includes(q) ||
      l.deals.some((d) => d.property.name.toLowerCase().includes(q) || d.dealRef.toLowerCase().includes(q))
    )
  })

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2">
            <Award className="w-6 h-6 text-emerald-700" />
            <span>Closed Leads &amp; Completed Purchases</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Verified buyer conversions, final sale values, and complete advisory journey records ({initialLeads.length} total).
          </p>
        </div>
        <Link
          href="/admin/leads/all"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-black/15 text-xs font-semibold text-[#0B1320] self-start"
        >
          <span>View All Leads</span>
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-black/10 p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search closed lead, ref, property, deal ref, or agent..."
            className="w-full bg-slate-50 border border-black/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320]"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-black/10 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-black/10 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Lead / Buyer</th>
                <th className="py-3 px-4">Purchased Property</th>
                <th className="py-3 px-4">Final Sale Price</th>
                <th className="py-3 px-4">Assigned Agent</th>
                <th className="py-3 px-4">Closed Date</th>
                <th className="py-3 px-4">Journey</th>
                <th className="py-3 px-4 text-right">Full Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No closed leads found.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => {
                  const completedDeal =
                    lead.deals.find((d) => d.status === 'COMPLETED') || lead.deals[0]
                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0B1320]">{lead.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {lead.leadRef}
                          {lead.email ? ` · ${lead.email}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {completedDeal ? (
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#0E2A47] shrink-0" />
                            <div>
                              <div className="font-medium text-[#0B1320]">
                                {completedDeal.property.name}
                              </div>
                              <div className="text-[10px] font-mono text-slate-500">
                                {completedDeal.dealRef}
                              </div>
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                        {completedDeal?.actualSalePrice
                          ? `${completedDeal.saleCurrency || 'USD'} ${Number(
                              completedDeal.actualSalePrice
                            ).toLocaleString()}`
                          : '—'}
                      </td>
                      <td className="py-3 px-4">
                        {lead.assignedAgent ? (
                          <div className="flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                            <span>
                              {lead.assignedAgent.name} ({lead.assignedAgent.agentCode})
                            </span>
                          </div>
                        ) : (
                          'Admin Direct'
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {completedDeal?.closedAt
                          ? new Date(completedDeal.closedAt).toLocaleDateString()
                          : lead.convertedAt
                          ? new Date(lead.convertedAt).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {lead._count.communications} msgs · {lead._count.followUps} tasks
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/admin/leads/all?leadId=${lead.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-400 text-[#0B1320] font-semibold"
                        >
                          <span>View Full Journey</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

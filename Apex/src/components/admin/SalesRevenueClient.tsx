'use client'

import React, { useState, useMemo } from 'react'
import { DollarSign, Building2, UserCheck, Search, Award, Download, FileText } from 'lucide-react'

export interface SalesDealRow {
  id: string
  dealRef: string
  propertyName: string
  propertyCity: string | null
  countryName: string | null
  buyerName: string
  buyerContact: string
  agentName: string
  currency: string
  amount: number
  closedAt: string | null
  leadId: string | null
  leadRef: string | null
}

export default function SalesRevenueClient({
  deals,
}: {
  deals: SalesDealRow[]
}) {
  const currencySummaries = useMemo(() => {
    const map = new Map<string, { currency: string; total: number; count: number }>()
    for (const d of deals) {
      const cur = (d.currency || 'USD').toUpperCase()
      const prev = map.get(cur) || { currency: cur, total: 0, count: 0 }
      prev.total += d.amount
      prev.count += 1
      map.set(cur, prev)
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || b.total - a.total)
  }, [deals])

  const [selectedCurrency, setSelectedCurrency] = useState<string>(
    () => currencySummaries[0]?.currency || 'ALL'
  )
  const [search, setSearch] = useState('')

  const topFiveCurrencies = currencySummaries.slice(0, 5)

  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
      if (selectedCurrency !== 'ALL' && d.currency.toUpperCase() !== selectedCurrency) {
        return false
      }
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (
        d.propertyName.toLowerCase().includes(q) ||
        d.buyerName.toLowerCase().includes(q) ||
        d.buyerContact.toLowerCase().includes(q) ||
        d.agentName.toLowerCase().includes(q) ||
        d.dealRef.toLowerCase().includes(q)
      )
    })
  }, [deals, selectedCurrency, search])

  const filteredTotalsByCurrency = useMemo(() => {
    const map = new Map<string, number>()
    for (const d of filteredDeals) {
      map.set(d.currency, (map.get(d.currency) || 0) + d.amount)
    }
    return Array.from(map.entries())
  }, [filteredDeals])

  const escapeCsvCell = (val: unknown): string => {
    const raw = val === null || val === undefined ? '' : String(val)
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
    return `"${safe.replace(/"/g, '""')}"`
  }

  const handleDownloadCsv = (scope: 'CURRENT' | 'OVERALL') => {
    const rows = scope === 'OVERALL' ? deals : filteredDeals
    const label = scope === 'OVERALL' ? 'overall' : selectedCurrency.toLowerCase()
    const headers = [
      'Deal Ref',
      'Project Name',
      'Country',
      'City',
      'Buyer Name',
      'Buyer Contact',
      'Agent Who Closed Deal',
      'Closed Date',
      'Currency',
      'Total Amount',
    ]

    const totalsMap = new Map<string, number>()
    const csvLines = [headers.map(escapeCsvCell).join(',')]
    for (const d of rows) {
      totalsMap.set(d.currency, (totalsMap.get(d.currency) || 0) + d.amount)
      csvLines.push(
        [
          d.dealRef,
          d.propertyName,
          d.countryName || '',
          d.propertyCity || '',
          d.buyerName,
          d.buyerContact,
          d.agentName,
          d.closedAt ? new Date(d.closedAt).toLocaleDateString() : '',
          d.currency,
          d.amount.toFixed(2),
        ]
          .map(escapeCsvCell)
          .join(',')
      )
    }

    csvLines.push('')
    csvLines.push(['OVERALL TOTAL SUMMARY', '', '', '', '', '', '', '', 'Currency', 'Total Sales'].map(escapeCsvCell).join(','))
    for (const [cur, total] of totalsMap.entries()) {
      csvLines.push(['', '', '', '', '', '', '', '', cur, total.toFixed(2)].map(escapeCsvCell).join(','))
    }

    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `apex-sales-revenue-${label}-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleDownloadPdf = (scope: 'CURRENT' | 'OVERALL') => {
    const rows = scope === 'OVERALL' ? deals : filteredDeals
    const scopeTitle =
      scope === 'OVERALL' || selectedCurrency === 'ALL'
        ? 'Overall Sales & Revenue (All Currencies)'
        : `${selectedCurrency} Sales & Revenue Breakdown`

    const totalsMap = new Map<string, { total: number; count: number }>()
    for (const d of rows) {
      const prev = totalsMap.get(d.currency) || { total: 0, count: 0 }
      prev.total += d.amount
      prev.count += 1
      totalsMap.set(d.currency, prev)
    }

    const escHtml = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')

    const summaryCardsHtml = Array.from(totalsMap.entries())
      .map(
        ([cur, info]) => `
        <div class="card">
          <div class="card-label">${escHtml(cur)} TOTAL SALES (${info.count} DEALS)</div>
          <div class="card-val">${escHtml(cur)} ${info.total.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}</div>
        </div>`
      )
      .join('')

    const rowsHtml = rows
      .map(
        (d) => `
        <tr>
          <td>${escHtml(d.dealRef)}</td>
          <td><strong>${escHtml(d.propertyName)}</strong><br/><span class="muted">${escHtml(
            [d.countryName, d.propertyCity].filter(Boolean).join(' · ')
          )}</span></td>
          <td>${escHtml(d.buyerName)}</td>
          <td>${escHtml(d.buyerContact)}</td>
          <td>${escHtml(d.agentName)}</td>
          <td>${d.closedAt ? new Date(d.closedAt).toLocaleDateString() : '—'}</td>
          <td class="num">${escHtml(d.currency)} ${d.amount.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}</td>
        </tr>`
      )
      .join('')

    const logoUrl = `${window.location.origin}/apex-logo-icon.png`

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Apex Pacific Holdings — ${escHtml(scopeTitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0B1320; margin: 0; padding: 20px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0E2A47; padding-bottom: 12px; margin-bottom: 18px; }
    .brand-row { display: flex; align-items: center; gap: 12px; }
    .brand-logo { width: 42px; height: 42px; object-fit: contain; border-radius: 8px; background: #070E1C; padding: 5px; }
    .brand { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #0E2A47; font-weight: 700; }
    h1 { margin: 4px 0 0; font-size: 20px; color: #0B1320; }
    .meta { font-size: 11px; color: #475569; text-align: right; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin-bottom: 18px; }
    .card { border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; background: #F8FAFC; }
    .card-label { font-size: 10px; color: #475569; font-weight: 700; }
    .card-val { font-size: 15px; font-weight: 700; color: #0E2A47; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #0E2A47; color: #FFFFFF; text-align: left; padding: 8px 10px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; }
    td { border-bottom: 1px solid #E2E8F0; padding: 8px 10px; vertical-align: top; }
    tr:nth-child(even) td { background: #F8FAFC; }
    .num { text-align: right; font-weight: 700; white-space: nowrap; }
    .muted { font-size: 10px; color: #64748B; }
    .footer-total { margin-top: 16px; border-top: 2px solid #0E2A47; padding-top: 10px; text-align: right; font-size: 12px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-row">
      <img src="${logoUrl}" alt="Apex Pacific Holdings" class="brand-logo" />
      <div>
        <div class="brand">Apex Pacific Holdings · Executive Portfolio Ledger</div>
        <h1>${escHtml(scopeTitle)}</h1>
      </div>
    </div>
    <div class="meta">
      Generated: ${new Date().toLocaleString()}<br/>
      Total Records: ${rows.length}
    </div>
  </div>
  <div class="cards">${summaryCardsHtml}</div>
  <table>
    <thead>
      <tr>
        <th>Deal Ref</th>
        <th>Project Name</th>
        <th>Buyer Name</th>
        <th>Buyer Contact</th>
        <th>Agent Who Closed Deal</th>
        <th>Closed Date</th>
        <th style="text-align:right">Total Amount</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="footer-total">
    Overall Total (${rows.length} deals):
    ${Array.from(totalsMap.entries())
      .map(
        ([cur, info]) =>
          `${escHtml(cur)} ${info.total.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`
      )
      .join(' &nbsp;|&nbsp; ')}
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`

    const win = window.open('', '_blank', 'width=1100,height=780')
    if (win) {
      win.document.open()
      win.document.write(html)
      win.document.close()
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-[#0E2A47]" />
            <span>Sales &amp; Revenue Breakdown</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Project-by-project completed deal revenue grouped by currency, with buyer and closing agent attribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleDownloadCsv('CURRENT')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-400 text-emerald-950 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{selectedCurrency === 'ALL' ? 'Export Overall CSV' : `Export ${selectedCurrency} CSV`}</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownloadPdf('CURRENT')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-400 text-[#0B1320] text-xs font-semibold cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{selectedCurrency === 'ALL' ? 'Export Overall PDF' : `Export ${selectedCurrency} PDF`}</span>
          </button>
          {selectedCurrency !== 'ALL' && (
            <>
              <button
                type="button"
                onClick={() => handleDownloadCsv('OVERALL')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-black/15 text-[#0B1320] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Overall CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf('OVERALL')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-black/15 text-[#0B1320] text-xs font-semibold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Overall PDF</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setSelectedCurrency('ALL')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
              selectedCurrency === 'ALL'
                ? 'bg-sky-100 border-sky-500 text-[#0B1320]'
                : 'bg-white border-black/15 text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Currencies ({deals.length} deals)
          </button>
        </div>
      </div>

      {/* Top 5 Big Currency Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {topFiveCurrencies.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-5 bg-white rounded-2xl border border-black/10 p-6 text-center text-xs text-slate-500">
            No completed deals recorded yet.
          </div>
        ) : (
          topFiveCurrencies.map((cs) => {
            const active = selectedCurrency === cs.currency
            return (
              <button
                key={cs.currency}
                type="button"
                onClick={() => setSelectedCurrency(active ? 'ALL' : cs.currency)}
                className={`text-left rounded-2xl border p-5 transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-50 border-sky-500 shadow-sm'
                    : 'bg-white border-black/10 hover:border-[#0E2A47]/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-[#0E2A47] uppercase">
                    {cs.currency} Total Sales
                  </span>
                  <Award className={`w-4 h-4 ${active ? 'text-sky-700' : 'text-amber-500'}`} />
                </div>
                <div className="text-xl font-bold font-mono text-[#0B1320] mt-2">
                  {cs.total.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  {cs.count} {cs.count === 1 ? 'closed deal' : 'closed deals'}
                </div>
              </button>
            )
          })
        )}
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-black/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name, buyer name, buyer contact, agent, or deal ref..."
            className="w-full bg-slate-50 border border-black/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320]"
          />
        </div>
        <div className="text-xs font-mono text-slate-600">
          Showing <span className="font-bold text-[#0B1320]">{filteredDeals.length}</span>{' '}
          {selectedCurrency === 'ALL' ? 'deals' : `${selectedCurrency} deals`}
        </div>
      </div>

      {/* Project-by-Project Revenue Table */}
      <div className="bg-white rounded-2xl border border-black/10 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-black/10 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Project Name</th>
                <th className="py-3 px-4">Buyer Name</th>
                <th className="py-3 px-4">Buyer Contact</th>
                <th className="py-3 px-4">Agent Who Closed Deal</th>
                <th className="py-3 px-4">Closed Date</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {filteredDeals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No completed deals match this currency or search filter.
                  </td>
                </tr>
              ) : (
                filteredDeals.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-[#0E2A47] shrink-0" />
                        <div>
                          <div className="font-semibold text-[#0B1320]">{d.propertyName}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {d.dealRef}
                            {d.countryName ? ` · ${d.countryName}` : ''}
                            {d.propertyCity ? ` · ${d.propertyCity}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0B1320]">{d.buyerName}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {d.buyerContact}
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-1.5 text-[#0B1320]">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>{d.agentName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {d.closedAt ? new Date(d.closedAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-800">
                      {d.currency}{' '}
                      {d.amount.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredTotalsByCurrency.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-black/15">
                  <td colSpan={5} className="py-3.5 px-4 font-bold text-[#0B1320] text-right uppercase font-mono text-[11px]">
                    Overall Total ({filteredDeals.length} deals)
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-[#0E2A47] space-y-0.5">
                    {filteredTotalsByCurrency.map(([cur, total]) => (
                      <div key={cur}>
                        {cur}{' '}
                        {total.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                    ))}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  )
}

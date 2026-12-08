'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Bell,
  Building2,
  Mail,
  Volume2,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  CheckCheck,
  Clock,
  Sparkles,
} from 'lucide-react'
import { playLuxuryNotificationChime } from '@/lib/audioChime'

interface RecentEnquiry {
  id: string
  enquiryRef: string
  leadId?: string | null
  name: string
  email: string
  phone: string
  serviceInterest?: string | null
  submittedAt?: string
  createdAt?: string
}

interface RecentSubmission {
  id: string
  name: string
  cityName?: string | null
  agent?: {
    name: string
    agentCode: string
  } | null
  updatedAt: string
}

interface RecentAgentVerification {
  id: string
  agentCode: string
  name: string
  email: string
  locationCity?: string | null
  updatedAt: string
}

interface RecentSubmittedDeal {
  id: string
  dealRef: string
  actualSalePrice: number | null
  saleCurrency: string | null
  submittedAt: string | null
  property: { id: string; name: string }
  lead: { id: string; leadRef: string; name: string } | null
  submittedByAgent: { id: string; name: string; agentCode: string } | null
}

interface AdminAlertsData {
  pendingSubmissions: number
  newEnquiries: number
  pendingAgentVerifications: number
  submittedDealsCount?: number
  qualifiedLeadsCount?: number
  propertySwitchesCount?: number
  totalAlerts: number
  recentEnquiries: RecentEnquiry[]
  recentSubmissions: RecentSubmission[]
  recentAgentVerifications: RecentAgentVerification[]
  recentSubmittedDeals?: RecentSubmittedDeal[]
  recentQualifiedLeads?: Array<{
    id: string
    entityId: string | null
    summary: string
    createdAt: string
  }>
  recentPropertySwitches?: Array<{
    id: string
    entityId: string | null
    summary: string
    createdAt: string
  }>
}

interface AdminNotificationBellProps {
  align?: 'left' | 'right'
}

export default function AdminNotificationBell({ align = 'right' }: AdminNotificationBellProps) {
  const router = useRouter()
  const [alerts, setAlerts] = useState<AdminAlertsData>({
    pendingSubmissions: 0,
    newEnquiries: 0,
    pendingAgentVerifications: 0,
    totalAlerts: 0,
    recentEnquiries: [],
    recentSubmissions: [],
    recentAgentVerifications: [],
  })
  const [isOpen, setIsOpen] = useState(false)
  const [soundTested, setSoundTested] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const previousAlertsRef = useRef<number>(0)
  const latestEnquiryIdRef = useRef<string | null>(null)
  const latestSubmissionIdRef = useRef<string | null>(null)
  const latestAgentIdRef = useRef<string | null>(null)
  const latestDealIdRef = useRef<string | null>(null)
  const isInitializedRef = useRef<boolean>(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Fast polling every 3.5 seconds for instant real-time notifications
  useEffect(() => {
    let isMounted = true

    async function checkAlerts() {
      try {
        const res = await fetch('/api/admin/live-check', {
          credentials: 'include',
          cache: 'no-store',
        })
        if (!res.ok) return
        const data = await res.json()
        if (!isMounted || !data.success) return

        const total = Number(data.totalAlerts || 0)
        const enquiries: RecentEnquiry[] = data.recentEnquiries || []
        const submissions: RecentSubmission[] = data.recentSubmissions || []
        const agentVerifications: RecentAgentVerification[] = data.recentAgentVerifications || []
        const submittedDeals: RecentSubmittedDeal[] = data.recentSubmittedDeals || []
        const qualifiedLeads = data.recentQualifiedLeads || []
        const propertySwitches = data.recentPropertySwitches || []

        const newestEnquiryId = enquiries[0]?.id || null
        const newestSubmissionId = submissions[0]?.id || null
        const newestAgentId = agentVerifications[0]?.id || null
        const newestDealId = submittedDeals[0]?.id || null

        // Detect new incoming enquiries, property submissions, agent KYC, or deal submissions in real-time
        const hasNewEvent =
          isInitializedRef.current &&
          (total > previousAlertsRef.current ||
            (newestEnquiryId && newestEnquiryId !== latestEnquiryIdRef.current) ||
            (newestSubmissionId && newestSubmissionId !== latestSubmissionIdRef.current) ||
            (newestAgentId && newestAgentId !== latestAgentIdRef.current) ||
            (newestDealId && newestDealId !== latestDealIdRef.current))

        if (hasNewEvent) {
          playLuxuryNotificationChime()
          window.dispatchEvent(new CustomEvent('apex:admin-live-update', { detail: data }))
          router.refresh()
        }

        isInitializedRef.current = true
        latestEnquiryIdRef.current = newestEnquiryId
        latestSubmissionIdRef.current = newestSubmissionId
        latestAgentIdRef.current = newestAgentId
        latestDealIdRef.current = newestDealId
        previousAlertsRef.current = total

        setAlerts({
          pendingSubmissions: Number(data.pendingSubmissions || 0),
          newEnquiries: Number(data.newEnquiries || 0),
          pendingAgentVerifications: Number(data.pendingAgentVerifications || 0),
          submittedDealsCount: Number(data.submittedDealsCount || 0),
          qualifiedLeadsCount: Number(data.qualifiedLeadsCount || 0),
          propertySwitchesCount: Number(data.propertySwitchesCount || 0),
          totalAlerts: total,
          recentEnquiries: enquiries,
          recentSubmissions: submissions,
          recentAgentVerifications: agentVerifications,
          recentSubmittedDeals: submittedDeals,
          recentQualifiedLeads: qualifiedLeads,
          recentPropertySwitches: propertySwitches,
        })
      } catch (err) {}
    }

    checkAlerts()
    const interval = setInterval(checkAlerts, 3500)

    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [router])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const handleTestSound = (e: React.MouseEvent) => {
    e.stopPropagation()
    playLuxuryNotificationChime()
    setSoundTested(true)
    setTimeout(() => setSoundTested(false), 2000)
  }

  // Click on a specific inquiry: mark it as READ immediately in DB, then redirect directly to it
  const handleSelectEnquiry = async (enq: RecentEnquiry) => {
    try {
      await fetch('/api/admin/live-check', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enquiryId: enq.id }),
      })
      setAlerts((prev) => ({
        ...prev,
        newEnquiries: Math.max(0, prev.newEnquiries - 1),
        totalAlerts: Math.max(0, prev.totalAlerts - 1),
        recentEnquiries: prev.recentEnquiries.filter((e) => e.id !== enq.id),
      }))
    } catch {}
    setIsOpen(false)
    const targetUrl = enq.leadId
      ? `/admin/leads/messages?id=${encodeURIComponent(enq.id)}`
      : `/admin/messages?id=${encodeURIComponent(enq.id)}`
    router.push(targetUrl)
    router.refresh()
  }

  // Click on a specific submission: redirect directly to it
  const handleSelectSubmission = (sub: RecentSubmission) => {
    setIsOpen(false)
    router.push(`/admin/submissions?id=${encodeURIComponent(sub.id)}`)
    router.refresh()
  }

  // Click on a specific agent KYC verification: redirect directly to agent dossier
  const handleSelectAgentVerification = (agent: RecentAgentVerification) => {
    setIsOpen(false)
    router.push(`/admin/agents?id=${encodeURIComponent(agent.id)}`)
    router.refresh()
  }

  // Mark all dismissible alerts (enquiries, qualified leads, property switches) as read
  const handleMarkAllRead = async () => {
    try {
      setMarkingAll(true)
      await fetch('/api/admin/live-check', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      setAlerts((prev) => {
        const remaining =
          prev.pendingSubmissions +
          prev.pendingAgentVerifications +
          (prev.submittedDealsCount || 0)
        previousAlertsRef.current = remaining
        return {
          ...prev,
          newEnquiries: 0,
          qualifiedLeadsCount: 0,
          propertySwitchesCount: 0,
          totalAlerts: remaining,
          recentEnquiries: [],
          recentQualifiedLeads: [],
          recentPropertySwitches: [],
        }
      })
      router.refresh()
    } catch {
    } finally {
      setMarkingAll(false)
    }
  }

  const hasAlerts = alerts.totalAlerts > 0

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-lg bg-white/70 hover:bg-white text-[#0B1320] border border-black/15 relative transition-all shadow-xs cursor-pointer flex items-center justify-center"
        title="Admin Notifications & Alerts"
        aria-label="Admin Notifications & Alerts"
      >
        <Bell className="w-4 h-4 text-[#0B1320]" />
        {hasAlerts && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center ring-2 ring-white shadow-sm animate-pulse">
            {alerts.totalAlerts > 99 ? '99+' : alerts.totalAlerts}
          </span>
        )}
      </button>

      {/* Popover Dropdown - Aligned safely so it NEVER clips or overflows the screen */}
      {isOpen && (
        <div
          className={`absolute mt-2 w-80 sm:w-96 max-w-[calc(100vw-32px)] bg-white border border-black/15 rounded-2xl shadow-2xl z-50 overflow-hidden text-[#0B1320] font-sans animate-in fade-in zoom-in-95 duration-150 ${
            align === 'left' ? 'left-0 sm:left-0' : 'right-0'
          }`}
          style={{
            transformOrigin: align === 'left' ? 'top left' : 'top right',
          }}
        >
          {/* Header */}
          <div className="p-3.5 px-4 border-b border-gray-100 bg-[#F8FAFC] flex items-center justify-between">
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-xs uppercase tracking-wider text-[#0B1320] flex items-center gap-1.5 truncate">
                <Bell className="w-3.5 h-3.5 text-[#0E2A47] shrink-0" />
                Admin Alerts Desk
              </h3>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5 truncate">
                Real-time submissions & inquiries
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleTestSound}
                className="px-2 py-0.5 rounded text-[10px] font-mono bg-white hover:bg-gray-100 text-[#0E2A47] border border-gray-200 transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                title="Test notification audio chime"
              >
                <Volume2 className="w-3 h-3 text-sky-600" />
                <span>{soundTested ? 'Playing...' : 'Test Sound'}</span>
              </button>

              {(alerts.newEnquiries > 0 ||
                (alerts.qualifiedLeadsCount || 0) > 0 ||
                (alerts.propertySwitchesCount || 0) > 0) && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={markingAll}
                  className="px-2 py-0.5 rounded text-[10px] font-mono bg-white hover:bg-gray-100 text-[#0E2A47] border border-gray-200 transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                  title="Mark all notifications as read"
                >
                  <CheckCheck className="w-3 h-3 text-emerald-600" />
                  <span>{markingAll ? 'Clearing...' : 'Read All'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Feed Content */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-gray-100 p-1">
            {/* 1. Recent Client Inquiries Section */}
            {alerts.recentEnquiries.length > 0 && (
              <div className="p-2 space-y-1.5">
                <div className="flex items-center justify-between px-2 pt-1 pb-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-sky-900 font-bold flex items-center gap-1">
                    <Mail className="w-3 h-3 text-sky-600" />
                    New Inquiries ({alerts.newEnquiries})
                  </span>
                  <span className="text-[9px] font-mono text-gray-400">Click to Review & Read</span>
                </div>
                {alerts.recentEnquiries.map((enq) => (
                  <div
                    key={enq.id}
                    onClick={() => handleSelectEnquiry(enq)}
                    className="p-2.5 rounded-xl bg-sky-50/60 hover:bg-sky-100/70 border border-sky-100 transition-all cursor-pointer flex items-start gap-2.5 group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                      <Mail className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#0B1320] truncate group-hover:text-sky-800 transition-colors">
                          {enq.name}
                        </span>
                        <span className="text-[9px] font-mono text-gray-400 shrink-0">
                          {new Date(enq.submittedAt || enq.createdAt || Date.now()).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-600 truncate mt-0.5 font-mono">
                        {enq.serviceInterest || 'General Property Inquiry'}
                      </div>
                      <div className="text-[10px] text-sky-700 font-mono mt-0.5 flex items-center gap-1">
                        <span className="font-bold">{enq.enquiryRef}</span>
                        <span>· {enq.email}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-sky-700 transition-colors shrink-0 mt-2" />
                  </div>
                ))}
              </div>
            )}

            {/* 2. Agent Qualified Leads */}
            {(alerts.recentQualifiedLeads?.length || 0) > 0 && (
              <div className="p-2 space-y-1.5 border-b border-gray-100">
                <div className="flex items-center justify-between px-2 pt-1 pb-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-indigo-900 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-indigo-600" />
                    Agent Qualified Leads ({alerts.qualifiedLeadsCount || alerts.recentQualifiedLeads?.length})
                  </span>
                  <span className="text-[9px] font-mono text-gray-400">Click to View Lead</span>
                </div>
                {alerts.recentQualifiedLeads?.map((ql) => (
                  <div
                    key={ql.id}
                    onClick={() => {
                      setIsOpen(false)
                      router.push(ql.entityId ? `/admin/leads/all?leadId=${ql.entityId}` : '/admin/leads/all')
                      router.refresh()
                    }}
                    className="p-2.5 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/70 border border-indigo-200 transition-all cursor-pointer space-y-0.5"
                  >
                    <p className="text-[11px] font-semibold text-gray-900 leading-snug">
                      {ql.summary}
                    </p>
                    <p className="text-[10px] font-mono text-gray-500">
                      {new Date(ql.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* 2b. Agent Switched Property Interest -> Rate Review Needed */}
            {(alerts.recentPropertySwitches?.length || 0) > 0 && (
              <div className="p-2 space-y-1.5 border-b border-gray-100">
                <div className="flex items-center justify-between px-2 pt-1 pb-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-amber-900 font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-600" />
                    Property Switched — Rate Review ({alerts.propertySwitchesCount || alerts.recentPropertySwitches?.length})
                  </span>
                  <span className="text-[9px] font-mono text-gray-400">Set ₹/sqft</span>
                </div>
                {alerts.recentPropertySwitches?.map((ps) => (
                  <div
                    key={ps.id}
                    onClick={() => {
                      setIsOpen(false)
                      router.push(ps.entityId ? `/admin/leads/all?leadId=${ps.entityId}` : '/admin/leads/all')
                      router.refresh()
                    }}
                    className="p-2.5 rounded-xl bg-amber-50/80 hover:bg-amber-100/80 border border-amber-200 transition-all cursor-pointer space-y-0.5"
                  >
                    <p className="text-[11px] font-semibold text-gray-900 leading-snug">
                      {ps.summary}
                    </p>
                    <p className="text-[10px] font-mono text-gray-500">
                      {new Date(ps.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* 3. Agent Deal Submissions for Closure */}
            {(alerts.recentSubmittedDeals?.length || 0) > 0 && (
              <div className="p-2 space-y-1.5">
                <div className="flex items-center justify-between px-2 pt-1 pb-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-900 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Agent Deal Submissions ({alerts.submittedDealsCount || alerts.recentSubmittedDeals?.length})
                  </span>
                  <span className="text-[9px] font-mono text-gray-400">Click to Close Deal</span>
                </div>
                {alerts.recentSubmittedDeals?.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => {
                      setIsOpen(false)
                      router.push(deal.lead?.id ? `/admin/leads/all?leadId=${deal.lead.id}` : '/admin/leads/all')
                      router.refresh()
                    }}
                    className="p-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200 transition-all cursor-pointer flex items-start gap-2.5 group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-[#0B1320] truncate">
                        {deal.property.name}
                      </div>
                      <div className="text-[11px] text-emerald-900 font-mono mt-0.5">
                        {deal.saleCurrency} {deal.actualSalePrice?.toLocaleString()} · {deal.lead?.name || deal.dealRef}
                      </div>
                      {deal.submittedByAgent && (
                        <div className="text-[10px] text-gray-500 font-mono">
                          By {deal.submittedByAgent.name} ({deal.submittedByAgent.agentCode})
                        </div>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-emerald-700 shrink-0 mt-2" />
                  </div>
                ))}
              </div>
            )}

            {/* 3. Recent Property Submissions Section */}
            {alerts.recentSubmissions.length > 0 && (
              <div className="p-2 space-y-1.5">
                <div className="flex items-center justify-between px-2 pt-1 pb-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-amber-900 font-bold flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-amber-600" />
                    Pending Submissions ({alerts.pendingSubmissions})
                  </span>
                  <span className="text-[9px] font-mono text-gray-400">Click to Audit</span>
                </div>
                {alerts.recentSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    onClick={() => handleSelectSubmission(sub)}
                    className="p-2.5 rounded-xl bg-amber-50/60 hover:bg-amber-100/70 border border-amber-100 transition-all cursor-pointer flex items-start gap-2.5 group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                      <Building2 className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#0B1320] truncate group-hover:text-amber-800 transition-colors">
                          {sub.name}
                        </span>
                        <span className="text-[9px] font-mono text-gray-400 shrink-0">
                          {new Date(sub.updatedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-600 truncate mt-0.5">
                        {sub.cityName || 'Prime Location'}
                      </div>
                      {sub.agent && (
                        <div className="text-[10px] text-amber-800 font-mono mt-0.5">
                          Agent: {sub.agent.name} ({sub.agent.agentCode})
                        </div>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-amber-800 transition-colors shrink-0 mt-2" />
                  </div>
                ))}
              </div>
            )}

            {/* 3. Recent Agent KYC Verifications Section */}
            {alerts.recentAgentVerifications.length > 0 && (
              <div className="p-2 space-y-1.5">
                <div className="flex items-center justify-between px-2 pt-1 pb-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-indigo-900 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-indigo-600" />
                    Agent Verifications ({alerts.pendingAgentVerifications})
                  </span>
                  <span className="text-[9px] font-mono text-gray-400">Click to Inspect</span>
                </div>
                {alerts.recentAgentVerifications.map((agent) => (
                  <div
                    key={agent.id}
                    onClick={() => handleSelectAgentVerification(agent)}
                    className="p-2.5 rounded-xl bg-indigo-50/60 hover:bg-indigo-100/70 border border-indigo-100 transition-all cursor-pointer flex items-start gap-2.5 group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#0B1320] truncate group-hover:text-indigo-800 transition-colors">
                          {agent.name}
                        </span>
                        <span className="text-[9px] font-mono text-gray-400 shrink-0">
                          {new Date(agent.updatedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-600 truncate mt-0.5">
                        Submitted initial document verification
                      </div>
                      <div className="text-[10px] text-indigo-800 font-mono mt-0.5">
                        {agent.agentCode} {agent.locationCity ? `· ${agent.locationCity}` : ''}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-indigo-800 transition-colors shrink-0 mt-2" />
                  </div>
                ))}
              </div>
            )}

            {/* Zero State */}
            {alerts.totalAlerts === 0 && (
              <div className="py-8 px-4 text-center space-y-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                <p className="text-xs font-semibold text-[#0B1320]">All Desk Alerts Cleared</p>
                <p className="text-[11px] text-gray-500 max-w-xs mx-auto">
                  No unreviewed client inquiries or pending property submissions at this time.
                </p>
              </div>
            )}
          </div>

          {/* Footer Navigation */}
          <div className="p-3 border-t border-gray-100 bg-[#F8FAFC] flex items-center justify-between">
            <Link
              href="/admin/submissions"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-[#0E2A47] hover:underline flex items-center gap-1"
            >
              All Submissions
              <ExternalLink className="w-3 h-3" />
            </Link>
            <Link
              href="/admin/messages"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-gray-600 hover:text-black hover:underline flex items-center gap-1"
            >
              All Enquiries
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

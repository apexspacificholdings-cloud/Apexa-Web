'use client'

import React from 'react'
import Link from 'next/link'
import {
  Building,
  Clock,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  TrendingUp,
  ArrowRight,
  ShieldAlert,
  Percent,
  ExternalLink,
  Award,
  MapPin,
  Target,
  Users,
  CalendarClock,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'
import { formatMultiCurrencyTotals } from '@/lib/currency'
import type { AgentLeadMetrics } from '@/lib/agent/agentLeadMetrics'

interface AgentMetrics {
  totalProperties: number
  pendingReview: number
  changesRequested: number
  approvedPublished: number
  dealsClosed: number
  estimatedCommissionPipeline: number
  receivedCommissionTotal?: number
  pipelineByCurrency?: Record<string, number>
  receivedByCurrency?: Record<string, number>
}

interface RecentPropertyItem {
  id: string
  name: string
  slug: string
  submissionStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED'
  mandateType: string | null
  askingCurrency: string
  askingPriceNumeric: number | null
  ownerExpectedPrice: number | null
  agentCommissionPct: number | null
  adminFeedbackNotes: string | null
  cityName: string | null
  updatedAt: string
}

interface AgentDashboardClientProps {
  agent: {
    id: string
    agentCode: string
    name: string
    email: string
    phone: string
    verificationStatus: string
    agencyName: string | null
    locationCity: string | null
    defaultCommissionPct: number
  }
  metrics: AgentMetrics
  leadMetrics?: AgentLeadMetrics
  recentProperties: RecentPropertyItem[]
  unreadNotificationsCount?: number
}

export default function AgentDashboardClient({
  agent,
  metrics,
  leadMetrics,
  recentProperties,
  unreadNotificationsCount = 0,
}: AgentDashboardClientProps) {
  const isVerified = agent.verificationStatus === 'VERIFIED'

  function getStatusBadge(status: string) {
    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Published Live
          </span>
        )
      case 'PENDING_REVIEW':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600" />
            Under Review
          </span>
        )
      case 'CHANGES_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800 border border-rose-300 animate-pulse">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            Action Required
          </span>
        )
      case 'DRAFT':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-300">
            Draft
          </span>
        )
    }
  }

  return (
    <AgentLayoutShell agent={agent} unreadNotificationsCount={unreadNotificationsCount}>
      <div className="space-y-8">
        {/* Verification Warning Alert if Unverified */}
        {!isVerified && (
          <div className="p-4 sm:p-5 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-amber-900">
                  Profile Verification Required
                </h3>
                <p className="text-xs text-amber-800/80 mt-0.5">
                  Your broker profile is currently unverified. Complete identity and licensing compliance to unlock property submissions.
                </p>
              </div>
            </div>
            <Link
              href="/agent/profile"
              className="px-4 py-2 rounded-lg bg-amber-800 text-white text-xs font-medium hover:bg-amber-900 transition whitespace-nowrap shadow-sm"
            >
              Verify Profile Now
            </Link>
          </div>
        )}

        {/* Changes Requested Banner if any */}
        {metrics.changesRequested > 0 && (
          <div className="p-4 sm:p-5 bg-rose-50 border border-rose-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-rose-900">
                  {metrics.changesRequested} Property Submission{metrics.changesRequested > 1 ? 's' : ''} Need Revision
                </h3>
                <p className="text-xs text-rose-800/80 mt-0.5">
                  Apex Administration has reviewed your listings and requested documentation or spec adjustments.
                </p>
              </div>
            </div>
            <Link
              href="/agent/properties?status=CHANGES_REQUESTED"
              className="px-4 py-2 rounded-lg bg-rose-800 text-white text-xs font-medium hover:bg-rose-900 transition whitespace-nowrap shadow-sm"
            >
              View Feedback Notes
            </Link>
          </div>
        )}

        {/* Welcome & Profile Summary */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#0B1320]/10">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320]">
                Welcome back, {agent.name}
              </h1>
            </div>
            <p className="text-xs text-[#0B1320]/60 mt-1 flex items-center gap-2">
              <span className="font-mono font-semibold text-[#0B1320]">{agent.agentCode}</span>
              {agent.agencyName && <span>· {agent.agencyName}</span>}
              {agent.locationCity && <span>· {agent.locationCity}</span>}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isVerified ? (
              <Link
                href="/agent/properties/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                Submit New Property
              </Link>
            ) : (
              <Link
                href="/agent/profile"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-800 text-white text-xs font-medium hover:bg-amber-900 transition shadow-sm"
              >
                Complete Verification
              </Link>
            )}
          </div>
        </div>

        {/* ASSIGNED LEADS OVERVIEW (BUYER CRM) */}
        {leadMetrics && (
          <div className="bg-white rounded-xl border border-[#0B1320]/10 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-serif font-semibold text-[#0B1320] flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#0E2A47]" />
                  <span>Assigned Leads Overview</span>
                </h2>
                <p className="text-xs text-[#0B1320]/55 mt-0.5">
                  Buyer enquiries assigned to you. Click any card to view filtered Assigned Leads.
                </p>
              </div>
              <Link
                href="/agent/leads"
                className="text-xs font-medium text-[#0B1320] hover:underline flex items-center gap-1"
              >
                Open Assigned Leads
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Link
                href="/agent/leads"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-[#0B1320]/30 transition block"
              >
                <div className="text-[11px] text-[#0B1320]/65 flex items-center justify-between">
                  <span>Total Assigned Leads</span>
                  <Users className="w-3.5 h-3.5 text-[#0E2A47]" />
                </div>
                <div className="text-2xl font-serif font-bold text-[#0B1320] mt-1">
                  {leadMetrics.totalAssignedLeads}
                </div>
              </Link>

              <Link
                href="/agent/leads?status=NEW"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-sky-400 transition block"
              >
                <div className="text-[11px] text-sky-800">New / Uncontacted</div>
                <div className="text-2xl font-serif font-bold text-sky-900 mt-1">
                  {leadMetrics.newLeads}
                </div>
              </Link>

              <Link
                href="/agent/leads?status=IN_PROGRESS_BUCKET"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-amber-400 transition block"
              >
                <div className="text-[11px] text-amber-800">Leads In Progress</div>
                <div className="text-2xl font-serif font-bold text-amber-900 mt-1">
                  {leadMetrics.inProgressLeads}
                </div>
              </Link>

              <Link
                href="/agent/leads?status=QUALIFIED"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-indigo-400 transition block"
              >
                <div className="text-[11px] text-indigo-800">Qualified Leads</div>
                <div className="text-2xl font-serif font-bold text-indigo-900 mt-1">
                  {leadMetrics.qualifiedLeads}
                </div>
              </Link>

              <Link
                href="/agent/leads?status=NEGOTIATION"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-orange-400 transition block"
              >
                <div className="text-[11px] text-orange-800">Under Negotiation</div>
                <div className="text-2xl font-serif font-bold text-orange-900 mt-1">
                  {leadMetrics.negotiationLeads}
                </div>
              </Link>

              <Link
                href="/agent/leads?followUps=pending"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-rose-400 transition block"
              >
                <div className="text-[11px] text-rose-800 flex items-center justify-between">
                  <span>Pending Follow-ups</span>
                  <CalendarClock className="w-3.5 h-3.5 text-rose-600" />
                </div>
                <div className="text-2xl font-serif font-bold text-rose-900 mt-1">
                  {leadMetrics.pendingFollowUps}
                  {leadMetrics.overdueFollowUps > 0 && (
                    <span className="text-[10px] font-mono ml-2 text-rose-700">
                      ({leadMetrics.overdueFollowUps} overdue)
                    </span>
                  )}
                </div>
              </Link>

              <Link
                href="/agent/leads?status=DEAL_SUBMITTED"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-teal-400 transition block"
              >
                <div className="text-[11px] text-teal-800">Deals Submitted</div>
                <div className="text-2xl font-serif font-bold text-teal-900 mt-1">
                  {leadMetrics.dealsSubmitted}
                </div>
              </Link>

              <Link
                href="/agent/leads?status=CONVERTED"
                className="p-4 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 hover:border-emerald-400 transition block"
              >
                <div className="text-[11px] text-emerald-800">Converted Leads</div>
                <div className="text-2xl font-serif font-bold text-emerald-900 mt-1">
                  {leadMetrics.convertedLeads}
                </div>
              </Link>
            </div>
          </div>
        )}

        {/* 6 KEY METRIC CARDS - ALL CLICKABLE */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {/* Card 1: Total Properties */}
          <Link
            href="/agent/properties"
            className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-2 hover:border-[#0B1320]/30 hover:shadow-md transition group block cursor-pointer"
            title="View All Submissions"
          >
            <div className="flex items-center justify-between text-[#0B1320]/70 text-xs">
              <span className="group-hover:underline">Submissions</span>
              <Building className="w-4 h-4 text-[#0B1320]/40 group-hover:text-[#0B1320]" />
            </div>
            <div className="text-2xl font-serif font-bold text-[#0B1320]">
              {metrics.totalProperties}
            </div>
            <p className="text-[11px] text-[#0B1320]/50 flex items-center justify-between">
              <span>All mandates</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition text-[#0B1320]/40" />
            </p>
          </Link>

          {/* Card 2: Under Review */}
          <Link
            href="/agent/properties?status=PENDING_REVIEW"
            className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-2 hover:border-amber-400 hover:shadow-md transition group block cursor-pointer"
            title="View Properties Under Review"
          >
            <div className="flex items-center justify-between text-amber-700 text-xs">
              <span className="group-hover:underline">Under Review</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-serif font-bold text-amber-900">
              {metrics.pendingReview}
            </div>
            <p className="text-[11px] text-amber-800/60 flex items-center justify-between">
              <span>Apex audit</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition text-amber-600" />
            </p>
          </Link>

          {/* Card 3: Action Required */}
          <Link
            href="/agent/properties?status=CHANGES_REQUESTED"
            className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-2 hover:border-rose-400 hover:shadow-md transition group block cursor-pointer"
            title="View Feedback & Changes Requested"
          >
            <div className="flex items-center justify-between text-rose-700 text-xs">
              <span className="group-hover:underline">Action Needed</span>
              <AlertCircle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-2xl font-serif font-bold text-rose-900">
              {metrics.changesRequested}
            </div>
            <p className="text-[11px] text-rose-800/60 flex items-center justify-between">
              <span>Feedback notes</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition text-rose-600" />
            </p>
          </Link>

          {/* Card 4: Published Live */}
          <Link
            href="/agent/properties?status=APPROVED"
            className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-2 hover:border-emerald-400 hover:shadow-md transition group block cursor-pointer"
            title="View Published Properties"
          >
            <div className="flex items-center justify-between text-emerald-700 text-xs">
              <span className="group-hover:underline">Published Live</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-serif font-bold text-emerald-900">
              {metrics.approvedPublished}
            </div>
            <p className="text-[11px] text-emerald-800/60 flex items-center justify-between">
              <span>Active listings</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition text-emerald-600" />
            </p>
          </Link>

          {/* Card 5: Pipeline Commission */}
          <Link
            href="/agent/commissions"
            className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-2 hover:border-sky-400 hover:shadow-md transition group block cursor-pointer"
            title="View Pipeline Commissions & Ledger"
          >
            <div className="flex items-center justify-between text-sky-700 text-xs">
              <span className="group-hover:underline">Pipeline Cut</span>
              <TrendingUp className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-lg sm:text-xl font-serif font-bold text-sky-950 truncate" title={formatMultiCurrencyTotals(metrics.pipelineByCurrency, 'No active pipeline')}>
              {formatMultiCurrencyTotals(metrics.pipelineByCurrency, '—')}
            </div>
            <p className="text-[11px] text-sky-800/60 flex items-center justify-between">
              <span>{metrics.totalProperties === 0 ? 'Add property to set currency' : 'Est. pipeline'}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition text-sky-600" />
            </p>
          </Link>

          {/* Card 6: Received Commission / Sold Projects */}
          <Link
            href="/agent/properties?status=SOLD"
            className="p-5 bg-emerald-50/60 rounded-xl border border-emerald-300 hover:border-emerald-500 shadow-sm space-y-2 hover:shadow-md transition group block cursor-pointer"
            title="View Sold Projects and Commission Payouts"
          >
            <div className="flex items-center justify-between text-emerald-900 text-xs font-semibold">
              <span className="group-hover:underline">Received Cut</span>
              <Award className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="text-lg sm:text-xl font-serif font-bold text-emerald-950 truncate" title={formatMultiCurrencyTotals(metrics.receivedByCurrency, 'No payouts yet')}>
              {formatMultiCurrencyTotals(metrics.receivedByCurrency, '—')}
            </div>
            <div className="text-[11px] text-emerald-800 flex items-center justify-between font-medium">
              <span>{metrics.dealsClosed} Sold Projects</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition text-emerald-700" />
            </div>
          </Link>
        </div>

        {/* Recent Properties Section */}
        <div className="bg-white rounded-xl border border-[#0B1320]/10 overflow-hidden shadow-sm space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-serif font-semibold text-[#0B1320]">
                Recent Property Submissions
              </h2>
              <p className="text-xs text-[#0B1320]/50 mt-0.5">
                Your latest luxury listings submitted to Apex Pacific Holdings.
              </p>
            </div>
            <Link
              href="/agent/properties"
              className="text-xs font-medium text-[#0B1320] hover:underline flex items-center gap-1"
            >
              View All Listings
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentProperties.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#0B1320]/50 space-y-3">
              <Building className="w-8 h-8 text-[#0B1320]/20 mx-auto" />
              <p>You have not submitted any property listings yet.</p>
              {isVerified && (
                <Link
                  href="/agent/properties/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Submit Your First Listing
                </Link>
              )}
            </div>
          ) : (
            /* Responsive Card Stack - Zero Horizontal Scroll */
            <div className="space-y-3">
              {recentProperties.map((p) => {
                const commPct = p.agentCommissionPct
                const estimatedCut =
                  p.ownerExpectedPrice && commPct !== null && commPct !== undefined
                    ? Math.round((p.ownerExpectedPrice * commPct) / 100)
                    : null

                return (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl border border-[#0B1320]/10 bg-[#FBF9F6] space-y-3 hover:border-[#0B1320]/25 transition"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#0B1320]/5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif font-bold text-sm text-[#0B1320]">{p.name}</h3>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white text-slate-700 border border-[#0B1320]/10 font-semibold">
                          {p.mandateType || 'EXCLUSIVE'}
                        </span>
                        {p.cityName && (
                          <span className="text-[11px] text-[#0B1320]/60 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#0B1320]/40" />
                            {p.cityName}
                          </span>
                        )}
                      </div>
                      <div>{getStatusBadge(p.submissionStatus)}</div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-2.5 bg-white rounded-lg border border-[#0B1320]/5">
                        <span className="text-[10px] font-mono text-[#0B1320]/50 uppercase tracking-wider block">
                          Owner Net Expectation
                        </span>
                        <span className="font-mono font-bold text-xs text-[#0B1320] block mt-0.5">
                          {p.ownerExpectedPrice
                            ? `${p.askingCurrency} ${p.ownerExpectedPrice.toLocaleString()}`
                            : '-'}
                        </span>
                      </div>

                      <div className="p-2.5 bg-white rounded-lg border border-[#0B1320]/5">
                        <span className="text-[10px] font-mono text-[#0B1320]/50 uppercase tracking-wider block">
                          Your Cut
                        </span>
                        <span className="font-mono font-bold text-xs text-emerald-800 block mt-0.5">
                          {commPct !== null && commPct !== undefined ? (
                            <>
                              {commPct}%
                              {estimatedCut !== null && (
                                <span className="text-[11px] font-normal text-emerald-700/80 ml-1">
                                  ({p.askingCurrency} {estimatedCut.toLocaleString()})
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] font-sans font-medium text-amber-700">
                              Pending Admin Review
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="p-2.5 bg-white rounded-lg border border-[#0B1320]/5 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-mono text-[#0B1320]/50 uppercase tracking-wider block">
                            Last Updated
                          </span>
                          <span className="font-mono text-xs text-[#0B1320]/70 block mt-0.5">
                            {new Date(p.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <Link
                          href="/agent/properties"
                          className="text-xs font-semibold text-[#0B1320] hover:underline flex items-center gap-1"
                        >
                          Manage
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>

                    {p.adminFeedbackNotes && (
                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 leading-relaxed">
                        <strong>Review Note:</strong> {p.adminFeedbackNotes}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </AgentLayoutShell>
  )
}

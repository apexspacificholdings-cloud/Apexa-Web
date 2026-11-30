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
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

interface AgentMetrics {
  totalProperties: number
  pendingReview: number
  changesRequested: number
  approvedPublished: number
  dealsClosed: number
  estimatedCommissionPipeline: number
  receivedCommissionTotal?: number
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
  recentProperties: RecentPropertyItem[]
}

export default function AgentDashboardClient({
  agent,
  metrics,
  recentProperties,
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
    <AgentLayoutShell agent={agent}>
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
            <div className="text-lg sm:text-xl font-serif font-bold text-sky-950 truncate">
              {metrics.estimatedCommissionPipeline.toLocaleString('en-US', {
                style: 'currency',
                currency: 'AED',
                maximumFractionDigits: 0,
              })}
            </div>
            <p className="text-[11px] text-sky-800/60 flex items-center justify-between">
              <span>Est. pipeline</span>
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
            <div className="text-lg sm:text-xl font-serif font-bold text-emerald-950 truncate">
              {(metrics.receivedCommissionTotal || 0).toLocaleString('en-US', {
                style: 'currency',
                currency: 'AED',
                maximumFractionDigits: 0,
              })}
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
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[#0B1320]">
                <thead className="bg-[#0B1320]/[0.02] border-b border-[#0B1320]/10 text-[11px] uppercase tracking-wider text-[#0B1320]/60 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Agreement</th>
                    <th className="py-3 px-4">Owner Value</th>
                    <th className="py-3 px-4">Agent Cut</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B1320]/5">
                  {recentProperties.map((p) => (
                    <tr key={p.id} className="hover:bg-[#0B1320]/[0.01] transition">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#0B1320]">{p.name}</div>
                        {p.adminFeedbackNotes && (
                          <div className="text-[11px] text-rose-700 bg-rose-50 p-1.5 rounded mt-1 border border-rose-200">
                            <strong>Note:</strong> {p.adminFeedbackNotes}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#0B1320]/70">{p.cityName || '-'}</td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-[#0B1320]/70">
                        {p.mandateType || 'EXCLUSIVE'}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-medium">
                        {p.ownerExpectedPrice
                          ? `${p.askingCurrency} ${p.ownerExpectedPrice.toLocaleString()}`
                          : '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#0B1320]">
                        {p.agentCommissionPct ? `${p.agentCommissionPct}%` : `${agent.defaultCommissionPct}%`}
                      </td>
                      <td className="py-3.5 px-4">{getStatusBadge(p.submissionStatus)}</td>
                      <td className="py-3.5 px-4 text-[#0B1320]/50">
                        {new Date(p.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AgentLayoutShell>
  )
}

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
} from 'lucide-react'
import { playLuxuryNotificationChime } from '@/lib/audioChime'

interface AdminAlertsData {
  pendingSubmissions: number
  newEnquiries: number
  totalAlerts: number
}

export default function AdminNotificationBell() {
  const router = useRouter()
  const [alerts, setAlerts] = useState<AdminAlertsData>({
    pendingSubmissions: 0,
    newEnquiries: 0,
    totalAlerts: 0,
  })
  const [isOpen, setIsOpen] = useState(false)
  const [soundTested, setSoundTested] = useState(false)
  const previousAlertsRef = useRef<number>(0)
  const isInitializedRef = useRef<boolean>(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Polling every 8s for real-time live-check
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
        // Trigger chime on any increase after initial load (including from 0 to 1)
        if (isInitializedRef.current && total > previousAlertsRef.current) {
          playLuxuryNotificationChime()
          router.refresh()
        }
        isInitializedRef.current = true
        previousAlertsRef.current = total
        setAlerts({
          pendingSubmissions: Number(data.pendingSubmissions || 0),
          newEnquiries: Number(data.newEnquiries || 0),
          totalAlerts: total,
        })
      } catch (err) {}
    }

    checkAlerts()
    const interval = setInterval(checkAlerts, 8000)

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

      {/* Popover Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-black/15 rounded-2xl shadow-2xl z-50 overflow-hidden text-[#0B1320] font-sans animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="p-4 border-b border-gray-100 bg-[#F8FAFC] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-sm text-[#0B1320] flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[#0E2A47]" />
                Admin Alerts Desk
              </h3>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                Real-time agent submissions and client inquiries
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestSound}
              className="px-2 py-1 rounded text-[11px] font-mono bg-white hover:bg-gray-100 text-[#0E2A47] border border-gray-200 transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
              title="Test notification audio chime"
            >
              <Volume2 className="w-3.5 h-3.5 text-sky-600" />
              <span>{soundTested ? 'Playing...' : 'Test Sound'}</span>
            </button>
          </div>

          {/* Alert Cards */}
          <div className="p-3 space-y-2 max-h-[380px] overflow-y-auto">
            {/* 1. Pending Agent Submissions */}
            <Link
              href="/admin/submissions"
              onClick={() => setIsOpen(false)}
              className="p-3 rounded-xl border border-gray-100 bg-white hover:bg-slate-50 transition-all flex items-start gap-3 group shadow-2xs block"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-700 shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0B1320] group-hover:text-amber-700 transition-colors">
                    Agent Property Submissions
                  </span>
                  {alerts.pendingSubmissions > 0 ? (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 border border-amber-500/30">
                      {alerts.pendingSubmissions} Pending
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-gray-400">All clear</span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                  {alerts.pendingSubmissions > 0
                    ? `${alerts.pendingSubmissions} new mandates require compliance audit and publishing approval.`
                    : 'No pending property submissions awaiting review.'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#0B1320] transition-colors shrink-0 mt-1" />
            </Link>

            {/* 2. New Client Inquiries */}
            <Link
              href="/admin/messages"
              onClick={() => setIsOpen(false)}
              className="p-3 rounded-xl border border-gray-100 bg-white hover:bg-slate-50 transition-all flex items-start gap-3 group shadow-2xs block"
            >
              <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-700 shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0B1320] group-hover:text-sky-700 transition-colors">
                    Client & Investor Inquiries
                  </span>
                  {alerts.newEnquiries > 0 ? (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-800 border border-sky-500/30">
                      {alerts.newEnquiries} New
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-gray-400">All read</span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                  {alerts.newEnquiries > 0
                    ? `${alerts.newEnquiries} new client inquiries and acquisition requests await review.`
                    : 'All inquiries have been reviewed.'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#0B1320] transition-colors shrink-0 mt-1" />
            </Link>

            {/* 3. Status summary */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-gray-600 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Real-time audio chime active for new events.</span>
            </div>
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-gray-100 bg-[#F8FAFC] flex items-center justify-between">
            <Link
              href="/admin/submissions"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-[#0E2A47] hover:underline flex items-center gap-1"
            >
              View All Submissions
              <ExternalLink className="w-3 h-3" />
            </Link>
            <Link
              href="/admin/messages"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-gray-600 hover:text-black hover:underline"
            >
              Enquiries Desk
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Award,
  ShieldAlert,
  ArrowRight,
  Check,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

export interface NotificationItem {
  id: string
  title: string
  message: string
  type: string
  linkUrl: string | null
  isRead: boolean
  createdAt: string
}

interface AgentNotificationsClientProps {
  agent: {
    id: string
    agentCode: string
    name: string
    email?: string
    phone?: string
    avatarUrl?: string | null
    agencyName?: string | null
    verificationStatus: string
  }
  initialNotifications: NotificationItem[]
  initialUnreadCount: number
}

export default function AgentNotificationsClient({
  agent,
  initialNotifications,
  initialUnreadCount,
}: AgentNotificationsClientProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications)
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [markingAll, setMarkingAll] = useState(false)

  // Sync with global notification updates (from bells or other components)
  useEffect(() => {
    const handleSync = (e: any) => {
      if (e?.detail?.unreadCount !== undefined) {
        setUnreadCount(Number(e.detail.unreadCount))
        if (e.detail.unreadCount === 0) {
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
        }
      }
    }
    window.addEventListener('apex-notifications-updated', handleSync)
    return () => {
      window.removeEventListener('apex-notifications-updated', handleSync)
    }
  }, [])

  async function handleMarkAsRead(id: string) {
    try {
      await fetch('/api/agent/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const newCount = Math.max(0, unreadCount - 1)
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      )
      setUnreadCount(newCount)
      window.dispatchEvent(
        new CustomEvent('apex-notifications-updated', {
          detail: { unreadCount: newCount },
        })
      )
    } catch (e) {
      console.error('Failed to mark notification as read', e)
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true)
    try {
      await fetch('/api/agent/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnreadCount(0)
      window.dispatchEvent(
        new CustomEvent('apex-notifications-updated', {
          detail: { unreadCount: 0 },
        })
      )
    } catch (e) {
      console.error('Failed to mark all as read', e)
    } finally {
      setMarkingAll(false)
    }
  }

  function getTypeIcon(type: string) {
    switch (type) {
      case 'FEEDBACK':
        return <AlertCircle className="w-4 h-4 text-rose-600" />
      case 'STATUS_CHANGE':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />
      case 'DEAL_CLOSED':
        return <Award className="w-4 h-4 text-emerald-600" />
      case 'COMPLIANCE':
        return <ShieldAlert className="w-4 h-4 text-amber-600" />
      default:
        return <Bell className="w-4 h-4 text-[#0B1320]/60" />
    }
  }

  const filteredList =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications

  return (
    <AgentLayoutShell agent={agent} unreadNotificationsCount={unreadCount}>
      <div className="w-full space-y-6 font-sans">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#0B1320]/10">
          <div>
            <div className="flex items-center gap-2">
              <Bell className="w-6 h-6 text-[#0B1320]/80" />
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320]">
                Notifications & Broadcasts
              </h1>
            </div>
            <p className="text-xs text-[#0B1320]/60 mt-1">
              Real-time administrative feedback, compliance audits, and mandate status updates.
            </p>
          </div>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              disabled={markingAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition shadow-sm disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Mark All as Read ({unreadCount})</span>
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filter === 'all'
                ? 'bg-[#0B1320] text-white shadow-sm'
                : 'bg-white border border-[#0B1320]/10 text-[#0B1320]/70 hover:bg-[#0B1320]/5'
            }`}
          >
            All Notifications ({notifications.length})
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filter === 'unread'
                ? 'bg-[#0B1320] text-white shadow-sm'
                : 'bg-white border border-[#0B1320]/10 text-[#0B1320]/70 hover:bg-[#0B1320]/5'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {/* Notifications List */}
        <div className="bg-white rounded-xl border border-[#0B1320]/10 shadow-sm divide-y divide-[#0B1320]/5 overflow-hidden">
          {filteredList.length === 0 ? (
            <div className="py-16 text-center space-y-3 px-4">
              <Bell className="w-8 h-8 text-[#0B1320]/20 mx-auto" />
              <p className="text-xs text-[#0B1320]/50 max-w-sm mx-auto">
                {filter === 'unread'
                  ? 'No unread notifications at this time.'
                  : 'You have no notifications yet. Administrative updates regarding your submissions will appear here.'}
              </p>
            </div>
          ) : (
            filteredList.map((item) => (
              <div
                key={item.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition ${
                  item.isRead ? 'bg-white' : 'bg-[#0B1320]/[0.02]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="p-2 rounded-lg bg-[#0B1320]/5 shrink-0 mt-0.5">
                    {getTypeIcon(item.type)}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3
                        className={`text-xs ${
                          item.isRead ? 'font-medium text-[#0B1320]' : 'font-bold text-[#0B1320]'
                        }`}
                      >
                        {item.title}
                      </h3>
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-sky-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-[#0B1320]/70 leading-relaxed whitespace-pre-wrap">
                      {item.message}
                    </p>
                    <div className="flex items-center gap-4 pt-1">
                      <span className="text-[10px] text-[#0B1320]/40 font-mono">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                      {item.linkUrl && (
                        <Link
                          href={item.linkUrl}
                          className="text-[11px] font-medium text-[#0B1320] hover:underline flex items-center gap-1"
                        >
                          <span>Review Listing</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {!item.isRead && (
                  <button
                    onClick={() => handleMarkAsRead(item.id)}
                    className="text-[11px] text-[#0B1320]/50 hover:text-[#0B1320] transition whitespace-nowrap pt-1"
                    title="Mark as read"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AgentLayoutShell>
  )
}

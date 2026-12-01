'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Bell,
  Check,
  CheckCheck,
  FileText,
  Award,
  AlertCircle,
  ExternalLink,
  Clock,
  X,
  Volume2,
} from 'lucide-react'
import { playLuxuryNotificationChime } from '@/lib/audioChime'

interface NotificationItem {
  id: string
  title: string
  message: string
  type: string
  linkUrl: string | null
  isRead: boolean
  createdAt: string
}

interface AgentNotificationBellProps {
  initialUnreadCount?: number
  align?: 'left' | 'right'
}

export default function AgentNotificationBell({
  initialUnreadCount = 0,
  align = 'right',
}: AgentNotificationBellProps) {
  const router = useRouter()
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [soundTested, setSoundTested] = useState(false)
  const previousCountRef = useRef<number>(initialUnreadCount)
  const latestIdRef = useRef<string | null>(null)
  const isInitializedRef = useRef<boolean>(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Listen for real-time notification sync events across all bell instances and tabs
  useEffect(() => {
    const handleSync = (e: any) => {
      if (e?.detail?.unreadCount !== undefined) {
        const newCount = Number(e.detail.unreadCount)
        setUnreadCount(newCount)
        previousCountRef.current = newCount
        if (newCount === 0) {
          setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })))
        }
      }
    }

    window.addEventListener('apex-notifications-updated', handleSync)
    return () => {
      window.removeEventListener('apex-notifications-updated', handleSync)
    }
  }, [])

  // Polling every 8 seconds for real-time notifications
  useEffect(() => {
    let isMounted = true

    async function fetchNotifications() {
      try {
        const res = await fetch('/api/agent/notifications', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (!isMounted) return

        const currentUnread = Number(data.unreadCount ?? 0)
        const items: NotificationItem[] = data.notifications || []
        const newestId = items[0]?.id || null

        // Detect if a brand new unread notification arrived
        const hasNewNotification =
          isInitializedRef.current &&
          ((newestId && newestId !== latestIdRef.current && !items[0]?.isRead) ||
            currentUnread > previousCountRef.current)

        if (hasNewNotification) {
          playLuxuryNotificationChime()
          router.refresh()
        }

        isInitializedRef.current = true
        latestIdRef.current = newestId
        previousCountRef.current = currentUnread
        setUnreadCount(currentUnread)
        setNotifications(items.slice(0, 8))
      } catch (err) {
        // Silent poll error handling
      }
    }

    // Initial fetch
    fetchNotifications()
    const interval = setInterval(fetchNotifications, 4000)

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

  async function handleNotificationClick(n: NotificationItem) {
    if (!n.isRead) {
      try {
        await fetch('/api/agent/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: n.id }),
        })
        const newCount = Math.max(0, unreadCount - 1)
        setNotifications((prev) =>
          prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
        )
        setUnreadCount(newCount)
        previousCountRef.current = newCount
        window.dispatchEvent(
          new CustomEvent('apex-notifications-updated', {
            detail: { unreadCount: newCount },
          })
        )
      } catch (e) {}
    }
    setIsOpen(false)
    if (n.linkUrl) {
      router.push(n.linkUrl)
    }
  }

  async function handleMarkAllAsRead() {
    try {
      setLoading(true)
      await fetch('/api/agent/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })))
      setUnreadCount(0)
      previousCountRef.current = 0
      window.dispatchEvent(
        new CustomEvent('apex-notifications-updated', {
          detail: { unreadCount: 0 },
        })
      )
    } catch (e) {
    } finally {
      setLoading(false)
    }
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'CHANGES_REQUESTED':
        return <FileText className="w-3.5 h-3.5 text-amber-600" />
      case 'DEAL_CLOSED':
        return <Award className="w-3.5 h-3.5 text-emerald-600" />
      case 'SUCCESS':
        return <Check className="w-3.5 h-3.5 text-emerald-600" />
      default:
        return <Bell className="w-3.5 h-3.5 text-sky-600" />
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-xl bg-white hover:bg-slate-100 text-[#0B1320] border border-[#0B1320]/15 relative transition shadow-xs cursor-pointer"
        title="Agent Notifications"
        aria-label="Agent Notifications"
      >
        <Bell className="w-4 h-4 text-[#0B1320]/80" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center ring-2 ring-white animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div
          className={`absolute mt-2 w-80 sm:w-96 max-w-[calc(100vw-32px)] bg-white border border-[#0B1320]/15 rounded-2xl shadow-xl z-50 overflow-hidden text-[#0B1320] font-sans ${
            align === 'left' ? 'left-0 sm:left-0' : 'right-0'
          }`}
          style={{
            transformOrigin: align === 'left' ? 'top left' : 'top right',
          }}
        >
          {/* Header */}
          <div className="p-3.5 px-4 bg-[#FBF9F6] border-b border-[#0B1320]/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-serif font-bold text-xs uppercase tracking-wider text-[#0B1320]">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-semibold">
                  {unreadCount} New
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  playLuxuryNotificationChime()
                  setSoundTested(true)
                  setTimeout(() => setSoundTested(false), 2000)
                }}
                className="px-2 py-0.5 rounded text-[10px] font-mono bg-white hover:bg-gray-100 text-[#0B1320] border border-gray-200 transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                title="Test notification chime sound"
              >
                <Volume2 className="w-3 h-3 text-sky-600" />
                <span>{soundTested ? 'Playing...' : 'Test Sound'}</span>
              </button>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  disabled={loading}
                  className="text-[11px] font-medium text-[#0B1320]/60 hover:text-[#0B1320] flex items-center gap-1 transition"
                >
                  <CheckCheck className="w-3 h-3" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-[#0B1320]/5">
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={`p-3.5 px-4 hover:bg-slate-50 transition cursor-pointer flex items-start gap-3 ${
                    !n.isRead ? 'bg-amber-50/40 font-medium' : 'bg-white'
                  }`}
                >
                  <div className="w-7 h-7 rounded-lg bg-white border border-[#0B1320]/10 flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                    {getNotificationIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#0B1320] truncate font-semibold">
                        {n.title}
                      </span>
                      <span className="text-[10px] font-mono text-[#0B1320]/50 shrink-0">
                        {new Date(n.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#0B1320]/70 line-clamp-2 mt-0.5 leading-relaxed font-normal">
                      {n.message}
                    </p>
                    {n.linkUrl && (
                      <div className="mt-1 flex items-center gap-1 text-[10px] font-mono text-sky-800 font-semibold">
                        <span>Action Required</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </div>
                    )}
                  </div>
                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-amber-600 shrink-0 mt-1.5" />
                  )}
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-[#0B1320]/50 font-mono">
                No notifications received yet.
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 bg-[#FBF9F6] border-t border-[#0B1320]/10 text-center">
            <Link
              href="/agent/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs text-[#0B1320]/70 hover:text-[#0B1320] font-medium transition"
            >
              View Full Notifications History &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

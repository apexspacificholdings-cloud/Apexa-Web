'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import Image from 'next/image'
import {
  LayoutDashboard,
  User,
  Building,
  PlusCircle,
  Coins,
  Bell,
  FileText,
  MessageSquare,
  LogOut,
  ShieldCheck,
  ShieldAlert,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  Target,
  Globe,
} from 'lucide-react'
import AgentNotificationBell from './AgentNotificationBell'
import AgentFloatingBot from './AgentFloatingBot'

interface AgentLayoutShellProps {
  agent: {
    id: string
    agentCode: string
    name: string
    email?: string
    verificationStatus: string
    photoUrl?: string | null
    avatarUrl?: string | null
    agencyName?: string | null
    locationCity?: string | null
  }
  unreadNotificationsCount?: number
  children: React.ReactNode
}

export default function AgentLayoutShell({
  agent,
  unreadNotificationsCount = 0,
  children,
}: AgentLayoutShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const isVerified = agent.verificationStatus === 'VERIFIED'
  const agentPhoto = agent.photoUrl || agent.avatarUrl

  async function handleLogout() {
    try {
      await fetch('/api/agent/auth/logout', { method: 'POST' })
    } catch (e) {
      console.error('Logout error', e)
    } finally {
      router.push('/agent/login')
      router.refresh()
    }
  }

  const navLinks = [
    {
      label: 'Dashboard',
      href: '/agent/dashboard',
      icon: LayoutDashboard,
      description: 'Account overview & KPIs',
    },
    {
      label: 'My Profile',
      href: '/agent/profile',
      icon: User,
      description: 'Credentials, photo & password',
    },
    {
      label: 'My Listings',
      href: '/agent/properties',
      icon: Building,
      description: 'Submitted luxury mandates',
    },
    {
      label: 'All Projects',
      href: '/agent/projects',
      icon: Globe,
      description: 'Explore all countries & projects',
    },
    {
      label: 'Assigned Leads',
      href: '/agent/leads',
      icon: Target,
      description: 'Buyer leads assigned to you',
    },
    {
      label: 'Submit Property',
      href: '/agent/properties/new',
      icon: PlusCircle,
      description: 'New mandate submission',
      highlight: true,
      disabled: !isVerified,
    },
    {
      label: 'My Commissions',
      href: '/agent/commissions',
      icon: Coins,
      description: 'Earnings & payment ledger',
    },
    {
      label: 'Notifications',
      href: '/agent/notifications',
      icon: Bell,
      description: 'Feedback & deal updates',
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : null,
    },
    {
      label: 'Documents',
      href: '/agent/documents',
      icon: FileText,
      description: 'KYC & mandate agreements',
    },
    {
      label: 'Support & Messages',
      href: '/agent/messages',
      icon: MessageSquare,
      description: 'Direct advisory communications',
    },
  ]

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1320] flex flex-col md:flex-row font-sans selection:bg-[#0B1320]/10">
      {/* ======================================================== */}
      {/* DESKTOP SIDEBAR - CLEAN LUXURY LIGHT THEME               */}
      {/* ======================================================== */}
      <aside className="hidden md:flex flex-col w-72 bg-white text-[#0B1320] border-r border-[#0B1320]/10 fixed inset-y-0 left-0 z-40 select-none shadow-sm">
        {/* Brand Header with Company Logo & Top-Left Notification Bell */}
        <div className="p-5 border-b border-[#0B1320]/10 bg-white">
          <div className="flex items-center justify-between gap-2">
            <Link href="/agent/dashboard" className="flex items-center gap-3 group min-w-0">
              <div className="w-10 h-10 rounded-xl border border-[#0B1320]/15 flex items-center justify-center bg-white shadow-sm p-1.5 overflow-hidden shrink-0 group-hover:border-[#0B1320]/30 transition">
                <Image
                  src="/apex-logo-icon.png"
                  alt="Apex Pacific Holdings"
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                  priority
                />
              </div>
              <div className="min-w-0">
                <span className="font-serif font-bold text-sm tracking-wider uppercase block text-[#0B1320] leading-tight truncate">
                  Apex Pacific
                </span>
                <span className="text-[10px] tracking-widest uppercase font-mono text-[#0B1320]/60 block font-semibold mt-0.5 truncate">
                  Agent CRM Portal
                </span>
              </div>
            </Link>
            <div className="shrink-0" title="Top Left Notifications Bell">
              <AgentNotificationBell initialUnreadCount={unreadNotificationsCount} align="left" />
            </div>
          </div>
        </div>

        {/* Agent Info Card */}
        <div className="px-5 py-4 border-b border-[#0B1320]/10 bg-[#FBF9F6]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 border border-[#0B1320]/15 overflow-hidden flex items-center justify-center text-xs font-mono text-[#0B1320] shrink-0 relative shadow-sm">
              {agentPhoto ? (
                <Image
                  src={agentPhoto}
                  alt={agent.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <User className="w-5 h-5 text-[#0B1320]/60" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[#0B1320] truncate flex items-center gap-1.5">
                <span className="truncate">{agent.name}</span>
                {isVerified && (
                  <span title="Verified Broker">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </span>
                )}
              </div>
              <div className="text-[10px] font-mono text-[#0B1320]/60 truncate mt-0.5 flex items-center gap-1.5">
                <span className="font-bold text-[#0B1320]">{agent.agentCode}</span>
                {agent.agencyName && (
                  <span className="truncate text-[#0B1320]/50">· {agent.agencyName}</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-2 text-[10px] font-mono uppercase tracking-widest text-[#0B1320]/40 font-bold">
            Portal Menu
          </div>

          {navLinks.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== '/agent/dashboard' && pathname?.startsWith(item.href))
            const Icon = item.icon

            if (item.disabled) {
              return (
                <div
                  key={item.href}
                  className="px-3 py-2.5 rounded-xl text-[#0B1320]/30 text-xs flex items-center justify-between cursor-not-allowed opacity-50"
                  title="Complete KYC verification to unlock property submissions"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 opacity-40" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[9px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-500 border border-slate-200">
                    Locked
                  </span>
                </div>
              )
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group px-3 py-2.5 rounded-xl text-xs flex items-center justify-between transition ${
                  isActive
                    ? 'bg-[#0B1320] text-white font-semibold shadow-sm'
                    : 'text-[#0B1320]/70 hover:text-[#0B1320] hover:bg-slate-100/80 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-105 ${
                      isActive ? 'text-white' : 'text-[#0B1320]/60 group-hover:text-[#0B1320]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                        isActive ? 'bg-white text-[#0B1320]' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.highlight && !isActive && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-[#0B1320] font-semibold border border-slate-300">
                      NEW
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </nav>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#0B1320]/10 space-y-3 bg-[#FBF9F6]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[11px] text-[#0B1320]/60 font-medium">Compliance:</span>
            {isVerified ? (
              <span className="text-[10px] font-mono text-emerald-800 bg-emerald-100/80 border border-emerald-300 px-2 py-0.5 rounded font-semibold flex items-center gap-1 shadow-xs">
                <ShieldCheck className="w-3 h-3 text-emerald-600" /> VERIFIED
              </span>
            ) : (
              <Link
                href="/agent/profile"
                className="text-[10px] font-mono text-amber-800 bg-amber-100/80 border border-amber-300 px-2 py-0.5 rounded font-semibold hover:underline flex items-center gap-1 shadow-xs"
              >
                <ShieldAlert className="w-3 h-3 text-amber-600" /> VERIFY KYC
              </Link>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg border border-[#0B1320]/15 bg-white hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 transition text-xs text-[#0B1320]/80 flex items-center justify-center gap-2 font-medium shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out Session</span>
          </button>
        </div>
      </aside>

      {/* ======================================================== */}
      {/* MOBILE TOP BAR (Header on mobile screens - LIGHT THEME)  */}
      {/* ======================================================== */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white text-[#0B1320] border-b border-[#0B1320]/10 px-4 h-16 flex items-center justify-between shadow-xs">
        <Link href="/agent/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg border border-[#0B1320]/15 flex items-center justify-center bg-white p-1 shrink-0 shadow-xs">
            <Image
              src="/apex-logo-icon.png"
              alt="Apex Pacific Holdings"
              width={24}
              height={24}
              className="w-full h-full object-contain"
              priority
            />
          </div>
          <div>
            <span className="font-serif font-bold text-xs tracking-wider uppercase block text-[#0B1320]">
              Apex Pacific
            </span>
            <span className="text-[9px] font-mono tracking-widest text-[#0B1320]/60 uppercase block font-semibold">
              Agent Portal
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          <AgentNotificationBell initialUnreadCount={unreadNotificationsCount} />
          <Link
            href="/agent/profile"
            className="w-8 h-8 rounded-full bg-slate-100 border border-[#0B1320]/15 overflow-hidden flex items-center justify-center text-xs font-mono text-[#0B1320] relative shadow-xs"
            title="My Profile"
          >
            {agentPhoto ? (
              <Image src={agentPhoto} alt={agent.name} fill className="object-cover" />
            ) : (
              <User className="w-4 h-4 text-[#0B1320]/70" />
            )}
          </Link>
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN CONTENT WRAPPER - BALANCED & RESPONSIVE             */}
      {/* ======================================================== */}
      <div className="flex-1 md:pl-72 flex flex-col min-w-0 bg-[#FBF9F6]">
        {/* Desktop Top Status & Notification Bar */}
        <header className="hidden md:flex h-16 bg-white border-b border-[#0B1320]/10 px-8 items-center justify-between sticky top-0 z-30 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-mono text-[#0B1320]/50">
            <span>Agent Portal</span>
            <span>/</span>
            <span className="text-[#0B1320] font-semibold">
              {pathname === '/agent/dashboard'
                ? 'Executive Dashboard'
                : pathname === '/agent/properties'
                ? 'Mandate Listings'
                : pathname === '/agent/properties/new'
                ? 'Submit Property'
                : pathname?.includes('/edit')
                ? 'Upload Documents'
                : pathname === '/agent/commissions'
                ? 'Commissions Ledger'
                : pathname === '/agent/documents'
                ? 'Compliance Hub'
                : pathname === '/agent/messages'
                ? 'Advisory Support'
                : 'Account Profile'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <AgentNotificationBell initialUnreadCount={unreadNotificationsCount} />

            <div className="h-5 w-px bg-[#0B1320]/10" />

            <Link
              href="/agent/profile"
              className="flex items-center gap-2.5 p-1.5 pl-2.5 rounded-xl border border-[#0B1320]/10 hover:border-[#0B1320]/25 transition bg-[#FBF9F6]"
            >
              <div className="text-right">
                <div className="text-xs font-bold text-[#0B1320] leading-none">{agent.name}</div>
                <div className="text-[10px] font-mono text-[#0B1320]/50 mt-0.5">{agent.agentCode}</div>
              </div>
              <div className="w-8 h-8 rounded-full bg-slate-200 border border-[#0B1320]/15 overflow-hidden relative shrink-0">
                {agentPhoto ? (
                  <Image src={agentPhoto} alt={agent.name} fill className="object-cover" />
                ) : (
                  <User className="w-4 h-4 text-[#0B1320]/60 m-auto mt-2" />
                )}
              </div>
            </Link>
          </div>
        </header>

        {/* Spacer for mobile top header */}
        <div className="h-16 md:hidden" />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-32 md:pb-16">
          {children}
        </main>
      </div>

      {/* ======================================================== */}
      {/* MOBILE BOTTOM NAVIGATION BAR - HIGH CONTRAST & LIGHT     */}
      {/* ======================================================== */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#0B1320]/10 px-2 pt-2 pb-3 flex items-center justify-around shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        {/* 1. Dashboard */}
        <Link
          href="/agent/dashboard"
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            pathname === '/agent/dashboard'
              ? 'text-[#0B1320] font-bold'
              : 'text-[#0B1320]/50 hover:text-[#0B1320]'
          }`}
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Home</span>
          {pathname === '/agent/dashboard' && (
            <span className="w-1 h-1 rounded-full bg-[#0B1320] mt-0.5" />
          )}
        </Link>

        {/* 2. Assigned Leads */}
        <Link
          href="/agent/leads"
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            pathname.startsWith('/agent/leads')
              ? 'text-[#0B1320] font-bold'
              : 'text-[#0B1320]/50 hover:text-[#0B1320]'
          }`}
        >
          <Target className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Leads</span>
          {pathname.startsWith('/agent/leads') && (
            <span className="w-1 h-1 rounded-full bg-[#0B1320] mt-0.5" />
          )}
        </Link>

        {/* 3. Submit Property (Centered Raised Button) */}
        {isVerified ? (
          <Link
            href="/agent/properties/new"
            className="flex flex-col items-center justify-center -mt-5 group"
          >
            <div className="w-12 h-12 rounded-full bg-[#0B1320] text-white flex items-center justify-center shadow-lg shadow-black/25 ring-4 ring-white group-active:scale-95 transition">
              <PlusCircle className="w-6 h-6 stroke-[2.2]" />
            </div>
            <span className="text-[10px] text-[#0B1320] font-bold mt-1">Submit</span>
          </Link>
        ) : (
          <Link
            href="/agent/profile"
            className="flex flex-col items-center justify-center -mt-5 group"
          >
            <div className="w-12 h-12 rounded-full bg-amber-700 text-white flex items-center justify-center shadow-lg ring-4 ring-white">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <span className="text-[10px] text-amber-800 font-bold mt-1">Verify</span>
          </Link>
        )}

        {/* 4. Commissions */}
        <Link
          href="/agent/commissions"
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            pathname === '/agent/commissions'
              ? 'text-[#0B1320] font-bold'
              : 'text-[#0B1320]/50 hover:text-[#0B1320]'
          }`}
        >
          <Coins className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Earnings</span>
          {pathname === '/agent/commissions' && (
            <span className="w-1 h-1 rounded-full bg-[#0B1320] mt-0.5" />
          )}
        </Link>

        {/* 5. More Menu Drawer Toggle */}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            mobileDrawerOpen ? 'text-[#0B1320] font-bold' : 'text-[#0B1320]/50 hover:text-[#0B1320]'
          }`}
        >
          <Menu className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">More</span>
        </button>
      </nav>

      {/* ======================================================== */}
      {/* MOBILE SLIDE-UP "MORE" DRAWER MODAL                      */}
      {/* ======================================================== */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setMobileDrawerOpen(false)}
          />

          <div className="relative bg-white rounded-t-3xl border-t border-[#0B1320]/15 p-6 shadow-2xl max-h-[85vh] overflow-y-auto space-y-5 animate-in slide-in-from-bottom">
            {/* Header & Close */}
            <div className="flex items-center justify-between pb-3 border-b border-[#0B1320]/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 border border-[#0B1320]/15 overflow-hidden flex items-center justify-center text-xs font-mono font-bold text-[#0B1320] relative">
                  {agentPhoto ? (
                    <Image src={agentPhoto} alt={agent.name} fill className="object-cover" />
                  ) : (
                    <User className="w-5 h-5 text-[#0B1320]/60" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1320]">{agent.name}</h3>
                  <p className="text-[11px] font-mono text-[#0B1320]/60">{agent.agentCode}</p>
                </div>
              </div>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-full text-[#0B1320]/40 hover:text-[#0B1320] hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Menu Items */}
            <div className="space-y-1">
              {[
                { label: 'My Listings', href: '/agent/properties', icon: Building },
                { label: 'My Profile', href: '/agent/profile', icon: User },
                { label: 'Documents & KYC', href: '/agent/documents', icon: FileText },
                { label: 'Advisory Support Desk', href: '/agent/messages', icon: MessageSquare },
                {
                  label: 'Notifications',
                  href: '/agent/notifications',
                  icon: Bell,
                  badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : null,
                },
              ].map((m) => {
                const Icon = m.icon
                const isActive = pathname === m.href
                return (
                  <Link
                    key={m.href}
                    href={m.href}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`flex items-center justify-between p-3.5 rounded-xl text-xs transition ${
                      isActive
                        ? 'bg-[#0B1320] text-white font-bold'
                        : 'text-[#0B1320] hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{m.label}</span>
                    </div>
                    {m.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                        {m.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>

            {/* Logout Button */}
            <div className="pt-2">
              <button
                onClick={handleLogout}
                className="w-full py-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out Broker Session</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating RAG Assistant Bot */}
      <AgentFloatingBot />
    </div>
  )
}

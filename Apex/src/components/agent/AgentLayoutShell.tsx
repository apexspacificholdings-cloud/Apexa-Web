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
  Layers,
} from 'lucide-react'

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

  async function handleLogout() {
    await fetch('/api/agent/auth/logout', { method: 'POST' })
    router.push('/agent/login')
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
      description: 'Personal info & password',
    },
    {
      label: 'My Listings',
      href: '/agent/properties',
      icon: Building,
      description: 'Submitted & active mandates',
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
      description: 'Earnings & payment history',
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
      description: 'Direct advisory desk communication',
    },
  ]

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1320] flex font-sans">
      {/* ======================================================== */}
      {/* DESKTOP SIDEBAR (Visible on md and larger screens)        */}
      {/* ======================================================== */}
      <aside className="hidden md:flex flex-col w-72 bg-[#070E1C] text-white border-r border-white/10 fixed inset-y-0 left-0 z-40 select-none shadow-xl">
        {/* Brand Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <Link href="/agent/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#997B24] p-0.5 flex items-center justify-center shadow-lg">
              <span className="font-serif font-black text-slate-950 text-base tracking-widest">
                AP
              </span>
            </div>
            <div>
              <span className="font-serif font-semibold text-sm tracking-wider uppercase block text-[#F8FAFC]">
                Apex Pacific
              </span>
              <span className="text-[10px] tracking-widest uppercase font-mono text-[#D4AF37] block font-medium">
                Agent CRM Portal
              </span>
            </div>
          </Link>
        </div>

        {/* Agent Info Chip */}
        <div className="px-5 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-slate-800 border border-white/15 overflow-hidden flex items-center justify-center text-xs font-mono text-[#D4AF37] shrink-0 relative">
              {agent.photoUrl ? (
                <Image
                  src={agent.photoUrl}
                  alt={agent.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <User className="w-5 h-5 text-white/60" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                <span className="truncate">{agent.name}</span>
                {isVerified && (
                  <span title="Verified Broker">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  </span>
                )}
              </div>
              <div className="text-[10px] font-mono text-white/60 truncate mt-0.5 flex items-center gap-2">
                <span className="text-[#D4AF37] font-semibold">{agent.agentCode}</span>
                {agent.agencyName && <span className="truncate text-white/40">· {agent.agencyName}</span>}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin scrollbar-thumb-white/10">
          <div className="px-3 pb-2 text-[10px] font-mono uppercase tracking-widest text-white/40 font-semibold">
            Agent Management
          </div>

          {navLinks.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/agent/dashboard' && pathname?.startsWith(item.href))
            const Icon = item.icon

            if (item.disabled) {
              return (
                <div
                  key={item.href}
                  className="px-3 py-2.5 rounded-xl text-white/30 text-xs flex items-center justify-between cursor-not-allowed opacity-60"
                  title="Complete KYC verification to unlock property submissions"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 opacity-40" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[9px] font-mono bg-white/5 px-2 py-0.5 rounded text-white/40">
                    Locked
                  </span>
                </div>
              )
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group px-3 py-2.5 rounded-xl text-xs flex items-center justify-between transition-all ${
                  isActive
                    ? 'bg-[#D4AF37] text-slate-950 font-bold shadow-md shadow-[#D4AF37]/15'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                      isActive ? 'text-slate-950' : item.highlight ? 'text-[#D4AF37]' : 'text-white/60'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                        isActive ? 'bg-slate-950 text-white' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.highlight && !isActive && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] font-semibold border border-[#D4AF37]/30">
                      NEW
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </nav>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/10 space-y-3 bg-black/20">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[11px] text-white/50">Compliance:</span>
            {isVerified ? (
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> VERIFIED
              </span>
            ) : (
              <Link
                href="/agent/verify-profile"
                className="text-[10px] font-mono text-amber-400 bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded font-semibold hover:underline flex items-center gap-1"
              >
                <ShieldAlert className="w-3 h-3" /> VERIFY KYC
              </Link>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-rose-500/10 hover:border-rose-500/30 hover:text-rose-400 transition text-xs text-white/70 flex items-center justify-center gap-2 font-medium"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out Session</span>
          </button>
        </div>
      </aside>

      {/* ======================================================== */}
      {/* MOBILE TOP BAR (Header on mobile screens)                 */}
      {/* ======================================================== */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 bg-[#070E1C] text-white border-b border-white/10 px-4 h-14 flex items-center justify-between">
        <Link href="/agent/dashboard" className="flex items-center gap-2">
          <span className="font-serif font-semibold text-sm tracking-wider uppercase text-white">
            Apex Pacific
          </span>
          <span className="text-[9px] font-mono px-1.5 py-0.5 bg-[#D4AF37]/20 text-[#D4AF37] rounded border border-[#D4AF37]/30">
            AGENT
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/agent/notifications"
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 relative"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-1.5 right-1.5 ring-2 ring-[#070E1C]" />
            )}
          </Link>
          <Link
            href="/agent/profile"
            className="w-8 h-8 rounded-full bg-slate-800 border border-white/20 overflow-hidden flex items-center justify-center text-xs font-mono text-[#D4AF37] relative"
            title="My Profile"
          >
            {agent.photoUrl ? (
              <Image src={agent.photoUrl} alt={agent.name} fill className="object-cover" />
            ) : (
              <User className="w-4 h-4 text-white/70" />
            )}
          </Link>
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN CONTENT WRAPPER                                     */}
      {/* ======================================================== */}
      <div className="flex-1 md:pl-72 flex flex-col min-w-0">
        {/* Spacer for mobile top header */}
        <div className="h-14 md:hidden" />

        <main className="flex-1 pb-24 md:pb-12">
          {children}
        </main>
      </div>

      {/* ======================================================== */}
      {/* MOBILE BOTTOM NAVIGATION BAR                             */}
      {/* Fixed bottom bar matching user's reference mockup        */}
      {/* ======================================================== */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#070E1C]/98 backdrop-blur-lg border-t border-white/10 px-2 py-1.5 flex items-center justify-around shadow-2xl">
        {/* 1. Dashboard */}
        <Link
          href="/agent/dashboard"
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            pathname === '/agent/dashboard'
              ? 'text-[#D4AF37] font-bold'
              : 'text-white/60 hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Home</span>
        </Link>

        {/* 2. Listings */}
        <Link
          href="/agent/properties"
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            pathname === '/agent/properties'
              ? 'text-[#D4AF37] font-bold'
              : 'text-white/60 hover:text-white'
          }`}
        >
          <Building className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Listings</span>
        </Link>

        {/* 3. Submit Property (Highlighted) */}
        {isVerified ? (
          <Link
            href="/agent/properties/new"
            className="flex flex-col items-center justify-center -mt-4 group"
          >
            <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#D4AF37] to-amber-200 text-slate-950 flex items-center justify-center shadow-lg shadow-[#D4AF37]/30 ring-4 ring-[#070E1C] group-active:scale-95 transition">
              <PlusCircle className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[10px] text-[#D4AF37] font-semibold mt-1">Submit</span>
          </Link>
        ) : (
          <Link
            href="/agent/verify-profile"
            className="flex flex-col items-center justify-center -mt-4 group"
          >
            <div className="w-12 h-12 rounded-full bg-amber-900 text-amber-200 flex items-center justify-center shadow-lg ring-4 ring-[#070E1C]">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <span className="text-[10px] text-amber-400 font-medium mt-1">Verify</span>
          </Link>
        )}

        {/* 4. Commissions */}
        <Link
          href="/agent/commissions"
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            pathname === '/agent/commissions'
              ? 'text-[#D4AF37] font-bold'
              : 'text-white/60 hover:text-white'
          }`}
        >
          <Coins className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Earnings</span>
        </Link>

        {/* 5. More Menu Drawer Toggle */}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition ${
            mobileDrawerOpen ? 'text-[#D4AF37]' : 'text-white/60 hover:text-white'
          }`}
        >
          <Menu className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">More</span>
        </button>
      </nav>

      {/* ======================================================== */}
      {/* MOBILE "MORE" BOTTOM DRAWER MODAL                        */}
      {/* ======================================================== */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative bg-[#070E1C] text-white border-t border-white/15 rounded-t-3xl p-6 space-y-5 shadow-2xl max-h-[85vh] overflow-y-auto">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-800 border border-white/20 overflow-hidden flex items-center justify-center text-xs font-mono text-[#D4AF37] relative">
                  {agent.photoUrl ? (
                    <Image src={agent.photoUrl} alt={agent.name} fill className="object-cover" />
                  ) : (
                    <User className="w-5 h-5 text-white/70" />
                  )}
                </div>
                <div>
                  <h3 className="font-serif font-semibold text-sm text-white">{agent.name}</h3>
                  <span className="text-[11px] font-mono text-[#D4AF37]">{agent.agentCode}</span>
                </div>
              </div>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Items Grid */}
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/agent/profile"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#D4AF37]/50 flex items-center gap-3 transition"
              >
                <User className="w-4 h-4 text-[#D4AF37]" />
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">My Profile</div>
                  <div className="text-[10px] text-white/50">Password & details</div>
                </div>
              </Link>

              <Link
                href="/agent/documents"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#D4AF37]/50 flex items-center gap-3 transition"
              >
                <FileText className="w-4 h-4 text-[#D4AF37]" />
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">Documents</div>
                  <div className="text-[10px] text-white/50">KYC & agreements</div>
                </div>
              </Link>

              <Link
                href="/agent/messages"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#D4AF37]/50 flex items-center gap-3 transition"
              >
                <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">Support Desk</div>
                  <div className="text-[10px] text-white/50">Messages with Apex</div>
                </div>
              </Link>

              <Link
                href="/agent/notifications"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#D4AF37]/50 flex items-center gap-3 transition"
              >
                <Bell className="w-4 h-4 text-[#D4AF37]" />
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">Notifications</div>
                  <div className="text-[10px] text-white/50">
                    {unreadNotificationsCount > 0 ? `${unreadNotificationsCount} new` : 'All alerts'}
                  </div>
                </div>
              </Link>
            </div>

            {/* Logout button in drawer */}
            <div className="pt-2">
              <button
                onClick={handleLogout}
                className="w-full py-3 px-4 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-950/60 transition"
              >
                <LogOut className="w-4 h-4" />
                Sign Out Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

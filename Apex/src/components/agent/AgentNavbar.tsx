'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Building,
  PlusCircle,
  LogOut,
  ShieldCheck,
  Clock,
  User,
} from 'lucide-react'

interface AgentNavbarProps {
  agentCode: string
  name: string
  verificationStatus: string
}

export default function AgentNavbar({
  agentCode,
  name,
  verificationStatus,
}: AgentNavbarProps) {
  const pathname = usePathname()
  const router = useRouter()

  async function handleLogout() {
    await fetch('/api/agent/auth/logout', { method: 'POST' })
    router.push('/agent/login')
  }

  const isVerified = verificationStatus === 'VERIFIED'

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#0B1320]/10 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand / Logo */}
        <div className="flex items-center gap-6">
          <Link href="/agent/dashboard" className="flex items-center gap-2">
            <span className="font-serif text-lg tracking-wider uppercase font-semibold text-[#0B1320]">
              Apex Pacific
            </span>
            <span className="text-[10px] tracking-widest uppercase font-mono px-2 py-0.5 bg-[#0B1320]/5 rounded text-[#0B1320]/70 border border-[#0B1320]/10">
              Agent Portal
            </span>
          </Link>

          {/* Nav Links */}
          <nav className="hidden sm:flex items-center gap-1 font-medium text-xs">
            <Link
              href="/agent/dashboard"
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                pathname === '/agent/dashboard'
                  ? 'bg-[#0B1320] text-white'
                  : 'text-[#0B1320]/70 hover:text-[#0B1320] hover:bg-[#0B1320]/5'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Dashboard
            </Link>

            <Link
              href="/agent/properties"
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                pathname === '/agent/properties'
                  ? 'bg-[#0B1320] text-white'
                  : 'text-[#0B1320]/70 hover:text-[#0B1320] hover:bg-[#0B1320]/5'
              }`}
            >
              <Building className="w-3.5 h-3.5" />
              My Listings
            </Link>

            {isVerified ? (
              <Link
                href="/agent/properties/new"
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                  pathname === '/agent/properties/new'
                    ? 'bg-[#0B1320] text-white'
                    : 'text-[#0B1320]/70 hover:text-[#0B1320] hover:bg-[#0B1320]/5'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5 text-sky-600" />
                Submit Property
              </Link>
            ) : (
              <span
                className="px-3 py-1.5 rounded-lg text-[#0B1320]/40 flex items-center gap-1.5 cursor-not-allowed"
                title="Complete profile verification to unlock property submissions"
              >
                <PlusCircle className="w-3.5 h-3.5 opacity-50" />
                Submit Property (Locked)
              </span>
            )}
          </nav>
        </div>

        {/* Right Session Details */}
        <div className="flex items-center gap-3">
          <div className="hidden md:flex flex-col items-end">
            <div className="text-xs font-semibold text-[#0B1320] flex items-center gap-1">
              <User className="w-3 h-3 text-[#0B1320]/40" />
              {name}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="font-mono text-[10px] text-[#0B1320]/60">{agentCode}</span>
              {isVerified ? (
                <span className="inline-flex items-center gap-0.5 text-[9px] font-mono uppercase px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <ShieldCheck className="w-2.5 h-2.5" /> Verified
                </span>
              ) : (
                <Link
                  href="/agent/verify-profile"
                  className="inline-flex items-center gap-0.5 text-[9px] font-mono uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 transition"
                >
                  <Clock className="w-2.5 h-2.5" /> Verification Required
                </Link>
              )}
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-[#0B1320]/60 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  )
}

'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ShieldCheck, Lock, User, AlertCircle, ArrowRight } from 'lucide-react'

export default function AgentLoginPage() {
  const router = useRouter()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErrorMessage(null)

    try {
      const res = await fetch('/api/agent/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim(), password }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Authentication failed. Please check your credentials.')
      }

      // Check status to route appropriately
      if (data.agent?.verificationStatus === 'UNVERIFIED') {
        router.push('/agent/verify-profile')
      } else {
        router.push('/agent/dashboard')
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred during authentication.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1320] flex flex-col justify-between p-4 sm:p-8 font-sans">
      {/* Top Brand Header */}
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between py-4 border-b border-[#0B1320]/10">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-serif text-xl tracking-wider uppercase font-semibold text-[#0B1320]">
            Apex Pacific
          </span>
          <span className="text-xs tracking-widest uppercase font-mono px-2 py-0.5 bg-[#0B1320]/5 rounded text-[#0B1320]/60 border border-[#0B1320]/10">
            Agent Portal
          </span>
        </Link>
        <Link
          href="/"
          className="text-xs text-[#0B1320]/60 hover:text-[#0B1320] transition underline"
        >
          Return to Public Site
        </Link>
      </div>

      {/* Main Login Card */}
      <div className="max-w-md w-full mx-auto my-12 bg-white rounded-2xl border border-[#0B1320]/10 shadow-lg p-6 sm:p-10 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#0B1320]/[0.04] text-[#0B1320] flex items-center justify-center mx-auto border border-[#0B1320]/10">
            <Lock className="w-5 h-5 text-[#0B1320]" />
          </div>
          <h1 className="text-2xl font-serif text-[#0B1320]">Broker & Agent Access</h1>
          <p className="text-xs text-[#0B1320]/60">
            Sign in with your assigned Unique Agent ID or registered email.
          </p>
        </div>

        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
              Agent ID or Email
            </label>
            <div className="relative">
              <input
                type="text"
                required
                placeholder="e.g. APX-AGT-001 or email@domain.com"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-sm text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
              />
              <User className="w-4 h-4 absolute left-3.5 top-3 text-[#0B1320]/40" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70">
                Password
              </label>
              <Link
                href="/agent/forgot-password"
                className="text-xs text-sky-800 hover:text-sky-950 font-medium hover:underline"
              >
                Forgot Password?
              </Link>
            </div>
            <div className="relative">
              <input
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-sm text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
              />
              <Lock className="w-4 h-4 absolute left-3.5 top-3 text-[#0B1320]/40" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0B1320] text-white text-sm font-medium hover:bg-[#0B1320]/90 transition disabled:opacity-50 cursor-pointer shadow-sm mt-2"
          >
            {loading ? 'Authenticating...' : 'Sign In to Portal'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-[#0B1320]/10 text-center space-y-2">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#0B1320]/50 font-mono">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Institutional Encrypted Session
          </div>
          <p className="text-[11px] text-[#0B1320]/50">
            Don't have an Agent ID? Submit an onboarding inquiry via the client mandate on our public website.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="max-w-7xl w-full mx-auto text-center py-4 text-xs text-[#0B1320]/40">
        Apex Pacific Holdings Private Brokerage Network. Confidential and Proprietary.
      </div>
    </div>
  )
}

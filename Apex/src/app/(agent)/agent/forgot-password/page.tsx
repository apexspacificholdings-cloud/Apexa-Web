'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { KeyRound, Mail, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'

export default function AgentForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const res = await fetch('/api/agent/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Unable to process password reset.')
      }

      setSuccessMessage(
        data.message || 'If an account exists with this email or agent ID, a secure password reset link has been dispatched.'
      )
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to request password reset.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1320] flex flex-col justify-between p-4 sm:p-8 font-sans">
      {/* Top Header */}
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
          href="/agent/login"
          className="text-xs text-[#0B1320]/70 hover:text-[#0B1320] flex items-center gap-1.5 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign In
        </Link>
      </div>

      {/* Main Card */}
      <div className="max-w-md w-full mx-auto my-12 bg-white rounded-2xl border border-[#0B1320]/10 shadow-lg p-6 sm:p-10 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#0B1320]/[0.04] text-[#0B1320] flex items-center justify-center mx-auto border border-[#0B1320]/10">
            <KeyRound className="w-5 h-5 text-[#0B1320]" />
          </div>
          <h1 className="text-2xl font-serif text-[#0B1320]">Reset Portal Password</h1>
          <p className="text-xs text-[#0B1320]/60 leading-relaxed">
            Enter your registered agent email address or Agent ID. We will dispatch a secure, single-use reset link.
          </p>
        </div>

        {errorMessage && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <div className="leading-relaxed">{successMessage}</div>
            </div>

            <div className="pt-2 text-center">
              <Link
                href="/agent/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Return to Login
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                Registered Email or Agent ID *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="e.g. agent@domain.com or APX-AGT-001"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-sm text-[#0B1320] placeholder-[#0B1320]/40 focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                />
                <Mail className="w-4 h-4 absolute left-3.5 top-3 text-[#0B1320]/40" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0B1320] text-white text-sm font-medium hover:bg-[#0B1320]/90 transition disabled:opacity-50 cursor-pointer shadow-sm mt-2"
            >
              {loading ? 'Dispatching Reset Link...' : 'Send Password Reset Link'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#0B1320]/10 text-center">
          <Link
            href="/agent/login"
            className="text-xs text-sky-800 hover:text-sky-950 font-medium hover:underline"
          >
            Remember your credentials? Sign In
          </Link>
        </div>
      </div>

      <div className="max-w-7xl w-full mx-auto text-center py-4 text-xs text-[#0B1320]/40">
        Apex Pacific Holdings Private Brokerage Security Desk.
      </div>
    </div>
  )
}

'use client'

import React, { useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Lock, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react'

function ResetPasswordForm() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get('token') || ''

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMessage(null)

    if (!token) {
      setErrorMessage('Missing password reset security token.')
      return
    }

    if (newPassword.length < 8) {
      setErrorMessage('Password must contain at least 8 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify.')
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/agent/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to reset password.')
      }

      setSuccess(true)
      setTimeout(() => {
        router.push('/agent/login')
      }, 2500)
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred resetting your password.')
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="text-center space-y-4">
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl">
          Invalid or missing reset token. Please request a new password reset link.
        </div>
        <Link
          href="/agent/forgot-password"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium"
        >
          Request New Link
        </Link>
      </div>
    )
  }

  if (success) {
    return (
      <div className="text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
          <CheckCircle2 className="w-7 h-7 text-emerald-600" />
        </div>
        <h2 className="text-xl font-serif text-[#0B1320]">Password Reset Complete</h2>
        <p className="text-xs text-[#0B1320]/60">
          Your credentials have been updated securely. Redirecting to the agent login screen...
        </p>
        <Link
          href="/agent/login"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium"
        >
          Sign In Now
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
          New Password (min 8 characters) *
        </label>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            placeholder="Enter secure new password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-sm text-[#0B1320] placeholder-[#0B1320]/40 focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
          />
          <Lock className="w-4 h-4 absolute left-3.5 top-3 text-[#0B1320]/40" />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-3 text-[#0B1320]/40 hover:text-[#0B1320]"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
          Confirm New Password *
        </label>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-sm text-[#0B1320] placeholder-[#0B1320]/40 focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
          />
          <Lock className="w-4 h-4 absolute left-3.5 top-3 text-[#0B1320]/40" />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0B1320] text-white text-sm font-medium hover:bg-[#0B1320]/90 transition disabled:opacity-50 cursor-pointer shadow-sm mt-2"
      >
        {loading ? 'Updating Credentials...' : 'Save New Password & Sign In'}
        <ArrowRight className="w-4 h-4" />
      </button>
    </form>
  )
}

export default function AgentResetPasswordPage() {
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
            <Lock className="w-5 h-5 text-[#0B1320]" />
          </div>
          <h1 className="text-2xl font-serif text-[#0B1320]">Establish New Password</h1>
          <p className="text-xs text-[#0B1320]/60 leading-relaxed">
            Choose a strong password with at least 8 characters to secure your agent account.
          </p>
        </div>

        <Suspense fallback={<div className="text-center text-xs text-[#0B1320]/50 py-6">Loading verification...</div>}>
          <ResetPasswordForm />
        </Suspense>
      </div>

      <div className="max-w-7xl w-full mx-auto text-center py-4 text-xs text-[#0B1320]/40">
        Apex Pacific Holdings Private Brokerage Security Desk.
      </div>
    </div>
  )
}

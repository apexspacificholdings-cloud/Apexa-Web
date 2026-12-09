'use client'

import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  ShieldAlert,
  ShieldCheck,
  Mail,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react'

interface TokenCheckResult {
  valid: boolean
  maskedEmail?: string
  enquiryRef?: string | null
  activeCount?: number
  records?: { enquiryRef: string; submittedAt: string; serviceInterest: string | null }[]
  error?: string
}

export default function WithdrawConsentClient() {
  const searchParams = useSearchParams()
  const token = searchParams?.get('token') || ''

  // Mode A: Token present in URL
  const [checkingToken, setCheckingToken] = useState(Boolean(token))
  const [tokenInfo, setTokenInfo] = useState<TokenCheckResult | null>(null)
  const [withdrawing, setWithdrawing] = useState(false)
  const [withdrawnResult, setWithdrawnResult] = useState<{
    withdrawnRefs: string[]
    withdrawnAt: string
    alreadyWithdrawn?: boolean
  } | null>(null)
  const [withdrawError, setWithdrawError] = useState<string | null>(null)

  // Mode B: No token (self-service email lookup)
  const [email, setEmail] = useState('')
  const [requesting, setRequesting] = useState(false)
  const [requestSent, setRequestSent] = useState<string | null>(null)
  const [requestError, setRequestError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) {
      setCheckingToken(false)
      return
    }

    let cancelled = false
    setCheckingToken(true)
    fetch(`/api/consent/withdraw?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setTokenInfo(data)
      })
      .catch(() => {
        if (!cancelled) {
          setTokenInfo({ valid: false, error: 'Unable to verify your link. Please try again.' })
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingToken(false)
      })

    return () => {
      cancelled = true
    }
  }, [token])

  const handleConfirmWithdraw = async () => {
    if (!token) return
    setWithdrawing(true)
    setWithdrawError(null)
    try {
      const res = await fetch('/api/consent/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setWithdrawError(data.error || 'Failed to withdraw consent.')
      } else {
        setWithdrawnResult({
          withdrawnRefs: data.withdrawnRefs || [],
          withdrawnAt: data.withdrawnAt,
          alreadyWithdrawn: data.alreadyWithdrawn,
        })
      }
    } catch {
      setWithdrawError('Network error while processing your request.')
    } finally {
      setWithdrawing(false)
    }
  }

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setRequesting(true)
    setRequestError(null)
    setRequestSent(null)
    try {
      const res = await fetch('/api/consent/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setRequestError(data.error || 'Unable to send verification link.')
      } else {
        setRequestSent(data.message)
      }
    } catch {
      setRequestError('Network error. Please try again.')
    } finally {
      setRequesting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6">
      <Link
        href="/privacy-policy"
        className="inline-flex items-center gap-2 text-xs font-mono tracking-widest text-[#0284C7] dark:text-[#B8C7E6] hover:underline uppercase mb-8 transition-colors"
      >
        <ArrowLeft size={14} /> Back to Privacy Policy
      </Link>

      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#0284C7]/30 dark:border-[#B8C7E6]/30 bg-sky-500/5 dark:bg-[rgba(184,199,230,0.10)] mb-4">
          <ShieldCheck size={13} className="text-[#0284C7] dark:text-[#B8C7E6]" />
          <span className="text-[11px] font-mono tracking-widest uppercase text-[#0284C7] dark:text-[#B8C7E6] font-semibold">
            DPDP Act, 2023 · Section 6(4)
          </span>
        </div>
        <h1 className="heading-display text-3xl sm:text-4xl text-[#0B1325] dark:text-[#FFFFFF] mb-3">
          Withdraw Consent &amp; Erase Data
        </h1>
        <p className="text-sm sm:text-base text-[#1E293B] dark:text-[#D3DDF2] leading-relaxed">
          Under the Digital Personal Data Protection Act, 2023, you have the right to withdraw your consent at any time as easily as it was given. Withdrawing consent will permanently erase your personal details from our enquiry database.
        </p>
      </div>

      {/* Case 1: Completed withdrawal */}
      {withdrawnResult && (
        <div className="p-6 sm:p-8 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] space-y-4">
          <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <h2 className="font-serif text-xl font-bold">
              {withdrawnResult.alreadyWithdrawn
                ? 'Consent Already Withdrawn'
                : 'Consent Withdrawn & Personal Data Erased'}
            </h2>
          </div>
          <p className="text-sm text-[#1E293B] dark:text-[#D3DDF2] leading-relaxed">
            {withdrawnResult.alreadyWithdrawn
              ? 'Your consent was previously withdrawn and no active personal data remains in our system.'
              : 'Your consent has been formally withdrawn. Your full name, email address, phone number, message, and IP address have been permanently erased from our database, and a confirmation email has been sent to you.'}
          </p>
          {withdrawnResult.withdrawnRefs.length > 0 && (
            <div className="p-4 rounded-xl bg-black/[0.03] dark:bg-[rgba(184,199,230,0.06)] border border-black/10 dark:border-[rgba(184,199,230,0.12)] text-xs font-mono space-y-1">
              <div>
                <span className="text-neutral-500 dark:text-[#A8B8DA]">Erased Reference(s): </span>
                <span className="font-bold text-[#0B1325] dark:text-[#FFFFFF]">
                  {withdrawnResult.withdrawnRefs.join(', ')}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-[#A8B8DA]">Timestamp: </span>
                <span>{new Date(withdrawnResult.withdrawnAt).toLocaleString()}</span>
              </div>
            </div>
          )}
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1325] text-white dark:bg-[#0B1838] dark:text-[#FFFFFF] text-xs font-mono uppercase tracking-wider font-semibold"
            >
              Return to Homepage
            </Link>
          </div>
        </div>
      )}

      {/* Case 2: Token present & verifying */}
      {!withdrawnResult && token && checkingToken && (
        <div className="p-8 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.02] dark:bg-[rgba(184,199,230,0.06)] flex items-center justify-center gap-3 text-sm text-[#1E293B] dark:text-[#D3DDF2]">
          <Loader2 className="w-5 h-5 animate-spin text-[#0284C7] dark:text-[#B8C7E6]" />
          <span>Verifying your secure consent link...</span>
        </div>
      )}

      {/* Case 3: Token invalid/expired */}
      {!withdrawnResult && token && !checkingToken && tokenInfo && !tokenInfo.valid && (
        <div className="p-6 sm:p-8 rounded-2xl border border-rose-500/30 bg-rose-500/[0.06] space-y-4">
          <div className="flex items-center gap-3 text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-6 h-6 shrink-0" />
            <h2 className="font-serif text-lg font-bold">Invalid or Expired Link</h2>
          </div>
          <p className="text-sm text-[#1E293B] dark:text-[#D3DDF2]">
            {tokenInfo.error || 'This link has expired or is invalid. You can request a fresh verification link below.'}
          </p>
        </div>
      )}

      {/* Case 4: Valid token ready to confirm */}
      {!withdrawnResult && token && !checkingToken && tokenInfo?.valid && (
        <div className="p-6 sm:p-8 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-white dark:bg-[#071230] shadow-sm space-y-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-serif text-xl font-bold text-[#0B1325] dark:text-[#FFFFFF]">
                Confirm Consent Withdrawal
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] mt-1">
                Verified identity: <span className="font-mono font-semibold text-[#0B1325] dark:text-[#FFFFFF]">{tokenInfo.maskedEmail}</span>
              </p>
            </div>
          </div>

          {tokenInfo.activeCount === 0 ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
              No active enquiry records remain for this email address — your consent has already been withdrawn or erased.
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-black/[0.03] dark:bg-[rgba(184,199,230,0.06)] border border-black/10 dark:border-[rgba(184,199,230,0.12)] text-xs space-y-2">
                <div className="font-mono uppercase tracking-wider text-neutral-500 dark:text-[#A8B8DA]">
                  Records to be Permanently Erased ({tokenInfo.activeCount})
                </div>
                <ul className="space-y-1.5 font-mono text-[#0B1325] dark:text-[#D3DDF2]">
                  {tokenInfo.records?.map((r) => (
                    <li key={r.enquiryRef} className="flex items-center justify-between">
                      <span className="font-semibold">{r.enquiryRef}</span>
                      <span className="text-neutral-500 dark:text-[#A8B8DA]">
                        {r.serviceInterest || 'General Enquiry'}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-neutral-600 dark:text-[#A8B8DA] pt-2 border-t border-black/10 dark:border-[rgba(184,199,230,0.12)] font-sans">
                  Clicking below will erase your <strong>Name, Email, Phone Number, Message, Country, and IP Address</strong>, notify our advisory team to cease contact, and send a confirmation receipt to your email.
                </p>
              </div>

              {withdrawError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                  {withdrawError}
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirmWithdraw}
                disabled={withdrawing}
                className="w-full py-3.5 px-6 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-mono uppercase tracking-widest font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shadow-md"
              >
                {withdrawing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Erasing Personal Data...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Confirm Consent Withdrawal &amp; Erase Data</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      )}

      {/* Case 5: No token (or expired token) -> Self-service email lookup */}
      {!withdrawnResult && (!token || (tokenInfo && !tokenInfo.valid)) && (
        <form
          onSubmit={handleRequestLink}
          className="mt-6 p-6 sm:p-8 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-white dark:bg-[#071230] shadow-sm space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-[#0284C7] dark:text-[#B8C7E6]" />
            <h2 className="font-serif text-xl font-bold text-[#0B1325] dark:text-[#FFFFFF]">
              Request Verification Link
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] leading-relaxed">
            Enter the email address you used when submitting your enquiry. We will send a one-click verification link so only you can withdraw your consent and erase your records.
          </p>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-neutral-600 dark:text-[#D3DDF2] mb-2">
              Your Enquiry Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-4 py-3 text-sm rounded-xl bg-[#F8FAFC] dark:bg-[#040A1C] border border-black/15 dark:border-[rgba(184,199,230,0.22)] text-[#0B1325] dark:text-[#FFFFFF] placeholder-neutral-400 dark:placeholder-[#8A9BBE] focus:outline-none focus:border-[#0284C7] dark:focus:border-[#FFFFFF]"
            />
          </div>

          {requestError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {requestError}
            </div>
          )}

          {requestSent && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{requestSent}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={requesting}
            className="w-full py-3.5 px-6 rounded-xl bg-[#0B1325] hover:bg-slate-800 dark:bg-[#0B1838] dark:hover:bg-[#132659] text-white dark:text-[#FFFFFF] text-xs font-mono uppercase tracking-widest font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {requesting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sending Verification Link...</span>
              </>
            ) : (
              <span>Send Withdrawal Verification Link</span>
            )}
          </button>
        </form>
      )}
    </div>
  )
}

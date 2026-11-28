'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ShieldAlert,
  ShieldCheck,
  Clock,
  FileCheck,
  Building,
  Upload,
  AlertCircle,
  ArrowRight,
  LogOut,
} from 'lucide-react'

export default function AgentVerifyProfilePage() {
  const router = useRouter()
  const [agent, setAgent] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Form fields
  const [govtIdUrl, setGovtIdUrl] = useState('')
  const [licenseUrl, setLicenseUrl] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [locationCity, setLocationCity] = useState('')
  const [agencyName, setAgencyName] = useState('')

  useEffect(() => {
    fetch('/api/agent/auth/me')
      .then((res) => {
        if (!res.ok) {
          router.push('/agent/login')
          return null
        }
        return res.json()
      })
      .then((data) => {
        if (data?.agent) {
          setAgent(data.agent)
          if (data.agent.verificationStatus === 'VERIFIED') {
            router.push('/agent/dashboard')
          }
          if (data.agent.agencyName) setAgencyName(data.agent.agencyName)
          if (data.agent.locationCity) setLocationCity(data.agent.locationCity)
          if (data.agent.govtIdUrl) setGovtIdUrl(data.agent.govtIdUrl)
          if (data.agent.licenseUrl) setLicenseUrl(data.agent.licenseUrl)
        }
      })
      .catch(() => router.push('/agent/login'))
      .finally(() => setLoading(false))
  }, [router])

  async function handleSubmitKYC(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setErrorMessage(null)

    try {
      const res = await fetch('/api/agent/kyc/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          govtIdUrl: govtIdUrl.trim(),
          licenseUrl: licenseUrl.trim(),
          photoUrl: photoUrl.trim() || undefined,
          locationCity: locationCity.trim() || undefined,
          agencyName: agencyName.trim() || undefined,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit verification documents.')
      }

      setSuccessMessage(data.message)
      setAgent((prev: any) => ({ ...prev, verificationStatus: 'PENDING_REVIEW' }))
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred during submission.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    await fetch('/api/agent/auth/logout', { method: 'POST' })
    router.push('/agent/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF9F6] flex items-center justify-center text-xs font-mono text-[#0B1320]/60">
        Verifying Agent Credentials...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1320] flex flex-col justify-between p-4 sm:p-8 font-sans">
      {/* Top Header */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between py-4 border-b border-[#0B1320]/10">
        <div className="flex items-center gap-3">
          <span className="font-serif text-xl tracking-wider uppercase font-semibold text-[#0B1320]">
            Apex Pacific
          </span>
          <span className="text-xs font-mono px-2 py-0.5 bg-[#0B1320]/5 rounded text-[#0B1320]/70 border border-[#0B1320]/10">
            Agent ID: {agent?.agentCode || 'APX-AGT'}
          </span>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 text-xs text-[#0B1320]/60 hover:text-rose-600 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Main Container */}
      <div className="max-w-2xl w-full mx-auto my-8 bg-white rounded-2xl border border-[#0B1320]/10 shadow-lg p-6 sm:p-10 space-y-6">
        {/* Status Banner */}
        {agent?.verificationStatus === 'PENDING_REVIEW' ? (
          <div className="text-center space-y-4 py-8">
            <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto border border-amber-200">
              <Clock className="w-8 h-8 text-amber-600" />
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-serif text-[#0B1320]">Compliance Review in Progress</h2>
              <p className="text-xs text-[#0B1320]/60 max-w-md mx-auto">
                Your government identification and broker regulatory license documents have been submitted to Apex Compliance. Reviews are completed within 24 business hours.
              </p>
            </div>

            <div className="p-4 bg-[#0B1320]/[0.02] border border-[#0B1320]/10 rounded-xl text-left font-mono text-xs text-[#0B1320] space-y-2 max-w-md mx-auto">
              <div className="flex justify-between border-b border-[#0B1320]/10 pb-1.5">
                <span className="text-[#0B1320]/50 font-sans">Status:</span>
                <span className="text-amber-700 font-bold">PENDING COMPLIANCE VERIFICATION</span>
              </div>
              <div className="flex justify-between border-b border-[#0B1320]/10 pb-1.5">
                <span className="text-[#0B1320]/50 font-sans">Agent Code:</span>
                <span className="font-bold">{agent?.agentCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#0B1320]/50 font-sans">Full Name:</span>
                <span>{agent?.name}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#0B1320]/50 pt-4">
              Need immediate assistance? Contact your designated Apex Acquisition Director.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2 border-b border-[#0B1320]/10 pb-6">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                Mandatory Verification Required
              </div>
              <h1 className="text-2xl font-serif text-[#0B1320]">Complete Your Agent Credentials</h1>
              <p className="text-xs text-[#0B1320]/60 leading-relaxed">
                To protect high-net-worth sellers and maintain regulatory compliance across our global markets (Dubai, London, and Georgia), all agents must submit proof of identity and broker licensing before submitting property mandates.
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{successMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmitKYC} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                    Agent Name
                  </label>
                  <input
                    type="text"
                    disabled
                    value={agent?.name || ''}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/10 bg-slate-50 text-sm text-[#0B1320]/60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                    Operating City / Country
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dubai, UAE"
                    value={locationCity}
                    onChange={(e) => setLocationCity(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                  Agency / Brokerage Firm Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Knight Frank / Coldwell Banker / Independent"
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                  1. Government ID / Passport Document URL *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Document link or secure cloud URL (PDF or JPG)"
                    value={govtIdUrl}
                    onChange={(e) => setGovtIdUrl(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                  <FileCheck className="w-4 h-4 absolute left-3.5 top-2.5 text-[#0B1320]/40" />
                </div>
                <p className="text-[11px] text-[#0B1320]/50 mt-1">
                  Scanned passport copy or national identity card. Handled confidentially under GDPR & DPDP compliance.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                  2. Broker Regulatory License / RERA Certificate URL *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Official license proof URL (e.g. RERA BRN card scan)"
                    value={licenseUrl}
                    onChange={(e) => setLicenseUrl(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                  <ShieldCheck className="w-4 h-4 absolute left-3.5 top-2.5 text-[#0B1320]/40" />
                </div>
                <p className="text-[11px] text-[#0B1320]/50 mt-1">
                  RERA broker card (Dubai), Estate Agent Board license (UK), or authorized regional broker license.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                  3. Professional Headshot URL (Optional)
                </label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-[#0B1320] text-white text-sm font-medium hover:bg-[#0B1320]/90 transition disabled:opacity-50 cursor-pointer shadow-sm mt-4"
              >
                {submitting ? 'Submitting Verification...' : 'Submit Verification for Approval'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="max-w-5xl w-full mx-auto text-center py-4 text-xs text-[#0B1320]/40">
        Apex Pacific Holdings Compliance & Due Diligence Division.
      </div>
    </div>
  )
}

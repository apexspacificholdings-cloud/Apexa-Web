'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { ShieldCheck, X } from 'lucide-react'

const STORAGE_KEY = 'apex_privacy_consent'

interface ConsentState {
  essential: boolean
  analytics: boolean
  timestamp: string
}

export function CookieConsentBanner() {
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setMounted(true)
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (!stored) {
        setVisible(true)
      }
    } catch {
      // localStorage may be disabled/restricted
    }
  }, [])

  const saveConsent = (analytics: boolean) => {
    try {
      const consent: ConsentState = {
        essential: true,
        analytics,
        timestamp: new Date().toISOString(),
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(consent))
    } catch {
      // Storage unavailable
    }
    setVisible(false)
  }

  if (!mounted || !visible) return null

  return (
    <div
      role="region"
      aria-label="Privacy & Cookie Preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-md z-50 p-4 sm:p-5 rounded-2xl bg-[#071230]/95 backdrop-blur-xl border border-[rgba(184,199,230,0.22)] shadow-2xl text-[#FFFFFF] transition-all animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-[#B8C7E6] shrink-0" />
          <span className="font-mono text-xs uppercase tracking-wider text-[#B8C7E6] font-semibold">
            Privacy &amp; Data Protection
          </span>
        </div>
        <button
          onClick={() => saveConsent(false)}
          className="text-[#A8B8DA] hover:text-[#FFFFFF] transition-colors p-1"
          aria-label="Dismiss banner with essential cookies only"
        >
          <X size={14} />
        </button>
      </div>

      <p className="text-xs text-[#A8B8DA] leading-relaxed mb-4">
        We respect your privacy. Apex Pacific Holdings uses strictly necessary cookies to secure our advisory platform and anonymous telemetry to understand residential interest. We never sell personal data.
      </p>

      <div className="flex items-center gap-2 text-[11px] mb-3 font-mono">
        <Link
          href="/privacy-policy"
          className="text-[#B8C7E6] hover:underline"
        >
          Privacy Notice (DPDP &amp; GDPR)
        </Link>
        <span className="text-[#8A9BBE]">·</span>
        <Link
          href="/terms"
          className="text-[#A8B8DA] hover:text-[#FFFFFF] hover:underline transition-colors"
        >
          Terms
        </Link>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => saveConsent(false)}
          className="flex-1 py-2 px-3 rounded-lg border border-[rgba(184,199,230,0.22)] bg-[rgba(184,199,230,0.06)] hover:bg-[rgba(184,199,230,0.12)] text-xs font-mono uppercase tracking-wider text-[#D3DDF2] transition-colors cursor-pointer text-center"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => saveConsent(true)}
          className="flex-1 py-2 px-3 rounded-lg bg-[#0B1838] hover:bg-[#132659] text-[#FFFFFF] text-xs font-mono uppercase tracking-wider font-semibold transition-colors cursor-pointer text-center"
        >
          Accept All
        </button>
      </div>
    </div>
  )
}

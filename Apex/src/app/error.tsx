'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'
import { RefreshCw, Home, ShieldAlert } from 'lucide-react'

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    const msg = error?.message || ''
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      msg.includes('Loading chunk') ||
      msg.includes('ChunkLoadError') ||
      msg.includes('Failed to fetch dynamically imported module')

    // Automatically recover once from stale-deployment chunk mismatches
    if (isChunkError && typeof window !== 'undefined') {
      const reloadKey = 'apex_chunk_reload_at'
      const lastReload = Number(sessionStorage.getItem(reloadKey) || 0)
      if (Date.now() - lastReload > 10000) {
        sessionStorage.setItem(reloadKey, String(Date.now()))
        window.location.reload()
      }
    }
  }, [error])

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] flex items-center justify-center px-6 py-20">
      <div className="max-w-lg w-full text-center space-y-6 p-8 sm:p-10 rounded-3xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-white dark:bg-[#071230] shadow-xl">
        <div className="mx-auto w-14 h-14 rounded-full border border-[#0284C7]/30 dark:border-[#B8C7E6]/30 bg-sky-500/10 dark:bg-[rgba(184,199,230,0.12)] flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-[#0284C7] dark:text-[#B8C7E6]" />
        </div>

        <div className="space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#0284C7] dark:text-[#B8C7E6] font-semibold block">
            Apex Pacific Holdings · System Notice
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
            Platform Under Brief Maintenance
          </h1>
          <p className="font-sans text-sm text-neutral-600 dark:text-[#D3DDF2] leading-relaxed pt-1">
            We are currently performing a brief update to enhance your browsing experience. Please refresh the page or return to our main portfolio.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              reset()
              if (typeof window !== 'undefined') window.location.reload()
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0B1325] text-white dark:bg-[#0B1838] dark:text-[#FFFFFF] text-xs font-mono uppercase tracking-widest font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Page</span>
          </button>

          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-black/15 dark:border-[rgba(184,199,230,0.22)] text-xs font-mono uppercase tracking-widest font-semibold hover:bg-black/5 dark:hover:bg-[rgba(184,199,230,0.06)] transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Return Home</span>
          </Link>
        </div>

        <p className="text-[11px] font-mono text-neutral-500 dark:text-[#A8B8DA] pt-2 border-t border-black/10 dark:border-[rgba(184,199,230,0.12)]">
          Need immediate assistance? Email{' '}
          <a href="mailto:contact@apexpacificholdings.com" className="text-[#0284C7] dark:text-[#B8C7E6] underline">
            contact@apexpacificholdings.com
          </a>
        </p>
      </div>
    </div>
  )
}

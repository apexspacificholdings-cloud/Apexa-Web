import React, { Suspense } from 'react'
import type { Metadata } from 'next'
import { Navigation } from '@/components/layout/Navigation'
import { Footer } from '@/components/layout/Footer'
import WithdrawConsentClient from '@/components/legal/WithdrawConsentClient'

export const metadata: Metadata = {
  title: 'Withdraw Consent & Erase Data | Apex Pacific Holdings',
  description:
    'Exercise your right to withdraw consent and request permanent erasure of your personal enquiry data under the Digital Personal Data Protection Act, 2023.',
  robots: { index: false, follow: false },
}

export default function WithdrawConsentPage() {
  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] transition-colors pt-32 pb-24 border-t border-black/10 dark:border-[rgba(184,199,230,0.12)]">
        <Suspense
          fallback={
            <div className="max-w-2xl mx-auto px-6 py-12 text-center text-xs font-mono text-neutral-500 dark:text-[#A8B8DA]">
              Loading consent portal...
            </div>
          }
        >
          <WithdrawConsentClient />
        </Suspense>
      </main>
      <Footer />
    </>
  )
}

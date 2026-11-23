import type { Metadata } from 'next'
import { Navigation } from '@/components/layout/Navigation'
import { Footer } from '@/components/layout/Footer'

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description:
    "Review the terms, conditions, and acceptable use policies governing engagement with Apex Pacific Holdings' digital real estate and advisory platform.",
  alternates: {
    canonical: '/terms',
  },
  openGraph: {
    title: 'Terms & Conditions | Apex Pacific Holdings',
    description:
      "Review the terms, conditions, and acceptable use policies governing engagement with Apex Pacific Holdings' digital real estate and advisory platform.",
    url: 'https://www.apexpacificholdings.com/terms',
    siteName: 'Apex Pacific Holdings',
    images: [{ url: '/opengraph-image.jpg', width: 1200, height: 630, alt: 'Apex Pacific Holdings Terms & Conditions' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Terms & Conditions | Apex Pacific Holdings',
    description:
      "Review the terms, conditions, and acceptable use policies governing engagement with Apex Pacific Holdings' digital real estate and advisory platform.",
    images: ['/opengraph-image.jpg'],
  },
}

export default function TermsPage() {
  return (
    <>
      <Navigation />
      <main className="bg-[var(--bg-primary)] pt-32 pb-24 min-h-screen">
        <div className="container-narrow">
          <span className="label text-[var(--text-muted)] block mb-4">Legal</span>
          <h1 className="heading-display text-display-lg text-[var(--text-primary)] mb-12">Terms of Service</h1>
          <div className="prose text-[var(--text-secondary)] font-light leading-relaxed space-y-6">
            <p>
              Welcome to Apex Pacific Holdings. By accessing this platform and reviewing our residential portfolio, you agree to comply with our terms of service and acceptable use policies.
            </p>
            <p>
              Property specifications, dimensions, architectural renders, and price guides presented on this website are indicative and subject to contractual verification. Nothing contained herein constitutes a binding offer to sell or lease.
            </p>
            <p className="text-[var(--text-muted)] text-sm">
              <strong className="font-medium text-[var(--text-secondary)]">Last updated:</strong> November 2026 · Full legal text to be provided by client before launch.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}

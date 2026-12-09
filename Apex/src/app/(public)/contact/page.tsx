import { Suspense } from 'react'
import type { Metadata } from 'next'
import { Navigation } from '@/components/layout/Navigation'
import { Footer } from '@/components/layout/Footer'
import { db } from '@/lib/db'
import { fetchPublishedServicesFromDb } from '@/lib/services-cms'
import { ContactForm } from './ContactForm'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: {
    absolute: 'Contact Apex Pacific Holdings | Private Advisory',
  },
  description:
    'Connect with our private advisory office for confidential acquisitions, bespoke villa commissions, and luxury portfolio management across global hubs.',
  alternates: {
    canonical: '/contact',
  },
  openGraph: {
    title: 'Contact Apex Pacific Holdings | Private Advisory',
    description:
      'Connect with our private advisory office for confidential acquisitions, bespoke villa commissions, and luxury portfolio management across global hubs.',
    url: 'https://www.apexpacificholdings.com/contact',
    siteName: 'Apex Pacific Holdings',
    images: [{ url: '/opengraph-image.jpg', width: 1200, height: 630, alt: 'Contact Apex Pacific Holdings' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact Apex Pacific Holdings | Private Advisory',
    description:
      'Connect with our private advisory office for confidential acquisitions, bespoke villa commissions, and luxury portfolio management across global hubs.',
    images: ['/opengraph-image.jpg'],
  },
}

export default async function ContactPage() {
  let advisoryVideoUrl: string | null = null
  const [homepage, services, countries] = await Promise.all([
    db.homepageContent.findFirst().catch(() => null),
    fetchPublishedServicesFromDb().catch(() => []),
    db.country.findMany({ where: { isPublished: true }, orderBy: { displayOrder: 'asc' } }).catch(() => []),
  ])
  advisoryVideoUrl = homepage?.advisoryVideoUrl || null

  const serviceOptions = [...services.map((s) => s.title), 'General Enquiry']

  return (
    <>
      <Navigation
        initialServices={services.map((s) => ({ id: s.id, slug: s.slug, name: s.title }))}
        initialCountries={countries.map((c) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName }))}
        whatsappNumber={homepage?.contactWhatsappNumber || null}
      />
      <main className="min-h-screen bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] pt-32 pb-24 relative overflow-hidden">
        {/* Background Video (Admin-managed via Homepage Content advisoryVideoUrl) */}
        <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0">
          {advisoryVideoUrl && (
            <video
              src={advisoryVideoUrl}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              className="w-full h-full object-cover object-center opacity-20 dark:opacity-30"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#FBF9F6] via-[#FBF9F6]/80 to-[#FBF9F6] dark:from-[#040A1C] dark:via-transparent dark:to-[#040A1C]" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-8">
          <Suspense fallback={<div className="text-center py-20 text-xs font-mono text-[#0B1325] dark:text-[#B8C7E6]">Loading advisory portal...</div>}>
            <ContactForm serviceOptions={serviceOptions} contactCms={homepage} />
          </Suspense>
        </div>
      </main>
      <Footer
        initialServices={services.map((s) => ({ id: s.id, slug: s.slug, name: s.title }))}
        initialCountries={countries.map((c) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName }))}
      />
    </>
  )
}

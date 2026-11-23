import type { Metadata } from 'next'
import { Navigation } from '@/components/layout/Navigation'
import { ServicesSection } from '@/components/sections/ServicesSection'
import { Footer } from '@/components/layout/Footer'
import { fetchPublishedServicesFromDb } from '@/lib/services-cms'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Real Estate Advisory & Architectural Services',
  description:
    'Apex Pacific Holdings delivers integrated private advisory, architectural development, and international real estate acquisition services for discerning clients.',
  alternates: {
    canonical: '/services',
  },
  openGraph: {
    title: 'Real Estate Advisory & Architectural Services | Apex Pacific Holdings',
    description:
      'Apex Pacific Holdings delivers integrated private advisory, architectural development, and international real estate acquisition services for discerning clients.',
    url: 'https://www.apexpacificholdings.com/services',
    siteName: 'Apex Pacific Holdings',
    images: [{ url: '/opengraph-image.jpg', width: 1200, height: 630, alt: 'Apex Pacific Holdings Services' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Real Estate Advisory & Architectural Services | Apex Pacific Holdings',
    description:
      'Apex Pacific Holdings delivers integrated private advisory, architectural development, and international real estate acquisition services for discerning clients.',
    images: ['/opengraph-image.jpg'],
  },
}

export default async function ServicesIndexPage() {
  const services = await fetchPublishedServicesFromDb()

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-[#040810] pt-20">
        <ServicesSection services={services} />
      </main>
      <Footer />
    </>
  )
}

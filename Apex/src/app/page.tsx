import type { Metadata } from 'next'
import { Navigation } from '@/components/layout/Navigation'
import { LaunchesCinematicStackServer } from '@/components/sections/LaunchesCinematicStackServer'
import { ContactSection } from '@/components/sections/ContactSection'
import { ScrollCornerNavigator } from '@/components/ui/ScrollCornerNavigator'
import { Footer } from '@/components/layout/Footer'
import { db } from '@/lib/db'
import { getOrganizationSchema, getWebSiteSchema, getFAQSchema } from '@/lib/seo'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata: Metadata = {
  title: 'Apex Pacific Holdings | Real Estate & Investment',
  description:
    'Apex Pacific Holdings is an ultra-prime international real estate advisory and development firm presenting curated residential collections, bespoke architectural finishes, and private capital opportunities across global financial capitals.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Apex Pacific Holdings | Real Estate & Investment',
    description:
      'Apex Pacific Holdings is an ultra-prime international real estate advisory and development firm presenting curated residential collections, bespoke architectural finishes, and private capital opportunities across global financial capitals.',
    url: 'https://www.apexpacificholdings.com/',
    siteName: 'Apex Pacific Holdings',
    images: [
      {
        url: '/opengraph-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Apex Pacific Holdings — Prime International Real Estate & Investment',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Apex Pacific Holdings | Real Estate & Investment',
    description:
      'Apex Pacific Holdings is an ultra-prime international real estate advisory and development firm presenting curated residential collections, bespoke architectural finishes, and private capital opportunities.',
    images: ['/opengraph-image.jpg'],
  },
}

export default async function Home() {
  const [homepage, services, countries] = await Promise.all([
    db.homepageContent.findFirst().catch(() => null),
    db.serviceCategory.findMany({
      where: { isPublished: true },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, slug: true, name: true, subtitle: true, image: true, videoUrl: true },
    }).catch(() => []),
    db.country.findMany({
      where: { isPublished: true },
      orderBy: { displayOrder: 'asc' },
      include: { collectionMedia: true },
    }).catch(() => []),
  ])

  const initialServices = services.map((s) => ({ id: s.id, slug: s.slug, name: s.name }))
  const initialCountries = countries.map((c) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName }))

  const orgSchema = getOrganizationSchema()
  const websiteSchema = getWebSiteSchema()
  const faqSchema = getFAQSchema([
    {
      question: 'What real estate advisory services does Apex Pacific Holdings provide?',
      answer:
        'Apex Pacific Holdings specializes in institutional-grade ultra-luxury real estate acquisitions, bespoke architectural developments, and private capital advisory for UHNWIs, family offices, and private investors across Dubai, Bangkok, Langkawi, Sydney, and Tbilisi.',
    },
    {
      question: 'How do private confidential acquisitions work with Apex Pacific Holdings?',
      answer:
        'All client engagements operate under strict non-disclosure agreements (NDAs). Clients receive curated private dossiers, direct partner representation, off-market access, and end-to-end legal and financial transaction structuring.',
    },
    {
      question: 'In which global cities does Apex Pacific Holdings represent luxury residences?',
      answer:
        'Our active residential portfolio covers premier addresses in Dubai (Palm Jumeirah, Downtown Dubai, Dubai Hills), Bangkok (Chao Phraya Riverfront), Langkawi (beachfront private estates), Sydney (prime coastal enclaves), and Tbilisi (boutique luxury developments).',
    },
  ])

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <Navigation
        initialServices={initialServices}
        initialCountries={initialCountries}
        whatsappNumber={homepage?.contactWhatsappNumber || null}
      />
      <main className="bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] transition-colors">
        {/* Master Pinned Cinematic Stack (Server Component fetching dynamic DB data) */}
        <LaunchesCinematicStackServer
          initialHomepageContent={homepage}
          initialServices={services}
          initialCountries={countries}
        />

        {/* Click-to-Open Fullscreen Video Enquiry Modal */}
        <ContactSection />

        {/* Dynamic Right Corner Scroll Navigator */}
        <ScrollCornerNavigator />
      </main>
      <Footer
        initialServices={initialServices}
        initialCountries={initialCountries}
      />
    </>
  )
}

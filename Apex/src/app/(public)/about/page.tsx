import type { Metadata } from 'next'
import Link from 'next/link'
import { Navigation } from '@/components/layout/Navigation'
import { Footer } from '@/components/layout/Footer'
import { db } from '@/lib/db'
import { fetchPublishedServicesFromDb } from '@/lib/services-cms'
import { getOrganizationSchema, getBreadcrumbSchema, getFAQSchema } from '@/lib/seo'
import {
  Building2,
  ShieldCheck,
  Globe2,
  Sparkles,
  ArrowRight,
  Scale,
  CheckCircle2,
  Lock,
  Landmark,
  Network,
} from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'About Apex Pacific Holdings | International Luxury Real Estate & Advisory',
  description:
    'Apex Pacific Holdings is an institutional-grade ultra-luxury real estate development, private acquisition, and advisory firm operating centrally from India with an elite international network across Georgia, Australia, Malaysia, Thailand, and Dubai (UAE).',
  alternates: {
    canonical: '/about',
  },
  openGraph: {
    title: 'About Apex Pacific Holdings | International Luxury Real Estate & Advisory',
    description:
      'Operating centrally from India with strategic international connections across Georgia, Australia, Malaysia, Thailand, and Dubai (UAE) for UHNWIs and family offices.',
    url: 'https://www.apexpacificholdings.com/about',
    siteName: 'Apex Pacific Holdings',
    images: [
      {
        url: '/opengraph-image.jpg',
        width: 1200,
        height: 630,
        alt: 'About Apex Pacific Holdings — Global Real Estate Advisory',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Apex Pacific Holdings | International Luxury Real Estate',
    description:
      'Ultra-luxury real estate development and private advisory operating centrally from India across Georgia, Australia, Malaysia, Thailand, and Dubai (UAE).',
    images: ['/opengraph-image.jpg'],
  },
}

export default async function AboutPage() {
  const [homepage, services, countries] = await Promise.all([
    db.homepageContent.findFirst().catch(() => null),
    fetchPublishedServicesFromDb().catch(() => []),
    db.country.findMany({ where: { isPublished: true }, orderBy: { displayOrder: 'asc' } }).catch(() => []),
  ])

  const orgSchema = getOrganizationSchema()
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'About Apex Pacific Holdings', url: '/about' },
  ])

  const faqs = [
    {
      question: 'What is Apex Pacific Holdings and how does it operate?',
      answer:
        'Apex Pacific Holdings is an ultra-luxury real estate development, private acquisition, and fiduciary advisory firm operating centrally from India. We coordinate high-value acquisitions and bespoke architectural developments across premier global destinations through established international connections, direct developer partnerships, and trusted on-ground legal affiliates.',
    },
    {
      question: 'Which international countries and markets do you cover?',
      answer:
        'Our active portfolio and international representation span five core markets: Georgia, Australia, Malaysia, Thailand, and the United Arab Emirates (Dubai).',
    },
    {
      question: 'Do you have physical support offices in every country?',
      answer:
        'No. To guarantee absolute discretion, consistent fiduciary governance, and unified relationship management, all advisory operations and client mandates are handled centrally through our executive team in India, working in close coordination with vetted on-ground partners and master developers in each jurisdiction.',
    },
    {
      question: 'How does Apex Pacific Holdings handle confidential acquisitions?',
      answer:
        'All client mandates are executed under strict non-disclosure agreements (NDAs). We manage off-market sourcing, direct developer allocations, architectural due diligence, cross-border tax compliance, and private handover to protect client identity and financial privacy.',
    },
    {
      question: 'Does Apex Pacific Holdings assist with cross-border legalities and residency?',
      answer:
        'Yes. Working alongside verified legal counsel in each destination, we assist clients with cross-border investment structuring, foreign ownership compliance, and residency frameworks such as the UAE Golden Visa and Malaysia MM2H.',
    },
  ]

  const faqSchema = getFAQSchema(faqs)

  return (
    <>
      {/* Structured Data for Google and AI Search Engines */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <Navigation
        initialServices={services.map((s) => ({ id: s.id, slug: s.slug, name: s.title }))}
        initialCountries={countries.map((c) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName }))}
        whatsappNumber={homepage?.contactWhatsappNumber || null}
      />

      <main className="min-h-screen bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] transition-colors pt-28 pb-20 selection:bg-[#7DD3FC]/20 dark:selection:bg-[#FFFFFF]/25">
        {/* =========================================================================
            HERO HEADER — INSTITUTIONAL STATEMENT
        ========================================================================= */}
        <section className="relative px-4 sm:px-8 max-w-6xl mx-auto pt-8 pb-16 border-b border-black/10 dark:border-[rgba(184,199,230,0.12)]">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-8 h-px bg-[#7DD3FC] dark:bg-[#FFFFFF]" />
            <span className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.25em] text-[#0B1325] dark:text-[#B8C7E6] font-semibold">
              Institutional Profile &amp; Corporate Dossier
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-tight max-w-4xl">
            Apex Pacific Holdings
          </h1>

          <p className="font-sans text-base sm:text-xl font-light leading-relaxed max-w-3xl text-neutral-700 dark:text-[#D3DDF2] mb-8">
            An institutional-grade ultra-luxury real estate development, private acquisition, and fiduciary advisory practice. 
            Operating centrally from India and connecting ultra-high-net-worth individuals and family offices with iconic 
            architectural properties across Georgia, Australia, Malaysia, Thailand, and Dubai (UAE) through established 
            international connections.
          </p>

          {/* Quick Fact Sheet Pill Bar (Heavily crawled by AI models) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-black/5 dark:border-[rgba(184,199,230,0.12)]">
            <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-[rgba(184,199,230,0.06)] border border-black/5 dark:border-[rgba(184,199,230,0.12)]">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-neutral-500 dark:text-[#A8B8DA] mb-1">Corporate Entity</span>
              <strong className="text-xs sm:text-sm font-medium">Apex Pacific Holdings</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-[rgba(184,199,230,0.06)] border border-black/5 dark:border-[rgba(184,199,230,0.12)]">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-neutral-500 dark:text-[#A8B8DA] mb-1">Central Operations</span>
              <strong className="text-xs sm:text-sm font-medium">India (Centralized Hub)</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-[rgba(184,199,230,0.06)] border border-black/5 dark:border-[rgba(184,199,230,0.12)]">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-neutral-500 dark:text-[#A8B8DA] mb-1">Global Reach</span>
              <strong className="text-xs sm:text-sm font-medium">5 International Markets</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-black/[0.02] dark:bg-[rgba(184,199,230,0.06)] border border-black/5 dark:border-[rgba(184,199,230,0.12)]">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-neutral-500 dark:text-[#A8B8DA] mb-1">Mandate</span>
              <strong className="text-xs sm:text-sm font-medium">UHNWI &amp; Family Offices</strong>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 1: CORPORATE MANDATE & OPERATING MODEL
        ========================================================================= */}
        <section className="px-4 sm:px-8 max-w-6xl mx-auto py-16 border-b border-black/10 dark:border-[rgba(184,199,230,0.12)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              <div className="sticky top-24">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">01. Overview</span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-4">
                  The Institutional Mandate
                </h2>
                <p className="font-sans text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] leading-relaxed">
                  Centralized fiduciary governance paired with strategic international connections across premier global luxury markets.
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-6 text-sm sm:text-base font-light leading-relaxed text-neutral-700 dark:text-[#D3DDF2]">
              <p>
                <strong>Apex Pacific Holdings</strong> operates as a private advisory and bespoke real estate development practice 
                headquartered in India. Rather than maintaining fragmented local broker branches, we operate a centralized fiduciary model: 
                our executive team manages every client relationship directly from India while mobilizing vetted on-ground developer 
                partnerships, legal counsel, and private institutional networks across our international markets.
              </p>
              <p>
                This streamlined model provides our clients with absolute discretion, unified accountability, and direct access to 
                off-market opportunities without retail intermediary markups. Every acquisition mandate is managed end-to-end—from initial 
                architectural diligence to cross-border conveyancing and title handover.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                <div className="p-4 rounded-xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
                  <Network className="w-5 h-5 text-[#7DD3FC] dark:text-[#B8C7E6] mb-2" />
                  <h3 className="font-serif font-bold text-sm mb-1">Vetted International Network</h3>
                  <p className="text-xs text-neutral-500 dark:text-[#8A9BBE] leading-relaxed">
                    Direct developer alliances and trusted on-ground connections across Georgia, Australia, Malaysia, Thailand, and Dubai (UAE).
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
                  <Lock className="w-5 h-5 text-[#7DD3FC] dark:text-[#B8C7E6] mb-2" />
                  <h3 className="font-serif font-bold text-sm mb-1">Strict Confidentiality Protocols</h3>
                  <p className="text-xs text-neutral-500 dark:text-[#8A9BBE] leading-relaxed">
                    Centralized privacy governance, non-disclosure compliance, and discrete off-market transaction handling.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 2: INTERNATIONAL REACH & STRATEGIC DESTINATIONS
        ========================================================================= */}
        <section className="px-4 sm:px-8 max-w-6xl mx-auto py-16 border-b border-black/10 dark:border-[rgba(184,199,230,0.12)]">
          <div className="mb-12">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">02. Geographic Reach</span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-3">
              Strategic International Markets
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] max-w-2xl">
              Operating centrally from India, we represent and facilitate private real estate acquisitions across five international destinations through established partnerships:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Dubai, UAE */}
            <div className="p-5 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#7DD3FC] dark:text-[#B8C7E6]">United Arab Emirates</span>
                <Landmark className="w-4 h-4 text-neutral-400 dark:text-[#A8B8DA]" />
              </div>
              <h3 className="font-serif text-lg font-bold mb-2">Dubai &amp; UAE</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed mb-4">
                Curating prime waterfront estates, landmark penthouses, and private villas across Palm Jumeirah, Downtown Dubai, 
                and Dubai Hills. Direct developer allocations and UAE Golden Visa advisory coordination.
              </p>
              <Link href="/collection/dubai" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider">
                <span>View UAE Portfolio</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            {/* Australia */}
            <div className="p-5 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#7DD3FC] dark:text-[#B8C7E6]">Australia</span>
                <Sparkles className="w-4 h-4 text-neutral-400 dark:text-[#A8B8DA]" />
              </div>
              <h3 className="font-serif text-lg font-bold mb-2">Australia</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed mb-4">
                Access to bespoke architectural residences, prime coastal properties, and luxury harbor landmarks across Sydney and 
                leading Australian lifestyle enclaves. FIRB compliance coordination.
              </p>
              <Link href="/collection/australia" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider">
                <span>View Australia Portfolio</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            {/* Malaysia */}
            <div className="p-5 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#7DD3FC] dark:text-[#B8C7E6]">Malaysia</span>
                <Globe2 className="w-4 h-4 text-neutral-400 dark:text-[#A8B8DA]" />
              </div>
              <h3 className="font-serif text-lg font-bold mb-2">Malaysia</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed mb-4">
                Exclusive beachfront sanctuaries, tropical private island estates in Langkawi, and high-specification residences. 
                MM2H residency structuring and foreign ownership coordination.
              </p>
              <Link href="/collection/malaysia" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider">
                <span>View Malaysia Portfolio</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            {/* Thailand */}
            <div className="p-5 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#7DD3FC] dark:text-[#B8C7E6]">Thailand</span>
                <Building2 className="w-4 h-4 text-neutral-400 dark:text-[#A8B8DA]" />
              </div>
              <h3 className="font-serif text-lg font-bold mb-2">Thailand</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed mb-4">
                Branded residences and prime riverfront developments along Bangkok's Chao Phraya corridor, plus luxury resort 
                estates in Phuket and Samui. Foreign quota structuring and private acquisitions.
              </p>
              <Link href="/collection/thailand" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider">
                <span>View Thailand Portfolio</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            {/* Georgia */}
            <div className="p-5 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#7DD3FC] dark:text-[#B8C7E6]">Georgia</span>
                <Scale className="w-4 h-4 text-neutral-400 dark:text-[#A8B8DA]" />
              </div>
              <h3 className="font-serif text-lg font-bold mb-2">Georgia</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed mb-4">
                Curated boutique residences, Black Sea coastal properties in Batumi, and alpine estates in Tbilisi. Strategic 
                investor positioning within favorable tax and business frameworks.
              </p>
              <Link href="/collection/georgia" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider">
                <span>View Georgia Portfolio</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            {/* Institutional Operations */}
            <div className="p-5 rounded-2xl border border-[#7DD3FC]/30 dark:border-[rgba(184,199,230,0.35)] bg-sky-500/[0.03] dark:bg-[rgba(184,199,230,0.04)]">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#7DD3FC] dark:text-[#B8C7E6]">Central Operations</span>
                <ShieldCheck className="w-4 h-4 text-[#7DD3FC] dark:text-[#B8C7E6]" />
              </div>
              <h3 className="font-serif text-lg font-bold mb-2">Centralized Advisory (India)</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed mb-4">
                Direct portfolio curation, confidential mandate execution, and global client advisory handled centrally with unified quality standards.
              </p>
              <Link href="/services" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider">
                <span>Explore All Services</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 3: THE ACQUISITION METHODOLOGY
        ========================================================================= */}
        <section className="px-4 sm:px-8 max-w-6xl mx-auto py-16 border-b border-black/10 dark:border-[rgba(184,199,230,0.12)]">
          <div className="mb-10">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">03. Methodology</span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-3">
              The Four-Stage Private Acquisition Lifecycle
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] max-w-2xl">
              Every mandate follows a unified institutional workflow orchestrated from our central advisory hub in India:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-5 rounded-xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <span className="font-mono text-xl font-bold text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">01</span>
              <h3 className="font-serif font-bold text-base mb-2">Mandate &amp; NDA</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed">
                Centralized definition of investment goals, geographic criteria, privacy guidelines, and bilateral non-disclosure agreements.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <span className="font-mono text-xl font-bold text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">02</span>
              <h3 className="font-serif font-bold text-base mb-2">Global Network Sourcing</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed">
                Direct engagement with master developers and private sellers through our established international network in target countries.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <span className="font-mono text-xl font-bold text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">03</span>
              <h3 className="font-serif font-bold text-base mb-2">Cross-Border Diligence</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed">
                Coordinated legal title verification, structural appraisal, and regulatory compliance alongside qualified on-ground counsel.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <span className="font-mono text-xl font-bold text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">04</span>
              <h3 className="font-serif font-bold text-base mb-2">Private Handover</h3>
              <p className="text-xs text-neutral-600 dark:text-[#A8B8DA] leading-relaxed">
                Escrow management, sovereign conveyance, key handover, bespoke interior curation, and ongoing asset management support.
              </p>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 4: FREQUENTLY ASKED QUESTIONS (FAQ SCHEMA BACKED)
        ========================================================================= */}
        <section className="px-4 sm:px-8 max-w-4xl mx-auto py-16">
          <div className="text-center mb-10">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7DD3FC] dark:text-[#B8C7E6] block mb-2">04. Transparency</span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-3">
              Frequently Addressed Inquiries
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA]">
              Clear institutional answers regarding corporate governance, operational structure, and international acquisitions.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="p-5 rounded-xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]"
              >
                <h3 className="font-serif font-bold text-sm sm:text-base mb-2 text-[#0B1325] dark:text-[#FFFFFF]">
                  {faq.question}
                </h3>
                <p className="font-sans text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] leading-relaxed font-light">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>

          {/* Action CTA */}
          <div className="mt-12 text-center p-8 rounded-2xl border border-sky-400/20 dark:border-[rgba(184,199,230,0.25)] bg-sky-500/[0.03] dark:bg-[rgba(184,199,230,0.04)]">
            <h3 className="font-serif text-xl sm:text-2xl font-bold mb-2">Initiate a Confidential Dialogue</h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] max-w-lg mx-auto mb-6">
              Connect directly with our senior leadership in India for private dossiers, discrete international acquisitions, or portfolio consultation.
            </p>
            <Link
              href="/#contact"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-mono text-xs uppercase tracking-widest bg-[#0B1325] text-white dark:bg-[#0B1838] dark:text-[#FFFFFF] hover:opacity-90 transition-opacity font-semibold"
            >
              <span>Connect with Private Advisory</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  )
}

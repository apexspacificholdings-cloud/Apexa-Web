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
  title: 'About Apex Pacific Holdings | Global Real Estate Investment & Advisory',
  description:
    'Founded in 2019 in Bangalore and headquartered in Downtown Dubai, UAE, Apex Pacific Holdings operates across 6 countries (UAE, Thailand, Malaysia, Georgia, Australia, and India) with ₹200–250 Cr ($24–30M USD) in transacted property volume.',
  alternates: {
    canonical: '/about',
  },
  openGraph: {
    title: 'About Apex Pacific Holdings | Global Real Estate Investment & Advisory',
    description:
      'Global Headquarters in Dubai, UAE, with registered corporate entities across UAE, Thailand, Malaysia, Georgia, Australia, and India.',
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
    title: 'About Apex Pacific Holdings | Global Real Estate Investment',
    description:
      'Headquartered in Downtown Dubai, UAE, with registered corporate entities across UAE, Thailand, Malaysia, Georgia, Australia, and India.',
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
      question: 'What is Apex Pacific Holdings and where is it based?',
      answer:
        'Apex Pacific Holdings is a registered international real estate investment, acquisition, and brokerage firm. Founded in 2019 in Bangalore (Bengaluru), India, we expanded globally and established our Global Headquarters in Downtown Dubai, UAE, with registered corporate entities across six countries: UAE, Thailand, Malaysia, Georgia, Australia, and India.',
    },
    {
      question: 'Which international countries and asset classes do you cover?',
      answer:
        'We operate across six countries — UAE (Dubai & Abu Dhabi), Thailand (Bangkok, Phuket, Pattaya), Malaysia (Kuala Lumpur, Penang, Johor), Georgia (Tbilisi, Batumi), Australia (Melbourne, Sydney, Brisbane), and India (Bangalore) — covering Land & Plots, Residential Apartments & Condominiums, and Commercial Properties.',
    },
    {
      question: 'What is the total transaction volume of Apex Pacific Holdings?',
      answer:
        'Since our founding in 2019, Apex Pacific Holdings has bought, sold, and transacted properties worth ₹200–250 Crores (approx. $24–30 Million USD) across our six operating nations.',
    },
    {
      question: 'Can a foreign investor legally buy property or land in your markets?',
      answer:
        'Ownership rules vary by jurisdiction: Georgia permits foreign citizens to own non-agricultural and commercial freehold land; UAE (Dubai) permits freehold apartments, commercial units, and designated land parcels; Australia operates under FIRB guidelines; Malaysia permits freehold purchases above state thresholds; Thailand allows 100% foreign freehold condominium quota units; and India complies with FEMA and RERA.',
    },
    {
      question: 'What is the minimum investment required to invest with Apex Pacific Holdings?',
      answer:
        'Typical starting thresholds vary by country: Georgia around ₹35–40 Lakhs ($42k USD), India (Bangalore) around ₹50–75 Lakhs, Thailand around ₹60–80 Lakhs ($75k USD), Malaysia around ₹1–1.2 Cr ($120k USD), UAE (Dubai) around ₹1.5 Cr ($180k USD), and Australia around ₹2.5 Cr ($300k+ USD). Co-investment syndicates start from ₹20 Lakhs.',
    },
    {
      question: 'Can buying property through Apex Pacific Holdings lead to residency or visas?',
      answer:
        'Yes, subject to current government regulations. In the UAE, qualifying property purchases above AED 750,000 may be eligible for a 2-year residency visa and AED 2 Million+ for the 10-year Golden Visa. Malaysia aligns with MM2H, Georgia offers temporary residency pathways for investments over $100,000 USD, and Thailand offers LTR and Elite visa pathways.',
    },
    {
      question: 'How does Apex ensure transparent and secure transactions?',
      answer:
        'Every transaction follows our 4-step process — Consult & Curate, Legal Due Diligence (title deeds, encumbrance certificates, zoning), Secure Regulated Banking & Escrow (including DLD escrow in Dubai), and Post-Sale Management & Exit — with upfront tax and fee breakdowns.',
    },
    {
      question: 'How can investors verify Apex Pacific Holdings registrations?',
      answer:
        'Our regional entities are formally registered with corporate authorities in their respective jurisdictions: Dubai Economy & Tourism (UAE), MCA (India), ASIC (Australia), SSM (Malaysia), Department of Business Development (Thailand), and NAPR (Georgia). Registration details are provided with every offering.',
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

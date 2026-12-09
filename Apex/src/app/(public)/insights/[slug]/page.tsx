import React from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Navigation } from '@/components/layout/Navigation'
import { Footer } from '@/components/layout/Footer'
import { db } from '@/lib/db'
import { fetchPublishedServicesFromDb } from '@/lib/services-cms'
import { getBreadcrumbSchema, getFAQSchema } from '@/lib/seo'
import { ensureInsightArticleTableExists, getInsightArticleBySlug } from '@/lib/insights-db'
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Calendar,
  Share2,
  ShieldCheck,
  Building2,
  HelpCircle,
  Sparkles,
} from 'lucide-react'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  await ensureInsightArticleTableExists()
  const { slug } = await params

  let article: any = null
  try {
    article = await getInsightArticleBySlug(slug)
  } catch {}

  if (!article || !article.isPublished) {
    return {
      title: 'Publication Not Found | Apex Pacific Holdings',
    }
  }

  const title = article.metaTitle || article.title
  const description = article.metaDescription || article.excerpt
  const canonicalUrl = `/insights/${slug}`
  const coverImg = article.coverImageUrl || '/opengraph-image.jpg'

  return {
    title: `${title} | Apex Pacific Holdings Insights`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: `https://www.apexpacificholdings.com${canonicalUrl}`,
      siteName: 'Apex Pacific Holdings',
      images: [
        {
          url: coverImg,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      type: 'article',
      publishedTime: article.publishedAt ? new Date(article.publishedAt).toISOString() : undefined,
      authors: [article.authorName || 'Apex Pacific Advisory'],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [coverImg],
    },
  }
}

export default async function InsightArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  await ensureInsightArticleTableExists()
  const { slug } = await params

  const [homepage, services, countries, article] = await Promise.all([
    db.homepageContent.findFirst().catch(() => null),
    fetchPublishedServicesFromDb().catch(() => []),
    db.country.findMany({ where: { isPublished: true }, orderBy: { displayOrder: 'asc' } }).catch(() => []),
    getInsightArticleBySlug(slug).catch(() => null),
  ])

  if (!article || !article.isPublished) {
    notFound()
  }

  const articleUrl = `https://www.apexpacificholdings.com/insights/${article.slug}`
  const coverImg = article.coverImageUrl || 'https://www.apexpacificholdings.com/opengraph-image.jpg'

  // Schemas
  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    headline: article.title,
    description: article.excerpt,
    image: [coverImg],
    datePublished: article.publishedAt
      ? new Date(article.publishedAt).toISOString()
      : new Date().toISOString(),
    dateModified: article.updatedAt
      ? new Date(article.updatedAt).toISOString()
      : new Date().toISOString(),
    author: {
      '@type': 'Organization',
      name: article.authorName || 'Apex Pacific Holdings',
      url: 'https://www.apexpacificholdings.com',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Apex Pacific Holdings',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.apexpacificholdings.com/icon.svg',
      },
    },
  }

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Insights', url: '/insights' },
    { name: article.title, url: `/insights/${article.slug}` },
  ])

  const faqs = Array.isArray(article.faqs) ? article.faqs : []
  const faqSchema = faqs.length > 0 ? getFAQSchema(faqs) : null

  // Parse inline **bold** markdown cleanly
  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g)
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-[#0B1325] dark:text-[#FFFFFF]">
            {part.slice(2, -2)}
          </strong>
        )
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>
    })
  }

  // Render markdown text lines simply and cleanly into headings, lists, paragraphs
  const renderContent = (rawText: string) => {
    const paragraphs = rawText.split(/\r?\n\r?\n/).filter(Boolean)

    return paragraphs.map((block, i) => {
      const trimmed = block.trim()

      if (trimmed === '---' || trimmed === '***') {
        return <hr key={i} className="my-8 border-black/10 dark:border-[rgba(184,199,230,0.12)]" />
      }
      if (trimmed.startsWith('### ')) {
        return (
          <h3 key={i} className="font-serif text-lg sm:text-xl font-bold mt-8 mb-3 text-[#0B1325] dark:text-[#FFFFFF]">
            {renderInline(trimmed.replace('### ', ''))}
          </h3>
        )
      }
      if (trimmed.startsWith('## ')) {
        return (
          <h2 key={i} className="font-serif text-xl sm:text-2xl font-bold mt-10 mb-4 text-[#0B1325] dark:text-[#B8C7E6] border-b border-black/10 dark:border-[rgba(184,199,230,0.12)] pb-2">
            {renderInline(trimmed.replace('## ', ''))}
          </h2>
        )
      }
      if (trimmed.startsWith('# ')) {
        return (
          <h1 key={i} className="font-serif text-2xl sm:text-3xl font-bold mt-10 mb-4 text-[#0B1325] dark:text-[#FFFFFF]">
            {renderInline(trimmed.replace('# ', ''))}
          </h1>
        )
      }
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        const items = trimmed.split(/\r?\n/).filter(Boolean)
        return (
          <ul key={i} className="space-y-2 my-4 list-disc pl-5 text-[#1E293B] dark:text-[#D3DDF2] text-sm sm:text-base font-normal dark:font-light">
            {items.map((it, j) => (
              <li key={j} className="leading-relaxed">
                {renderInline(it.replace(/^[-*]\s+/, ''))}
              </li>
            ))}
          </ul>
        )
      }
      if (/^\d+\.\s/.test(trimmed)) {
        const items = trimmed.split(/\r?\n/).filter(Boolean)
        return (
          <ol key={i} className="space-y-2 my-4 list-decimal pl-5 text-[#1E293B] dark:text-[#D3DDF2] text-sm sm:text-base font-normal dark:font-light">
            {items.map((it, j) => (
              <li key={j} className="leading-relaxed">
                {renderInline(it.replace(/^\d+\.\s+/, ''))}
              </li>
            ))}
          </ol>
        )
      }
      if (trimmed.startsWith('> ')) {
        return (
          <blockquote
            key={i}
            className="my-6 p-4 rounded-xl border-l-4 border-[#0284C7] dark:border-[#B8C7E6] bg-sky-500/[0.06] dark:bg-[rgba(184,199,230,0.10)] text-[#0B1325] dark:text-[#D3DDF2] italic text-sm leading-relaxed"
          >
            {renderInline(trimmed.replace(/^>\s+/, ''))}
          </blockquote>
        )
      }

      return (
        <p key={i} className="font-sans text-sm sm:text-base font-normal dark:font-light leading-relaxed text-[#1E293B] dark:text-[#D3DDF2] my-4">
          {renderInline(trimmed)}
        </p>
      )
    })
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}

      <Navigation
        initialServices={services.map((s) => ({ id: s.id, slug: s.slug, name: s.title }))}
        initialCountries={countries.map((c) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName }))}
        whatsappNumber={homepage?.contactWhatsappNumber || null}
      />

      <main className="min-h-screen bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] transition-colors pt-28 pb-24 selection:bg-[#7DD3FC]/20 dark:selection:bg-[#FFFFFF]/25">
        <article className="max-w-4xl mx-auto px-4 sm:px-8">
          {/* Back Button & Category */}
          <div className="flex items-center justify-between mb-8 pb-4 border-b border-black/10 dark:border-[rgba(184,199,230,0.12)]">
            <Link
              href="/insights"
              className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-neutral-500 dark:text-[#A8B8DA] hover:text-[#7DD3FC] dark:hover:text-[#B8C7E6] transition-colors"
            >
              <ArrowLeft size={14} />
              <span>All Insights &amp; Research</span>
            </Link>

            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-widest bg-sky-500/10 dark:bg-[rgba(184,199,230,0.12)] text-[#7DD3FC] dark:text-[#B8C7E6] border border-sky-500/20 dark:border-[rgba(184,199,230,0.40)] font-semibold">
              {article.category}
            </span>
          </div>

          {/* Headline */}
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-6 leading-tight">
            {article.title}
          </h1>

          {/* Lead Abstract / Excerpt */}
          <p className="font-sans text-base sm:text-lg font-normal dark:font-light leading-relaxed text-[#1E293B] dark:text-[#D3DDF2] mb-8 border-l-2 border-[#0284C7] dark:border-[#B8C7E6] pl-4 italic">
            {article.excerpt}
          </p>

          {/* Author & Meta Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-black/10 dark:border-[rgba(184,199,230,0.12)] mb-10 text-xs text-neutral-600 dark:text-[#A8B8DA] font-mono">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#0B1325]/5 dark:bg-[rgba(184,199,230,0.12)] border border-black/10 dark:border-[rgba(184,199,230,0.12)] flex items-center justify-center font-serif text-sm font-bold text-[#0B1325] dark:text-[#B8C7E6]">
                AP
              </div>
              <div>
                <span className="block font-medium text-[#0B1325] dark:text-[#D3DDF2] font-sans">{article.authorName}</span>
                <span className="block text-[11px] text-neutral-600 dark:text-[#A8B8DA]">
                  {article.authorRole || 'Senior Advisory Partner'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4 text-[11px]">
              <span className="flex items-center gap-1">
                <Calendar size={13} />
                <span>
                  {new Date(article.publishedAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </span>
              <span className="flex items-center gap-1">
                <Clock size={13} />
                <span>{article.readTime || '6 min read'}</span>
              </span>
            </div>
          </div>

          {/* Cover Hero Image */}
          {article.coverImageUrl && (
            <div className="rounded-2xl overflow-hidden aspect-video mb-12 bg-neutral-900 dark:bg-[#071230] border border-black/10 dark:border-[rgba(184,199,230,0.12)] shadow-2xl">
              <img src={article.coverImageUrl} alt={article.title} className="w-full h-full object-cover" />
            </div>
          )}

          {/* Article Main Body */}
          <div className="max-w-none text-[#1E293B] dark:text-[#D3DDF2] font-sans leading-relaxed">
            {renderContent(article.content)}
          </div>

          {/* FAQ Rich Result Section */}
          {faqs.length > 0 && (
            <div className="mt-16 pt-12 border-t border-black/10 dark:border-[rgba(184,199,230,0.12)]">
              <div className="flex items-center gap-2 mb-6">
                <HelpCircle className="w-5 h-5 text-[#7DD3FC] dark:text-[#B8C7E6]" />
                <h2 className="font-serif text-2xl font-bold">Frequently Asked Questions</h2>
              </div>

              <div className="space-y-4">
                {faqs.map((faq: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-5 rounded-2xl border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]"
                  >
                    <h3 className="font-serif font-bold text-sm sm:text-base mb-2 text-[#0B1325] dark:text-[#FFFFFF]">
                      {faq.question}
                    </h3>
                    <p className="font-sans text-xs sm:text-sm font-light text-neutral-600 dark:text-[#A8B8DA] leading-relaxed">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Fiduciary / Consultation Box */}
          <div className="mt-16 p-8 rounded-3xl border border-sky-500/20 dark:border-[rgba(184,199,230,0.25)] bg-sky-500/[0.03] dark:bg-[rgba(184,199,230,0.04)] text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#7DD3FC] dark:text-[#B8C7E6] font-semibold block mb-2">
              Private Client Advisory · India &amp; Global Desks
            </span>
            <h3 className="font-serif text-2xl font-bold mb-3">
              Consult on Your Multi-Jurisdiction Portfolio
            </h3>
            <p className="font-sans text-xs sm:text-sm text-neutral-600 dark:text-[#D3DDF2] max-w-lg mx-auto mb-6 font-light leading-relaxed">
              Connect directly with our senior acquisition partners in India for bespoke investment dossiers, 
              off-market allocations, or cross-border conveyancing.
            </p>
            <Link
              href="/#contact"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-mono text-xs uppercase tracking-widest bg-[#0B1325] text-white dark:bg-[#0B1838] dark:text-[#FFFFFF] hover:opacity-90 transition-opacity font-semibold"
            >
              <span>Initiate Confidential Discussion</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </article>
      </main>

      <Footer />
    </>
  )
}

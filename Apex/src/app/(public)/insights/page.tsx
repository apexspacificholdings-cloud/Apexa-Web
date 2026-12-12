import type { Metadata } from 'next'
import Link from 'next/link'
import { Navigation } from '@/components/layout/Navigation'
import { Footer } from '@/components/layout/Footer'
import { db } from '@/lib/db'
import { fetchPublishedServicesFromDb } from '@/lib/services-cms'
import { getBreadcrumbSchema } from '@/lib/seo'
import { ensureInsightArticleTableExists, getPublishedArticles } from '@/lib/insights-db'
import {
  BookOpen,
  ArrowRight,
  Clock,
  Calendar,
  Sparkles,
  ChevronRight,
} from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Insights & Market Research | Apex Pacific Holdings',
  description:
    'Institutional research, foreign investment guides, cross-border tax frameworks, and luxury property market analysis across Dubai, Australia, Malaysia, Thailand, and Georgia.',
  alternates: {
    canonical: '/insights',
  },
  openGraph: {
    title: 'Insights & Market Research | Apex Pacific Holdings',
    description:
      'Institutional research, foreign investment guides, cross-border tax frameworks, and luxury property market analysis across Dubai, Australia, Malaysia, Thailand, and Georgia.',
    url: 'https://www.apexpacificholdings.com/insights',
    siteName: 'Apex Pacific Holdings',
    images: [
      {
        url: '/opengraph-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Apex Pacific Holdings Insights',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Insights & Market Research | Apex Pacific Holdings',
    description:
      'Institutional research, foreign investment guides, cross-border tax frameworks, and luxury property market analysis across Dubai, Australia, Malaysia, Thailand, and Georgia.',
    images: ['/opengraph-image.jpg'],
  },
}

export default async function InsightsPage() {
  await ensureInsightArticleTableExists()

  const [homepage, services, countries, articles] = await Promise.all([
    db.homepageContent.findFirst().catch(() => null),
    fetchPublishedServicesFromDb().catch(() => []),
    db.country.findMany({ where: { isPublished: true }, orderBy: { displayOrder: 'asc' } }).catch(() => []),
    getPublishedArticles().catch(() => []),
  ])

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Insights & Research', url: '/insights' },
  ])

  const featuredArticle = articles.find((a: any) => a.isFeatured) || articles[0]
  const remainingArticles = featuredArticle
    ? articles.filter((a: any) => a.id !== featuredArticle.id)
    : articles

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <Navigation
        initialServices={services.map((s) => ({ id: s.id, slug: s.slug, name: s.title }))}
        initialCountries={countries.map((c) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName }))}
        whatsappNumber={homepage?.contactWhatsappNumber || null}
      />

      <main className="min-h-screen bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] transition-colors pt-28 pb-24 selection:bg-[#7DD3FC]/20 dark:selection:bg-[#FFFFFF]/25">
        {/* =========================================================================
            HEADER STATEMENT
        ========================================================================= */}
        <section className="px-4 sm:px-8 max-w-6xl mx-auto pt-8 pb-12 border-b border-black/10 dark:border-[rgba(184,199,230,0.12)]">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-8 h-px bg-[#7DD3FC] dark:bg-[#FFFFFF]" />
            <span className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.25em] text-[#0B1325] dark:text-[#B8C7E6] font-semibold">
              Research &amp; Market Intelligence
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-tight max-w-4xl">
            Editorial &amp; Insights
          </h1>

          <p className="font-sans text-base sm:text-lg font-light leading-relaxed max-w-3xl text-neutral-700 dark:text-[#D3DDF2]">
            Institutional commentary, foreign investor acquisition manuals, and multi-jurisdiction market analysis. 
            Published directly from our private advisory desk in India for global UHNWIs and family offices.
          </p>
        </section>

        {/* =========================================================================
            ARTICLES CONTAINER (DATA-DRIVEN FROM DATABASE)
        ========================================================================= */}
        <section className="px-4 sm:px-8 max-w-6xl mx-auto pt-12">
          {articles.length === 0 ? (
            /* Empty State */
            <div className="py-24 text-center border border-dashed border-black/10 dark:border-[rgba(184,199,230,0.12)] rounded-2xl bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)]">
              <BookOpen className="w-12 h-12 text-neutral-400 dark:text-[#A8B8DA] mx-auto mb-4 opacity-50" />
              <h2 className="font-serif text-xl sm:text-2xl font-bold mb-2">
                Dossiers in Preparation
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-[#A8B8DA] max-w-md mx-auto mb-6 leading-relaxed">
                Our private advisory partners are finalizing comprehensive foreign acquisition dossiers and market intelligence reports.
              </p>
              <Link
                href="/collection"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-mono text-xs uppercase tracking-widest bg-[#0B1325] text-white dark:bg-[#0B1838] dark:text-[#FFFFFF] hover:opacity-90 transition-opacity"
              >
                <span>Explore Property Portfolio</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="space-y-12">
              {/* Featured Pillar Article */}
              {featuredArticle && (
                <article className="group relative rounded-3xl overflow-hidden border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.02] dark:bg-[rgba(184,199,230,0.06)] hover:border-[#7DD3FC]/40 dark:hover:border-[rgba(255,255,255,0.45)]/40 transition-all">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch">
                    {featuredArticle.coverImageUrl && (
                      <div className="lg:col-span-7 relative min-h-[260px] sm:min-h-[360px] overflow-hidden bg-neutral-900 dark:bg-[#071230]">
                        <img
                          src={featuredArticle.coverImageUrl}
                          alt={featuredArticle.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                        <div className="absolute top-4 left-4">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-widest bg-[#0B1325]/90 dark:bg-[#020617]/80 text-white dark:text-[#FFFFFF] backdrop-blur-md border border-white/10 dark:border-[rgba(184,199,230,0.22)] font-semibold">
                            <Sparkles size={11} className="text-[#7DD3FC] dark:text-[#B8C7E6]" />
                            <span>Featured Dossier</span>
                          </span>
                        </div>
                      </div>
                    )}

                    <div
                      className={`p-6 sm:p-10 flex flex-col justify-between ${
                        featuredArticle.coverImageUrl ? 'lg:col-span-5' : 'lg:col-span-12'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-3 mb-4">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7DD3FC] dark:text-[#B8C7E6] font-semibold">
                            {featuredArticle.category}
                          </span>
                          <span className="text-neutral-400 dark:text-[#8A9BBE]">·</span>
                          <span className="font-mono text-[10px] text-neutral-500 dark:text-[#A8B8DA] flex items-center gap-1">
                            <Clock size={11} />
                            <span>{featuredArticle.readTime || '6 min read'}</span>
                          </span>
                        </div>

                        <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight mb-4 group-hover:text-[#7DD3FC] dark:group-hover:text-[#B8C7E6] transition-colors leading-tight">
                          <Link href={`/insights/${featuredArticle.slug}`}>
                            {featuredArticle.title}
                          </Link>
                        </h2>

                        <p className="font-sans text-xs sm:text-sm font-light text-neutral-600 dark:text-[#D3DDF2] leading-relaxed mb-6 line-clamp-3">
                          {featuredArticle.excerpt}
                        </p>
                      </div>

                      <div className="pt-6 border-t border-black/5 dark:border-[rgba(184,199,230,0.12)] flex items-center justify-between">
                        <div>
                          <span className="block text-xs font-medium">{featuredArticle.authorName}</span>
                          <span className="block font-mono text-[10px] text-neutral-500 dark:text-[#A8B8DA]">
                            {featuredArticle.authorRole || 'Private Advisory'}
                          </span>
                        </div>

                        <Link
                          href={`/insights/${featuredArticle.slug}`}
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider"
                        >
                          <span>Read Full Dossier</span>
                          <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              )}

              {/* Grid of Remaining Articles */}
              {remainingArticles.length > 0 && (
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-neutral-500 dark:text-[#A8B8DA] mb-6">
                    Recent Publications &amp; Analysis
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {remainingArticles.map((article: any) => (
                      <article
                        key={article.id}
                        className="group flex flex-col justify-between rounded-2xl overflow-hidden border border-black/10 dark:border-[rgba(184,199,230,0.12)] bg-black/[0.01] dark:bg-[rgba(184,199,230,0.06)] hover:border-[#7DD3FC]/30 dark:hover:border-[rgba(255,255,255,0.45)]/30 transition-all p-5"
                      >
                        <div>
                          {article.coverImageUrl && (
                            <div className="rounded-xl overflow-hidden aspect-video mb-4 bg-neutral-900 dark:bg-[#071230] relative">
                              <img
                                src={article.coverImageUrl}
                                alt={article.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            </div>
                          )}

                          <div className="flex items-center gap-2 mb-2.5">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#7DD3FC] dark:text-[#B8C7E6] font-semibold">
                              {article.category}
                            </span>
                            <span className="text-neutral-400 dark:text-[#8A9BBE]">·</span>
                            <span className="font-mono text-[10px] text-neutral-500 dark:text-[#A8B8DA]">
                              {article.readTime || '5 min read'}
                            </span>
                          </div>

                          <h4 className="font-serif text-lg font-bold mb-2 group-hover:text-[#7DD3FC] dark:group-hover:text-[#B8C7E6] transition-colors leading-snug line-clamp-2">
                            <Link href={`/insights/${article.slug}`}>
                              {article.title}
                            </Link>
                          </h4>

                          <p className="font-sans text-xs font-light text-neutral-600 dark:text-[#A8B8DA] leading-relaxed line-clamp-3 mb-4">
                            {article.excerpt}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-black/5 dark:border-[rgba(184,199,230,0.12)] flex items-center justify-between">
                          <span className="font-mono text-[10px] text-neutral-500 dark:text-[#A8B8DA]">
                            {new Date(article.publishedAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>

                          <Link
                            href={`/insights/${article.slug}`}
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#7DD3FC] dark:text-[#B8C7E6] hover:underline uppercase tracking-wider"
                          >
                            <span>Read</span>
                            <ChevronRight size={12} />
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </>
  )
}

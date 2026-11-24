import type { MetadataRoute } from 'next'
import { db } from '@/lib/db'

const BASE_URL = 'https://www.apexpacificholdings.com'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let countries: Array<{ slug: string; updatedAt: Date }> = []
  let properties: Array<{ slug: string; updatedAt: Date; country: { slug: string } | null }> = []
  let services: Array<{ slug: string; updatedAt: Date }> = []
  let articles: Array<{ slug: string; updatedAt: Date }> = []

  try {
    const [dbCountries, dbProperties, dbServices, dbArticles] = await Promise.all([
      db.country.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true },
      }),
      db.property.findMany({
        where: { isPublished: true, isPubliclyVisible: true, isArchived: false },
        select: { slug: true, updatedAt: true, country: { select: { slug: true } } },
      }),
      db.serviceCategory.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true },
      }),
      (db as any).insightArticle?.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true },
      }).catch(() => []),
    ])
    countries = dbCountries
    properties = dbProperties
    services = dbServices
    articles = dbArticles || []
  } catch (err) {
    console.error('[Sitemap] Database query failed, returning fallback static routes:', err)
  }

  const staticEntries: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
    { url: `${BASE_URL}/collection`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/services`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/launches`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/insights`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.85 },
    { url: `${BASE_URL}/contact`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/privacy-policy`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/terms`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
  ]

  const countryEntries: MetadataRoute.Sitemap = countries.map((c) => ({
    url: `${BASE_URL}/collection/${c.slug}`,
    lastModified: c.updatedAt || new Date(),
    changeFrequency: 'weekly',
    priority: 0.85,
  }))

  const propertyEntries: MetadataRoute.Sitemap = properties.map((p) => {
    const countrySlug = p.country?.slug || 'dubai'
    return {
      url: `${BASE_URL}/collection/${countrySlug}/${p.slug}`,
      lastModified: p.updatedAt || new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    }
  })

  const serviceEntries: MetadataRoute.Sitemap = services.map((s) => ({
    url: `${BASE_URL}/services/${s.slug}`,
    lastModified: s.updatedAt || new Date(),
    changeFrequency: 'monthly',
    priority: 0.75,
  }))

  const articleEntries: MetadataRoute.Sitemap = articles.map((a) => ({
    url: `${BASE_URL}/insights/${a.slug}`,
    lastModified: a.updatedAt || new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }))

  return [
    ...staticEntries,
    ...countryEntries,
    ...propertyEntries,
    ...serviceEntries,
    ...articleEntries,
  ]
}

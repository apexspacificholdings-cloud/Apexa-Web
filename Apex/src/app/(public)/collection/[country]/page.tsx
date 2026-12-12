import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { isMissingCmsExtensionError } from '@/lib/mediaAssetStore'
import { CollectionCountryClient, CountryData, CountryProjectData } from '@/components/pages/CollectionCountryClient'
import { getBreadcrumbSchema } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>
}): Promise<Metadata> {
  const { country: countrySlug } = await params
  let country: any = null
  try {
    country = await db.country.findUnique({
      where: { slug: countrySlug },
    })
  } catch {
    // Database connection error
  }

  if (!country || !country.isPublished) {
    notFound()
  }

  const titleName = country.displayName || country.name || countrySlug.toUpperCase()
  const title = country.metaTitle?.trim() || `Real Estate in ${titleName}`
  const description =
    country.metaDescription?.trim() ||
    country.description ||
    country.tagline ||
    `Explore ultra-prime luxury residential collections, architectural residences, and private capital opportunities in ${titleName} with Apex Pacific Holdings.`
  const canonicalUrl = `/collection/${countrySlug}`
  const ogImage = country.cardImage || country.heroVideoThumb || '/opengraph-image.jpg'

  return {
    title,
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
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `Prime Real Estate & Architecture in ${titleName} — Apex Pacific Holdings`,
        },
      ],
      locale: 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  }
}

export default async function CollectionCountryPage({
  params,
}: {
  params: Promise<{ country: string }>
}) {
  const { country: countrySlug } = await params
  let country: any = null

  const propertyInclude = {
    where: {
      isPublished: true,
      isPubliclyVisible: true,
      isArchived: false,
    },
    include: {
      images: { orderBy: { order: 'asc' as const } },
    },
    orderBy: { createdAt: 'desc' as const },
  }

  try {
    country = await db.country.findUnique({
      where: { slug: countrySlug },
      include: {
        collectionMedia: true,
        properties: propertyInclude,
      },
    })
  } catch (err) {
    if (isMissingCmsExtensionError(err)) {
      country = await db.country.findUnique({
        where: { slug: countrySlug },
        include: {
          properties: propertyInclude,
        },
      })
    } else {
      throw err
    }
  }

  if (!country || !country.isPublished) {
    notFound()
  }

  const resolvedCoverImage =
    country.collectionMedia?.coverImageUrl ?? country.cardImage ?? country.heroVideoThumb ?? undefined
  const resolvedHeroVideoUrl =
    country.collectionMedia?.heroVideoUrl ?? country.heroVideoUrl ?? undefined

  const displayedProjects: CountryProjectData[] = (country.properties || []).map((p: any) => ({
    id: p.id,
    title: p.name,
    type: p.type || '',
    city: p.cityName || country.name,
    beds: p.beds ? (p.beds.toLowerCase().includes('bed') ? p.beds : `${p.beds} Bedrooms`) : '',
    baths: p.baths ? (p.baths.toLowerCase().includes('bath') ? p.baths : `${p.baths} Baths`) : undefined,
    area: p.area || undefined,
    price: p.price || undefined,
    description: p.description || p.shortDescription || p.tagline || '',
    shortDescription: p.shortDescription || p.tagline || undefined,
    highlights: Array.isArray(p.highlights) ? p.highlights : [],
    image: p.mainImage || p.images[0]?.url || resolvedCoverImage || '',
    slug: p.slug,
  }))

  const countryData: CountryData = {
    id: country.id,
    slug: country.slug,
    name: country.name,
    displayName: country.displayName || country.name,
    region: country.region || undefined,
    cities: country.cities || undefined,
    tagline: country.tagline || undefined,
    description: country.description || undefined,
    heroVideoUrl: resolvedHeroVideoUrl,
    heroVideoThumb: resolvedCoverImage,
    cardImage: resolvedCoverImage,
  }

  const titleName = country.displayName || country.name || countrySlug.toUpperCase()
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Portfolio', url: '/collection' },
    { name: `Real Estate in ${titleName}`, url: `/collection/${countrySlug}` },
  ])

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <CollectionCountryClient
        country={countryData}
        projects={displayedProjects}
      />
    </>
  )
}

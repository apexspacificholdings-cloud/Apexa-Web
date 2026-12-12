import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CinematicPropertyDetail } from '@/components/property-detail/CinematicPropertyDetail'
import { db } from '@/lib/db'
import { getBreadcrumbSchema, getRealEstateListingSchema, getFAQSchema } from '@/lib/seo'

export const dynamic = 'force-dynamic'

const SLUG_ALIASES: Record<string, string> = {
  'horizon-villa': 'horizon-pavilion',
  'sky-penthouse': 'one-sky-penthouse',
  'palm-villa': 'palm-frond-signature',
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string; slug: string }>
}): Promise<Metadata> {
  const { country, slug } = await params
  const resolvedSlug = SLUG_ALIASES[slug] || slug

  let dbProperty: any = null

  try {
    const record = await db.property.findUnique({
      where: { slug: resolvedSlug },
      select: {
        isPublished: true,
        isPubliclyVisible: true,
        isArchived: true,
        name: true,
        cityName: true,
        description: true,
        shortDescription: true,
        metaTitle: true,
        metaDescription: true,
        mainImage: true,
        price: true,
        images: { take: 1, select: { url: true } },
        country: { select: { name: true, displayName: true, slug: true } },
      },
    })
    if (record && record.isPublished && record.isPubliclyVisible && !record.isArchived) {
      dbProperty = record
    }
  } catch {
    // Database connection error
  }

  if (!dbProperty) {
    notFound()
  }

  const countryName = dbProperty.country?.displayName || dbProperty.country?.name || country.toUpperCase()
  const title = dbProperty.metaTitle?.trim() || `${dbProperty.name} in ${countryName}`
  const description =
    dbProperty.metaDescription?.trim() ||
    dbProperty.shortDescription ||
    dbProperty.description ||
    `Explore ${dbProperty.name}, an ultra-prime residential landmark in ${countryName} presented exclusively by Apex Pacific Holdings.`
  const canonicalUrl = `/collection/${country}/${resolvedSlug}`
  const coverImg = dbProperty.mainImage || dbProperty.images[0]?.url || '/opengraph-image.jpg'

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
          url: coverImg,
          width: 1200,
          height: 630,
          alt: `${dbProperty.name} in ${countryName} — Apex Pacific Holdings`,
        },
      ],
      locale: 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [coverImg],
    },
  }
}

export default async function CollectionPropertyPage({
  params,
}: {
  params: Promise<{ country: string; slug: string }>
}) {
  const { country, slug } = await params
  const resolvedSlug = SLUG_ALIASES[slug] || slug

  let dbProperty: any = null

  try {
    const record = await db.property.findUnique({
      where: { slug: resolvedSlug },
      include: {
        country: true,
        images: { orderBy: { order: 'asc' } },
        services: { include: { service: true } },
        deals: {
          where: { status: 'COMPLETED' },
          select: { id: true, keepPubliclyVisible: true },
        },
      },
    })

    if (record && record.isPublished && record.isPubliclyVisible && !record.isArchived) {
      dbProperty = record
    }
  } catch {
    // Database connection error
  }

  if (!dbProperty) {
    notFound()
  }

  const isAcquired = Boolean(dbProperty.hasCompletedDeal || (dbProperty.deals && dbProperty.deals.length > 0))

  const property = {
    id: dbProperty.id,
    slug: dbProperty.slug,
    name: dbProperty.name,
    cardLabel: isAcquired ? 'ACQUIRED' : (dbProperty.cardLabel || dbProperty.name.toUpperCase()),
    country: dbProperty.country?.displayName || dbProperty.country?.name || country.toUpperCase(),
    city: dbProperty.cityName || '',
    type: dbProperty.type || '',
    beds: dbProperty.beds || '',
    baths: dbProperty.baths || '',
    area: dbProperty.area || '',
    price: isAcquired ? 'Acquired' : (dbProperty.price || ''),
    isAcquired,
    isFeaturedLaunch: Boolean(dbProperty.isFeaturedLaunch),
    tagline: dbProperty.tagline || '',
    shortDescription: dbProperty.shortDescription || '',
    description: dbProperty.description || '',
    highlights: Array.isArray(dbProperty.highlights) ? dbProperty.highlights : [],
    image: dbProperty.mainImage || dbProperty.images[0]?.url || '',
    gallery: dbProperty.images.map((img: any) => img.url),
    galleryItems: dbProperty.images.map((img: any) => ({
      url: img.url,
      alt: img.alt || '',
      description: img.description || '',
    })),
    mainVideoUrl: dbProperty.mainVideoUrl || null,
    mainVideoThumb: dbProperty.mainVideoThumb || null,
    mainVideoMobileUrl: (dbProperty as any).mainVideoMobileUrl || null,
    mainVideoMobileThumb: (dbProperty as any).mainVideoMobileThumb || null,
    layoutVariant: dbProperty.layoutVariant || 1,
    mapUrl: dbProperty.mapUrl || null,
    locationLine: dbProperty.locationLine || null,
    cityName: dbProperty.cityName || null,
    latitude: dbProperty.latitude || null,
    longitude: dbProperty.longitude || null,
    services: dbProperty.services.map((ps: any) => ps.service),
  }

  const countryName = dbProperty.country?.displayName || dbProperty.country?.name || country.toUpperCase()
  const propertyUrl = `/collection/${country}/${resolvedSlug}`
  const coverImg = dbProperty.mainImage || dbProperty.images[0]?.url || '/opengraph-image.jpg'

  const realEstateSchema = getRealEstateListingSchema({
    name: dbProperty.name,
    description: dbProperty.description || dbProperty.shortDescription || '',
    shortDescription: dbProperty.shortDescription || '',
    url: propertyUrl,
    image: coverImg,
    askingPriceNumeric: dbProperty.price || undefined,
    cityName: dbProperty.cityName || undefined,
    countryName: countryName,
    beds: dbProperty.beds || undefined,
    baths: dbProperty.baths || undefined,
    area: dbProperty.area || undefined,
  })

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Portfolio', url: '/collection' },
    { name: `Real Estate in ${countryName}`, url: `/collection/${country}` },
    { name: dbProperty.name, url: propertyUrl },
  ])

  const faqSchema = getFAQSchema([
    {
      question: `How can I arrange a private confidential viewing for ${dbProperty.name}?`,
      answer: `Private confidential viewings and acquisition dossiers for ${dbProperty.name} in ${countryName} are coordinated directly through our senior acquisition partners. Register interest via our private enquiry desk or email contact@apexpacificholdings.com.`,
    },
    {
      question: `What are the key architectural specifications of ${dbProperty.name}?`,
      answer: `${dbProperty.name} features ${[dbProperty.beds ? `${dbProperty.beds} bedrooms` : '', dbProperty.baths ? `${dbProperty.baths} baths` : '', dbProperty.area ? `${dbProperty.area}` : ''].filter(Boolean).join(' · ') || 'bespoke architectural specifications'}, private landscaped terraces, and curated finishes in ${countryName}.`,
    },
    {
      question: `Is international buyer and family office advisory available for ${dbProperty.name}?`,
      answer: `Yes, Apex Pacific Holdings provides complete cross-border transaction guidance, legal and tax advisory coordination, and private wealth structuring for overseas buyers acquiring ${dbProperty.name}.`,
    },
  ])

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(realEstateSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <CinematicPropertyDetail
        property={property}
        backHref={`/collection/${country}`}
      />
    </>
  )
}

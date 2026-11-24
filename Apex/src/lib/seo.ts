export const SITE_URL = 'https://www.apexpacificholdings.com'
export const SITE_NAME = 'Apex Pacific Holdings'
export const DEFAULT_OG_IMAGE = `${SITE_URL}/opengraph-image.jpg`

export interface BreadcrumbItem {
  name: string
  url: string
}

/**
 * Returns JSON-LD Organization schema for Apex Pacific Holdings
 */
export function getOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon.svg`,
    description:
      'Apex Pacific Holdings is an ultra-luxury real estate development and private advisory firm delivering bespoke architectural estates across international capitals.',
    email: 'enquiry@apexpacificholdings.com',
    sameAs: [
      'https://www.linkedin.com/company/apex-pacific-holdings',
      'https://www.instagram.com/apexpacificholdings',
      'https://www.facebook.com/apexpacificholdings',
    ],
  }
}

/**
 * Returns JSON-LD WebSite schema for Apex Pacific Holdings
 */
export function getWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    description:
      'Apex Pacific Holdings is an ultra-luxury real estate development and private advisory firm delivering bespoke architectural estates across international capitals.',
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
  }
}

/**
 * Returns JSON-LD BreadcrumbList schema
 */
export function getBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  }
}

/**
 * Returns JSON-LD RealEstateListing schema for property detail pages
 */
export function getRealEstateListingSchema(property: {
  name: string
  description?: string | null
  shortDescription?: string | null
  url: string
  image?: string | null
  askingPriceNumeric?: number | string | null
  askingCurrency?: string | null
  isPOA?: boolean
  cityName?: string | null
  countryName?: string | null
  beds?: string | null
  baths?: string | null
  area?: string | null
}) {
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: property.name,
    description: property.description || property.shortDescription || property.name,
    url: property.url.startsWith('http') ? property.url : `${SITE_URL}${property.url}`,
    provider: {
      '@id': `${SITE_URL}/#organization`,
    },
  }

  if (property.image) {
    schema.image = property.image
  }

  if (property.cityName || property.countryName) {
    schema.contentLocation = {
      '@type': 'Place',
      name: [property.cityName, property.countryName].filter(Boolean).join(', '),
      address: {
        '@type': 'PostalAddress',
        addressLocality: property.cityName || undefined,
        addressCountry: property.countryName || undefined,
      },
    }
  }

  if (property.askingPriceNumeric && !property.isPOA) {
    schema.offers = {
      '@type': 'Offer',
      price: String(property.askingPriceNumeric),
      priceCurrency: property.askingCurrency || 'USD',
      availability: 'https://schema.org/InStock',
      validFrom: '2025-01-01',
    }
  }

  return schema
}

/**
 * Returns JSON-LD Service schema for services pages
 */
export function getServiceSchema(service: {
  name: string
  description?: string | null
  url: string
  image?: string | null
}) {
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    description: service.description || service.name,
    url: service.url.startsWith('http') ? service.url : `${SITE_URL}${service.url}`,
    provider: {
      '@id': `${SITE_URL}/#organization`,
    },
  }

  if (service.image) {
    schema.image = service.image
  }

  return schema
}

export interface FAQItem {
  question: string
  answer: string
}

/**
 * Returns JSON-LD FAQPage schema for Google rich results Q&A dropdowns
 */
export function getFAQSchema(faqs: FAQItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  }
}


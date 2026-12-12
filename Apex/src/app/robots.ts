import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = 'https://www.apexpacificholdings.com'
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/agent/', '/api/', '/privacy'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

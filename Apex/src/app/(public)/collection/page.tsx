import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Global Real Estate Portfolio',
  description:
    'Explore our curated portfolio of ultra-luxury estates, waterfront residences, and signature architectural landmarks across premier global destinations.',
  alternates: {
    canonical: '/collection',
  },
  openGraph: {
    title: 'Global Real Estate Portfolio | Apex Pacific Holdings',
    description:
      'Explore our curated portfolio of ultra-luxury estates, waterfront residences, and signature architectural landmarks across premier global destinations.',
    url: 'https://www.apexpacificholdings.com/collection',
    siteName: 'Apex Pacific Holdings',
    images: [{ url: '/opengraph-image.jpg', width: 1200, height: 630, alt: 'Apex Pacific Holdings Collection' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Global Real Estate Portfolio | Apex Pacific Holdings',
    description:
      'Explore our curated portfolio of ultra-luxury estates, waterfront residences, and signature architectural landmarks across premier global destinations.',
    images: ['/opengraph-image.jpg'],
  },
}

export default function CollectionPage() {
  redirect('/#collection')
}

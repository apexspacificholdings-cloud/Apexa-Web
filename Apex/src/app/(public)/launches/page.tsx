import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Exclusive Property Launches',
  description:
    'Discover exclusive new architectural launches and premier off-plan residential developments across key international luxury markets.',
  alternates: {
    canonical: '/launches',
  },
  openGraph: {
    title: 'Exclusive Property Launches | Apex Pacific Holdings',
    description:
      'Discover exclusive new architectural launches and premier off-plan residential developments across key international luxury markets.',
    url: 'https://www.apexpacificholdings.com/launches',
    siteName: 'Apex Pacific Holdings',
    images: [{ url: '/opengraph-image.jpg', width: 1200, height: 630, alt: 'Apex Pacific Holdings Launches' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Exclusive Property Launches | Apex Pacific Holdings',
    description:
      'Discover exclusive new architectural launches and premier off-plan residential developments across key international luxury markets.',
    images: ['/opengraph-image.jpg'],
  },
}

export default function LaunchesPage() {
  redirect('/#launches')
}

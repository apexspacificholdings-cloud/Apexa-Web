import type { Metadata } from 'next'
import { Bodoni_Moda, Inter, DM_Mono } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { PerformanceProvider } from '@/components/providers/PerformanceProvider'
import { LenisProvider } from '@/components/providers/LenisProvider'
import { CookieConsentBanner } from '@/components/ui/CookieConsentBanner'
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics'
import AnalyticsTracker from '@/components/analytics/AnalyticsTracker'
import { ClientFloatingBot } from '@/components/public/ClientFloatingBot'

const bodoniModa = Bodoni_Moda({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-serif-display',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const dmMono = DM_Mono({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-dm-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL("https://www.apexpacificholdings.com"),

  title: {
    default: "Apex Pacific Holdings | Real Estate & Investment",
    template: "%s | Apex Pacific Holdings",
  },

  description:
    "Apex Pacific Holdings is a real estate and investment company focused on property opportunities and developments across international markets.",

  alternates: {
    canonical: "/",
  },

  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },

  openGraph: {
    title: "Apex Pacific Holdings | Real Estate & Investment",
    description:
      "Explore real estate and investment opportunities with Apex Pacific Holdings.",
    url: "https://www.apexpacificholdings.com",
    siteName: "Apex Pacific Holdings",
    images: [
      {
        url: "/opengraph-image.jpg",
        width: 1200,
        height: 630,
        alt: "Apex Pacific Holdings",
      },
    ],
    locale: "en_US",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Apex Pacific Holdings | Real Estate & Investment",
    description:
      "Explore real estate and investment opportunities with Apex Pacific Holdings.",
    images: ["/opengraph-image.jpg"],
  },

  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const r2PublicUrl = (process.env.R2_PUBLIC_URL || '').trim()
  let r2Origin: string | null = null
  try {
    if (r2PublicUrl) {
      r2Origin = new URL(r2PublicUrl).origin
    } else {
      r2Origin = 'https://pub-8de28cd1189147deb3a3dafbd4be5e05.r2.dev'
    }
  } catch {
    r2Origin = null
  }

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bodoniModa.variable} ${inter.variable} ${dmMono.variable}`}
    >
      <head>
        {r2Origin && (
          <>
            <link rel="preconnect" href={r2Origin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={r2Origin} />
          </>
        )}
      </head>
      <body className="font-sans antialiased">
        <GoogleAnalytics />
        <AnalyticsTracker />
        <ThemeProvider>
          <PerformanceProvider>
            <LenisProvider>
              {children}
              <CookieConsentBanner />
              <ClientFloatingBot />
            </LenisProvider>
          </PerformanceProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}

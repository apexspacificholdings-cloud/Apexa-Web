import type { Metadata } from 'next'
import { Bodoni_Moda, Inter, DM_Mono } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LenisProvider } from '@/components/providers/LenisProvider'
import { CookieConsentBanner } from '@/components/ui/CookieConsentBanner'

const bodoniModa = Bodoni_Moda({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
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
  title: {
    template: '%s | Apex Pacific Holdings',
    default: 'Apex Pacific Holdings — Elevated Living, Globally',
  },
  description:
    'Premium residences, signature villas, and investment properties across UAE, Thailand, Malaysia, Australia, and Georgia.',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    type: 'website',
    siteName: 'Apex Pacific Holdings',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bodoniModa.variable} ${inter.variable} ${dmMono.variable}`}
    >
      <body className="font-sans antialiased">
        <ThemeProvider>
          <LenisProvider>
            {children}
            <CookieConsentBanner />
          </LenisProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}

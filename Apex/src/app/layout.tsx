import type { Metadata } from 'next'
import { Inter, Montserrat, DM_Mono, Poppins, Lato } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LenisProvider } from '@/components/providers/LenisProvider'
import { CookieConsentBanner } from '@/components/ui/CookieConsentBanner'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-montserrat',
  display: 'swap',
})

const lato = Lato({
  subsets: ['latin'],
  weight: ['100', '300', '400', '700', '900'],
  variable: '--font-lato',
  display: 'swap',
})

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-poppins',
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
      className={`${inter.variable} ${montserrat.variable} ${poppins.variable} ${lato.variable} ${dmMono.variable}`}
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

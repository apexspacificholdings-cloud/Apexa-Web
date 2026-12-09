'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import Image from 'next/image'
import { ArrowUpRight, Mail } from 'lucide-react'
import { useTheme } from '@/components/providers/ThemeProvider'
import { themeTokens } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { PrivateListingMandate } from '@/components/sections/PrivateListingMandate'

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 8.76c-.97 0-1.75-.79-1.75-1.76s.78-1.75 1.75-1.75 1.76.78 1.76 1.75-.79 1.76-1.76 1.76m1.39 9.74v-8.37H5.07v8.37h2.78Z" />
    </svg>
  )
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  )
}


export interface FooterItemSummary {
  id: string
  slug: string
  name: string
  displayName?: string | null
}

export interface FooterProps {
  initialServices?: FooterItemSummary[]
  initialCountries?: FooterItemSummary[]
  hideMandateBanner?: boolean
}

export function Footer({ initialServices, initialCountries, hideMandateBanner }: FooterProps = {}) {
  const currentYear = new Date().getFullYear()
  const pathname = usePathname()
  const router = useRouter()
  const { isLight } = useTheme()
  const [services, setServices] = React.useState<FooterItemSummary[]>(initialServices || [])
  const [countries, setCountries] = React.useState<FooterItemSummary[]>(initialCountries || [])

  React.useEffect(() => {
    if (initialServices && initialServices.length > 0) setServices(initialServices)
    if (initialCountries && initialCountries.length > 0) setCountries(initialCountries)
  }, [initialServices, initialCountries])

  React.useEffect(() => {
    if ((!initialServices || initialServices.length === 0) || (!initialCountries || initialCountries.length === 0)) {
      fetch('/api/public/homepage')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) return
          if (data.services && (!initialServices || initialServices.length === 0)) {
            setServices(data.services.map((s: any) => ({ id: s.id, slug: s.slug, name: s.name })))
          }
          if (data.countries && (!initialCountries || initialCountries.length === 0)) {
            setCountries(data.countries.map((c: any) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName })))
          }
        })
        .catch(() => {})
    }
  }, [initialServices, initialCountries])

  const displayServices = services.length > 0 ? services : [
    { id: '1', slug: 'luxury-villas', name: 'Luxury Villas' },
    { id: '2', slug: 'sky-residences', name: 'Sky Residences' },
    { id: '3', slug: 'commercial-properties', name: 'Commercial Properties' },
  ]

  const displayDestinations = countries.length > 0 ? countries : [
    { id: '1', slug: 'dubai', name: 'Dubai & Abu Dhabi' },
    { id: '2', slug: 'thailand', name: 'Phuket, Thailand' },
    { id: '3', slug: 'australia', name: 'Sydney & Melbourne' },
  ]

  const countryStripText = countries.length > 0
    ? countries.map((c) => (c.displayName || c.name).toUpperCase()).join(' · ')
    : 'UAE · THAILAND · MALAYSIA · AUSTRALIA · GEORGIA'

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === '/#contact') {
      e.preventDefault()
      if (pathname === '/') {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('open-contact'))
          try {
            history.pushState(null, '', '/#contact')
          } catch {}
        }
      } else {
        router.push('/contact')
      }
    }
  }

  const isExcludedPage = pathname === '/contact' || pathname === '/withdraw-consent'

  return (
    <footer
      className={cn(
        "relative z-30 w-full overflow-hidden select-none pb-[calc(env(safe-area-inset-bottom)+75px)] sm:pb-0 border-t transition-colors duration-300",
        themeTokens.footer.container(isLight)
      )}
      aria-label="Apex Pacific Holdings Footer"
    >
      {!hideMandateBanner && !isExcludedPage && (
        <PrivateListingMandate />
      )}

      {/* Subtle ambient deep glow */}
      <div
        className={cn(
          "absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[180px] pointer-events-none transition-opacity duration-500",
          themeTokens.footer.glow(isLight)
        )}
        style={{
          background: isLight
            ? 'radial-gradient(ellipse at center, rgba(11, 19, 37, 0.04) 0%, transparent 70%)'
            : 'radial-gradient(ellipse at center, rgba(184,199,230, 0.14) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-9 flex flex-col justify-between">
        {/* Top Row: Brand, Tagline & Explore Link */}
        <div className={cn(
          "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b transition-colors duration-300",
          themeTokens.footer.divider(isLight)
        )}>
          <div className="flex items-center gap-3">
            <div className={cn(
              "relative w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden shrink-0 border transition-colors duration-300",
              themeTokens.footer.logoBorder(isLight)
            )}>
              <Image
                src="/apex_pacific_holdings_logo.svg"
                alt="Apex Pacific Holdings"
                fill
                className="object-cover scale-[1.08]"
              />
            </div>
            <div>
              <span className={cn(
                "font-serif text-xs sm:text-sm font-light tracking-[0.24em] uppercase block leading-none transition-colors duration-300",
                themeTokens.footer.brandTitle(isLight)
              )}>
                APEX PACIFIC HOLDINGS
              </span>
              <span className={cn(
                "font-sans text-[10px] sm:text-[11px] font-light tracking-wide mt-1 block transition-colors duration-300",
                themeTokens.footer.brandTagline(isLight)
              )}>
                Exceptional properties. Considered living. A global perspective.
              </span>
            </div>
          </div>

          <Link
            href="/collection"
            className={cn(
              "group inline-flex items-center gap-1.5 min-h-[24px] py-1 font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] transition-colors duration-200",
              themeTokens.footer.exploreLink(isLight)
            )}
          >
            <span>EXPLORE ALL LAUNCHES</span>
            <ArrowUpRight
              size={12}
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>

        {/* Middle Navigation: Minimal 4-Column Compact Grid */}
        <div className={cn(
          "grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3.5 py-5 text-xs border-b transition-colors duration-300",
          themeTokens.footer.divider(isLight)
        )}>
          <div>
            <h4 className={cn(
              "font-mono text-[9px] sm:text-[10px] tracking-[0.24em] uppercase mb-1.5 transition-colors duration-300",
              themeTokens.footer.colHeading(isLight)
            )}>
              PORTFOLIO
            </h4>
            <ul className={cn("space-y-0.5 font-sans text-[11px] leading-5 transition-colors duration-300", themeTokens.footer.colList(isLight))}>
              <li>
                <Link href="/#launches" className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}>
                  New Launches
                </Link>
              </li>
              <li>
                <Link href="/collection" className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}>
                  All Residences
                </Link>
              </li>
              <li>
                <Link href="/#communities" className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}>
                  The Collection
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className={cn(
              "font-mono text-[9px] sm:text-[10px] tracking-[0.24em] uppercase mb-1.5 transition-colors duration-300",
              themeTokens.footer.colHeading(isLight)
            )}>
              SERVICES
            </h4>
            <ul className={cn("space-y-0.5 font-sans text-[11px] leading-5 transition-colors duration-300", themeTokens.footer.colList(isLight))}>
              {displayServices.map((svc) => (
                <li key={svc.id || svc.slug}>
                  <Link href={`/services/${svc.slug}`} className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}>
                    {svc.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className={cn(
              "font-mono text-[9px] sm:text-[10px] tracking-[0.24em] uppercase mb-1.5 transition-colors duration-300",
              themeTokens.footer.colHeading(isLight)
            )}>
              DESTINATIONS
            </h4>
            <ul className={cn("space-y-0.5 font-sans text-[11px] leading-5 transition-colors duration-300", themeTokens.footer.colList(isLight))}>
              {displayDestinations.map((c) => (
                <li key={c.id || c.slug}>
                  <Link href={`/collection/${c.slug}`} className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}>
                    {c.displayName || c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className={cn(
              "font-mono text-[9px] sm:text-[10px] tracking-[0.24em] uppercase mb-1.5 transition-colors duration-300",
              themeTokens.footer.colHeading(isLight)
            )}>
              PRIVATE ADVISORY
            </h4>
            <ul className={cn("space-y-0.5 font-sans text-[11px] leading-5 transition-colors duration-300", themeTokens.footer.colList(isLight))}>
              <li>
                <Link
                  href="/about"
                  className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}
                >
                  Firm Dossier &amp; Presence
                </Link>
              </li>
              <li>
                <Link
                  href="/insights"
                  className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}
                >
                  Insights &amp; Editorial
                </Link>
              </li>
              <li>
                <Link
                  href="/#contact"
                  onClick={(e) => handleLinkClick(e, '/#contact')}
                  className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}
                >
                  Register Interest
                </Link>
              </li>
              <li>
                <Link
                  href="/#contact"
                  onClick={(e) => handleLinkClick(e, '/#contact')}
                  className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}
                >
                  Private Portfolio Dossier
                </Link>
              </li>
              <li>
                <Link
                  href="/#contact"
                  onClick={(e) => handleLinkClick(e, '/#contact')}
                  className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}
                >
                  Direct Advisory Enquiries
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Social Connect & Direct Contact */}
        <div className={cn(
          "flex flex-col gap-3 py-4 border-t border-b transition-colors duration-300",
          themeTokens.footer.divider(isLight)
        )}>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className={cn(
              "font-mono text-[9px] sm:text-[10px] tracking-[0.24em] uppercase transition-colors duration-300",
              themeTokens.footer.colHeading(isLight)
            )}>
              Connect With Us
            </span>
            <div className="flex items-center gap-3">
              <a
                href="https://www.linkedin.com/company/apex-pacific-holdings/about/?viewAsMember=true"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className={cn("inline-flex items-center justify-center min-w-[24px] min-h-[24px] p-1.5 transition-colors hover:opacity-70", themeTokens.footer.colLink(isLight))}
              >
                <LinkedInIcon className="w-4 h-4" />
              </a>
              <a
                href="https://www.instagram.com/apexpacificholdings/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className={cn("inline-flex items-center justify-center min-w-[24px] min-h-[24px] p-1.5 transition-colors hover:opacity-70", themeTokens.footer.colLink(isLight))}
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href="https://www.facebook.com/apexpacificholdings"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className={cn("inline-flex items-center justify-center min-w-[24px] min-h-[24px] p-1.5 transition-colors hover:opacity-70", themeTokens.footer.colLink(isLight))}
              >
                <FacebookIcon className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Direct Email Contacts */}
          <div className={cn(
            "flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2.5 sm:gap-6 pt-1 text-[10px] sm:text-[11px] font-mono tracking-wider transition-colors duration-300",
            themeTokens.footer.colList(isLight)
          )}>
            <a
              href="mailto:contact@apexpacificholdings.com"
              className={cn("inline-flex items-center gap-1.5 min-h-[24px] py-1 transition-colors hover:opacity-75", themeTokens.footer.colLink(isLight))}
            >
              <Mail className="w-3.5 h-3.5 opacity-70 shrink-0" />
              <span>contact@apexpacificholdings.com</span>
            </a>
          </div>
        </div>

        {/* Bottom Bar: Copyright & Legal */}
        <div className={cn(
          "flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-4 text-[9px] sm:text-[10px] font-mono tracking-[0.18em] uppercase transition-colors duration-300",
          themeTokens.footer.bottomText(isLight)
        )}>
          <span>© {currentYear} APEX PACIFIC HOLDINGS. ALL RIGHTS RESERVED.</span>

          <div className={cn("flex flex-wrap items-center gap-2.5 sm:gap-3.5 transition-colors duration-300", themeTokens.footer.legalLinks(isLight))}>
            <Link href="/privacy-policy" className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}>
              Privacy Notice
            </Link>
            <span className={themeTokens.footer.legalDot(isLight)}>·</span>
            <Link href="/terms" className={cn("inline-flex items-center min-h-[24px] py-1.5 transition-colors", themeTokens.footer.colLink(isLight))}>
              Terms of Service
            </Link>
            <span className={themeTokens.footer.legalDot(isLight)}>·</span>
            <span className="normal-case tracking-normal text-[8px] sm:text-[9px]">
              Do Not Sell / Share My Data
            </span>
          </div>

          <div className={cn("text-[8.5px] sm:text-[9px] transition-colors duration-300", themeTokens.footer.bottomText(isLight))}>
            {countryStripText}
          </div>
        </div>
      </div>
    </footer>
  )
}

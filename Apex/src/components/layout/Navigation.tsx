'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Home,
  Sparkles,
  Building2,
  MessageSquare,
  Grid2X2,
  ChevronRight,
  X,
  ArrowRight,
} from 'lucide-react'
import CinematicThemeSwitcher from '@/components/ui/cinematic-theme-switcher'
import { useTheme } from '@/components/providers/ThemeProvider'
import { cn } from '@/lib/utils'

// Primary links matching luxury editorial layout
const primaryNavLinks = [
  { label: 'Home', href: '/#home', id: 'home' },
  { label: 'New Launches', href: '/#launches', id: 'launches' },
  { label: 'Residences', href: '/#collection', id: 'collection' },
  { label: 'Services', href: '/#services', id: 'services' },
  { label: 'Spaces in the Round', href: '/#spaces', id: 'spaces' },
  { label: 'About Apex', href: '/about', id: 'about' },
  { label: 'Insights', href: '/insights', id: 'insights' },
  { label: 'Contact', href: '/#contact', id: 'contact' },
]

export interface NavItemSummary {
  id: string
  slug: string
  name: string
  displayName?: string | null
}

export interface NavigationProps {
  hasHero?: boolean
  initialServices?: NavItemSummary[]
  initialCountries?: NavItemSummary[]
  whatsappNumber?: string | null
  initialCmsData?: any
}

export function Navigation({
  hasHero,
  initialServices,
  initialCountries,
  whatsappNumber,
  initialCmsData,
}: NavigationProps = {}) {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [showBottomNav, setShowBottomNav] = useState(false)
  const [activeBottomNav, setActiveBottomNav] = useState('home')
  const [services, setServices] = useState<NavItemSummary[]>(initialServices || [])
  const [countries, setCountries] = useState<NavItemSummary[]>(initialCountries || [])
  const [waNumber, setWaNumber] = useState<string | null>(whatsappNumber || null)
  const [cmsData, setCmsData] = useState<any>(initialCmsData || null)
  const [activeIndex, setActiveIndex] = useState(0)
  const isHoveredDesktopRef = useRef(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (initialServices && initialServices.length > 0) setServices(initialServices)
    if (initialCountries && initialCountries.length > 0) setCountries(initialCountries)
    if (whatsappNumber !== undefined) setWaNumber(whatsappNumber)
    if (initialCmsData) setCmsData(initialCmsData)
  }, [initialServices, initialCountries, whatsappNumber, initialCmsData])

  useEffect(() => {
    fetch('/api/public/homepage')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return
        setCmsData(data)
        if (data.services && (!initialServices || initialServices.length === 0)) {
          setServices(data.services.map((s: any) => ({ id: s.id, slug: s.slug, name: s.name })))
        }
        if (data.countries && (!initialCountries || initialCountries.length === 0)) {
          setCountries(data.countries.map((c: any) => ({ id: c.id, slug: c.slug, name: c.name, displayName: c.displayName })))
        }
        if (data.contactWhatsappNumber && !whatsappNumber) {
          setWaNumber(data.contactWhatsappNumber)
        }
      })
      .catch(() => {})
  }, [initialServices, initialCountries, whatsappNumber])

  // Dynamic editorial preview items sourced directly from CMS without hardcoding
  const previewItems = useMemo(() => {
    const launchItem = cmsData?.featuredLaunch
    const spaceItem = cmsData?.spaceInRound
    const servicesList = cmsData?.services || services
    const countriesList = cmsData?.countries || countries
    const oneTeamData = cmsData?.oneTeam

    const firstService = servicesList[0]
    const firstCountry = countriesList[0]

    return [
      {
        id: 'home',
        number: '01',
        label: 'Home',
        eyebrow: cmsData?.unveilLabel || 'PORTFOLIO DIRECTORY',
        title: cmsData?.unveilHeading || 'Private Architecture & Estates',
        description: cmsData?.unveilSubtext || 'Ultra-prime architectural residences and strategic property advisory across world-class territories.',
        mediaType: (cmsData?.heroVideoUrl ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: cmsData?.heroVideoUrl || cmsData?.heroVideoThumb || '/images/skyResidenceImage.png',
        poster: cmsData?.heroVideoThumb || '/images/skyResidenceImage.png',
        href: '/#home',
        actionLabel: 'Enter Portfolio',
      },
      {
        id: 'launches',
        number: '02',
        label: 'New Launches',
        eyebrow: launchItem?.location
          ? `FLAGSHIP LAUNCH · ${launchItem.location.toUpperCase()}`
          : 'CURATED SHOWCASE',
        title: launchItem?.name || 'Latest Curated Launches',
        description: launchItem?.shortDescription || (launchItem?.price ? `${launchItem.location || 'Prime Address'} · ${launchItem.price}` : 'Flagship releases positioned across prime global economic corridors.'),
        mediaType: (launchItem?.videoUrl ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: launchItem?.videoUrl || launchItem?.image || '/videos/VID02.mp4',
        poster: launchItem?.image || undefined,
        href: launchItem?.href || '/#launches',
        actionLabel: 'Explore Launch',
      },
      {
        id: 'collection',
        number: '03',
        label: 'Residences',
        eyebrow: cmsData?.collectionEyebrow || 'SIGNATURE RESIDENCES',
        title: cmsData?.collectionHeading || 'The Collection',
        description: cmsData?.collectionDescription || (countriesList.length > 0 ? countriesList.map((c: any) => c.displayName || c.name).join(' · ') : 'Five addresses, each designed around its site.'),
        mediaType: (firstCountry?.heroVideoUrl ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: firstCountry?.cardImage || firstCountry?.heroVideoUrl || '/images/laxuryVillaImage.png',
        poster: firstCountry?.cardImage || undefined,
        href: '/#collection',
        actionLabel: 'View Residences',
      },
      {
        id: 'services',
        number: '04',
        label: 'Services',
        eyebrow: 'DISCIPLINED PRACTICE',
        title: firstService?.name ? `${firstService.name} & Advisory` : 'Specialized Practice',
        description: (servicesList.length > 0 ? servicesList.map((s: any) => s.name).join(' · ') : null) || 'End-to-end luxury development, architectural curation, and private advisory.',
        mediaType: (firstService?.videoUrl ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: firstService?.image || firstService?.videoUrl || '/images/commercialimage.png',
        poster: firstService?.image || undefined,
        href: firstService?.slug ? `/services/${firstService.slug}` : '/#services',
        actionLabel: 'Discover Services',
      },
      {
        id: 'spaces',
        number: '05',
        label: 'Spaces in the Round',
        eyebrow: 'CIRCULAR PERSPECTIVES',
        title: cmsData?.spacesHeading || spaceItem?.name || 'Spaces in the round',
        description: cmsData?.spacesDescription || spaceItem?.shortDescription || 'Exteriors and interiors from across the portfolio. Drag the ring to turn it.',
        mediaType: (spaceItem?.videoUrl ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: spaceItem?.image || spaceItem?.videoUrl || '/images/skyResidenceImage.png',
        poster: spaceItem?.image || undefined,
        href: spaceItem?.href || '/#spaces',
        actionLabel: 'Explore Gallery',
      },
      {
        id: 'about',
        number: '06',
        label: 'About Apex',
        eyebrow: oneTeamData?.sectionEyebrow || 'ONE VISION · ONE TEAM',
        title: oneTeamData?.sectionHeading || 'From Vision to Reality, Every Detail Matters',
        description: oneTeamData?.sectionDescription || 'Architecture, interiors, development management, and private client advisory under one roof.',
        mediaType: ((oneTeamData?.centerVideoUrl || cmsData?.oneTeamVideoUrl) ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: oneTeamData?.centerVideoUrl || cmsData?.oneTeamVideoUrl || oneTeamData?.luxuryVillasImageUrl || '/videos/VID01.mp4',
        poster: oneTeamData?.luxuryVillasImageUrl || undefined,
        href: '/#about',
        actionLabel: 'Our Practice',
      },
      {
        id: 'insights',
        number: '07',
        label: 'Insights',
        eyebrow: 'EDITORIAL & RESEARCH',
        title: 'Market Intelligence & Insights',
        description: 'Institutional research, foreign investor guides, and sovereign market analysis across all five territories.',
        mediaType: 'image' as 'video' | 'image',
        mediaUrl: '/images/waterFrontResidenceImage.png',
        poster: undefined,
        href: '/insights',
        actionLabel: 'Read Insights',
      },
      {
        id: 'contact',
        number: '08',
        label: 'Contact',
        eyebrow: cmsData?.contactEyebrow || 'PRIVATE ADVISORY',
        title: cmsData?.contactHeading || 'Begin your conversation',
        description: cmsData?.contactDescription || 'Confidential advisory, private acquisitions, and bespoke consultations across all territories.',
        mediaType: (cmsData?.advisoryVideoUrl ? 'video' : 'image') as 'video' | 'image',
        mediaUrl: cmsData?.advisoryVideoUrl || '/images/waterFrontResidenceImage.png',
        poster: cmsData?.heroVideoThumb || undefined,
        href: '/#contact',
        actionLabel: 'Schedule Advisory',
      },
    ]
  }, [cmsData, services, countries])

  // Mobile & desktop idle auto-rotation timer (smoothly switches previews every 4.5 seconds)
  useEffect(() => {
    if (!menuOpen) return
    const isReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (isReduced) return

    const timer = setInterval(() => {
      if (!isHoveredDesktopRef.current) {
        setActiveIndex((prev) => (prev + 1) % previewItems.length)
      }
    }, 4500)

    return () => clearInterval(timer)
  }, [menuOpen, previewItems.length])

  const displayServices = services.length > 0 ? services : [
    { id: '1', slug: 'luxury-villas', name: 'Luxury Villas' },
    { id: '2', slug: 'sky-residences', name: 'Sky Residences' },
    { id: '3', slug: 'commercial-properties', name: 'Commercial Properties' },
  ]

  const cleanWhatsAppDigits = (waNumber || '').replace(/[^0-9]/g, '')
  const whatsappHref = cleanWhatsAppDigits ? `https://wa.me/${cleanWhatsAppDigits}` : 'https://wa.me/'

  const countryStripText = countries.length > 0
    ? countries.map((c) => (c.displayName || c.name).toUpperCase()).join(' · ')
    : 'UAE · THAILAND · MALAYSIA · AUSTRALIA · GEORGIA'

  const isLight = mounted && (theme === 'light' || resolvedTheme === 'light')

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const isHome = pathname === '/'

    if (!isHome) {
      if (pathname?.startsWith('/collection')) {
        setActiveBottomNav('residences')
      } else if (pathname === '/contact') {
        setActiveBottomNav('enquiry')
      } else if (pathname?.startsWith('/services')) {
        setActiveBottomNav('residences')
      }
    } else if (pathname?.startsWith('/collection')) {
      setActiveBottomNav('residences')
    }

    const handleHeroInView = (e: Event) => {
      const customEvent = e as CustomEvent<{ isHero?: boolean }>
      if (isHome) {
        if (customEvent.detail?.isHero) {
          setShowBottomNav(false)
        } else {
          setShowBottomNav(true)
        }
      }
    }

    const handleStepChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ progress?: number; step?: number }>
      if (isHome && customEvent.detail?.progress !== undefined) {
        const p = customEvent.detail.progress
        if (p < 0.04) {
          setActiveBottomNav('home')
        } else if (p < 0.40) {
          setActiveBottomNav('launches')
        } else if (p < 0.90) {
          setActiveBottomNav('residences')
        } else {
          setActiveBottomNav('enquiry')
        }
      }
    }

    let scrollRaf: number | null = null
    const onScroll = () => {
      if (scrollRaf !== null) return
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = null
        const isPast40 = window.scrollY > 40
        setScrolled((prev) => (prev !== isPast40 ? isPast40 : prev))

        if (isHome) {
          const shouldShow = window.scrollY >= window.innerHeight * 0.35
          setShowBottomNav((prev) => (prev !== shouldShow ? shouldShow : prev))
        } else {
          setShowBottomNav(true)
        }
      })
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('hero-in-view', handleHeroInView)
    const handleHashSync = () => {
      if (isHome) {
        const hash = (window.location.hash || '').replace('#', '').toLowerCase()
        if (hash === 'home' || hash === '') {
          setActiveBottomNav('home')
        } else if (hash === 'launches') {
          setActiveBottomNav('launches')
        } else if (hash === 'collection' || hash === 'communities' || hash === 'residences') {
          setActiveBottomNav('residences')
        } else if (hash === 'contact' || hash === 'enquiry' || hash === 'enquire') {
          setActiveBottomNav('enquiry')
        }
      }
    }
    handleHashSync()
    window.addEventListener('hashchange', handleHashSync)
    window.addEventListener('popstate', handleHashSync)
    window.addEventListener('apex-step-change', handleStepChange)
    return () => {
      if (scrollRaf !== null) cancelAnimationFrame(scrollRaf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('hero-in-view', handleHeroInView)
      window.removeEventListener('hashchange', handleHashSync)
      window.removeEventListener('popstate', handleHashSync)
      window.removeEventListener('apex-step-change', handleStepChange)
    }
  }, [pathname])

  // Focus trap: when menu opens, focus close button
  useEffect(() => {
    if (menuOpen) closeRef.current?.focus()
  }, [menuOpen])

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const closeMenu = () => {
    setMenuOpen(false)
    if (typeof document !== 'undefined') {
      document.body.style.overflow = ''
    }
    const lenis = (window as unknown as { __lenis?: { start: () => void } }).__lenis
    lenis?.start()
  }

  // Lock body scroll when menu is open and guarantee cleanup
  useEffect(() => {
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis
    if (menuOpen) {
      document.body.style.overflow = 'hidden'
      lenis?.stop()
      closeRef.current?.focus()
    } else {
      document.body.style.overflow = ''
      lenis?.start()
    }
    return () => {
      document.body.style.overflow = ''
      lenis?.start()
    }
  }, [menuOpen])

  const openContactModal = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    closeMenu()
    if (typeof window !== 'undefined') {
      if (pathname === '/') {
        window.dispatchEvent(new CustomEvent('open-contact'))
        try {
          history.pushState(null, '', '/#contact')
        } catch {}
      } else {
        router.push('/contact')
      }
    }
  }

  const navigateToSection = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    closeMenu()

    if (id === 'insights') {
      router.push('/insights')
      return
    }

    if (id === 'contact' || id === 'enquiry') {
      if (pathname === '/') {
        window.dispatchEvent(new CustomEvent('close-contact'))
        window.dispatchEvent(new CustomEvent('apex-navigate', { detail: { target: 'contact', immediate: true } }))
        try {
          history.pushState(null, '', '/#contact')
        } catch {}
      } else {
        router.push('/#contact')
      }
      return
    }

    if (id === 'home') {
      if (pathname === '/') {
        const lenis = (window as unknown as { __lenis?: { scrollTo: (target: number, opts?: { duration?: number; immediate?: boolean }) => void } }).__lenis
        if (lenis) {
          lenis.scrollTo(0, { immediate: true })
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' })
        }
        window.dispatchEvent(new CustomEvent('close-contact'))
        window.dispatchEvent(new CustomEvent('apex-navigate', { detail: { target: 'home', immediate: true } }))
        try {
          history.pushState(null, '', '/#home')
        } catch {}
      } else {
        router.push('/#home')
      }
      return
    }

    if (pathname === '/') {
      window.dispatchEvent(new CustomEvent('close-contact'))
      window.dispatchEvent(new CustomEvent('apex-navigate', { detail: { target: id, immediate: true } }))
      try {
        history.pushState(null, '', `/#${id}`)
      } catch {}
    } else {
      router.push(`/#${id}`)
    }
  }

  // Backwards compatibility alias
  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    navigateToSection(e, id)
  }

  return (
    <>
      {/* ─── DESKTOP & TOP HEADER ────────────────────────────────────────── */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
        className="fixed top-0 left-0 right-0 z-40 transition-colors duration-300"
        style={{
          background: isLight
            ? (scrolled ? 'rgba(251, 249, 246, 0.98)' : 'linear-gradient(to bottom, rgba(251,249,246,0.92) 0%, transparent 100%)')
            : (scrolled ? 'rgba(4,10,28,0.92)' : 'linear-gradient(to bottom, rgba(4,10,28,0.80) 0%, transparent 100%)'),
          backdropFilter: scrolled ? 'var(--header-blur, blur(16px) saturate(120%))' : 'none',
          WebkitBackdropFilter: scrolled ? 'var(--header-blur, blur(16px) saturate(120%))' : 'none',
          borderBottom: scrolled
            ? (isLight ? '1px solid rgba(11, 19, 37, 0.08)' : '1px solid rgba(184,199,230,0.12)')
            : 'none',
          transition: 'background 0.3s ease, border-color 0.3s ease',
        }}
      >
        <div
          className="flex items-center justify-between px-5 sm:px-8 lg:px-12"
          style={{ height: 'clamp(64px, 6vw, 80px)' }}
        >
          {/* LEFT: Hamburger Menu Button */}
          <div className="flex items-center gap-3">
            <button
              id="nav-hamburger"
              suppressHydrationWarning
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              className={`group flex items-center gap-3 py-2 px-1 transition-colors focus:outline-none cursor-pointer ${
                isLight ? 'text-[#0B1325] hover:text-[#1D263B]' : 'text-[#FFFFFF] hover:text-[#B8C7E6]'
              }`}
            >
              <div className="flex flex-col gap-1.5 items-start">
                <span className={`block w-6 h-[1.5px] transition-all group-hover:w-7 ${
                  isLight ? 'bg-[#0B1325] group-hover:bg-[#1D263B]' : 'bg-[#FFFFFF] group-hover:bg-[#B8C7E6]'
                }`} />
                <span className={`block w-4 h-[1.5px] transition-all group-hover:w-7 ${
                  isLight ? 'bg-[#0B1325] group-hover:bg-[#1D263B]' : 'bg-[#FFFFFF] group-hover:bg-[#B8C7E6]'
                }`} />
                <span className={`block w-5 h-[1.5px] transition-all group-hover:w-7 ${
                  isLight ? 'bg-[#0B1325] group-hover:bg-[#1D263B]' : 'bg-[#FFFFFF] group-hover:bg-[#B8C7E6]'
                }`} />
              </div>
              <span className={`hidden sm:inline-block font-mono text-[10px] tracking-[0.22em] uppercase ${
                isLight ? 'text-[#6B6661]' : 'text-[#D3DDF2]'
              }`}>
                MENU
              </span>
            </button>
          </div>

          {/* CENTER: Brand Logo Wordmark */}
          <Link
            href="/"
            id="navbar-brand"
            aria-label="Apex Pacific Holdings — Home"
            className="text-center transition-opacity hover:opacity-90 flex items-center"
          >
            <span
              className={`block font-serif font-bold tracking-[0.30em] uppercase select-none ${
                isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]'
              }`}
              style={{ fontSize: 'clamp(0.75rem, 1.4vw, 0.95rem)' }}
            >
              APEX PACIFIC HOLDINGS
            </span>
          </Link>

          {/* RIGHT: Register Interest / Contact CTA + Theme Switcher */}
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/#contact"
              onClick={(e) => scrollToSection(e, 'contact')}
              id="nav-contact-cta"
              className={`hidden sm:inline-flex items-center gap-2 px-5 py-2 rounded-full text-[11px] font-mono tracking-[0.18em] uppercase transition-all duration-300 ${
                isLight
                  ? 'border border-[#0B1325]/15 bg-white text-[#0B1325] hover:border-[#0B1325]/40 hover:bg-[#F5F2EC] shadow-sm'
                  : 'border border-[rgba(184,199,230,0.35)] hover:border-[rgba(255,255,255,0.45)] text-[#FFFFFF] hover:text-[#E3EAF8] bg-[#FFFFFF]/[0.06] hover:bg-[rgba(184,199,230,0.08)]'
              }`}
            >
              <span>ENQUIRE</span>
            </Link>
            <CinematicThemeSwitcher />
          </div>
        </div>
      </motion.header>

      {/* ─── MOBILE FIXED BOTTOM NAVIGATION BAR ──────────────────────────── */}
      {/* Hidden strictly on Hero, slides up gracefully once entered into New Launches */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 px-2 py-2 transition-all duration-300 ease-out will-change-transform ${
          isLight
            ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10 text-[#0B1325]'
            : 'bg-[rgba(4,10,28,0.94)] border-t border-[rgba(184,199,230,0.12)] text-[#FFFFFF]'
        } ${
          showBottomNav
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          boxShadow: isLight ? '0 -10px 30px rgba(0,0,0,0.06)' : '0 -10px 30px rgba(1,4,14,0.7)',
        }}
      >
        <div className="grid grid-cols-5 items-center">
          {/* 1. HOME */}
          <Link
            href="/#home"
            onClick={(e) => {
              setActiveBottomNav('home')
              navigateToSection(e, 'home')
            }}
            className={`flex flex-col items-center justify-center py-1.5 transition-all duration-200 cursor-pointer ${
              activeBottomNav === 'home'
                ? (isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]')
                : (isLight ? 'text-[#64748B] hover:text-[#0B1325]' : 'text-[#A8B8DA] hover:text-[#FFFFFF]')
            }`}
          >
            <Home size={19} strokeWidth={activeBottomNav === 'home' ? 2.1 : 1.6} />
            <span className="text-[8.5px] sm:text-[9px] font-sans tracking-[0.16em] uppercase font-semibold mt-1">HOME</span>
            {activeBottomNav === 'home' && (
              <span className={`w-1 h-1 rounded-full mt-0.5 ${isLight ? 'bg-[#0B1325]' : 'bg-[#FFFFFF]'}`} />
            )}
          </Link>

          {/* 2. LAUNCHES */}
          <Link
            href="/#launches"
            onClick={(e) => {
              setActiveBottomNav('launches')
              navigateToSection(e, 'launches')
            }}
            className={`flex flex-col items-center justify-center py-1.5 transition-all duration-200 cursor-pointer ${
              activeBottomNav === 'launches'
                ? (isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]')
                : (isLight ? 'text-[#64748B] hover:text-[#0B1325]' : 'text-[#A8B8DA] hover:text-[#FFFFFF]')
            }`}
          >
            <Sparkles size={19} strokeWidth={activeBottomNav === 'launches' ? 2.1 : 1.6} />
            <span className="text-[8.5px] sm:text-[9px] font-sans tracking-[0.16em] uppercase font-semibold mt-1">LAUNCHES</span>
            {activeBottomNav === 'launches' && (
              <span className={`w-1 h-1 rounded-full mt-0.5 ${isLight ? 'bg-[#0B1325]' : 'bg-[#FFFFFF]'}`} />
            )}
          </Link>

          {/* 3. RESIDENCES (Takes user directly to /#collection) */}
          <Link
            href="/#collection"
            onClick={(e) => {
              setActiveBottomNav('residences')
              navigateToSection(e, 'collection')
            }}
            className={`flex flex-col items-center justify-center py-1.5 transition-all duration-200 cursor-pointer ${
              activeBottomNav === 'residences'
                ? (isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]')
                : (isLight ? 'text-[#64748B] hover:text-[#0B1325]' : 'text-[#A8B8DA] hover:text-[#FFFFFF]')
            }`}
          >
            <Building2 size={19} strokeWidth={activeBottomNav === 'residences' ? 2.1 : 1.6} />
            <span className="text-[8.5px] sm:text-[9px] font-sans tracking-[0.16em] uppercase font-semibold mt-1">RESIDENCES</span>
            {activeBottomNav === 'residences' && (
              <span className={`w-1 h-1 rounded-full mt-0.5 ${isLight ? 'bg-[#0B1325]' : 'bg-[#FFFFFF]'}`} />
            )}
          </Link>

          {/* 4. ENQUIRY */}
          <button
            type="button"
            onClick={(e) => {
              setActiveBottomNav('enquiry')
              navigateToSection(e, 'contact')
            }}
            className={`flex flex-col items-center justify-center py-1.5 transition-all duration-200 cursor-pointer ${
              activeBottomNav === 'enquiry'
                ? (isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]')
                : (isLight ? 'text-[#64748B] hover:text-[#0B1325]' : 'text-[#A8B8DA] hover:text-[#FFFFFF]')
            }`}
          >
            <MessageSquare size={19} strokeWidth={activeBottomNav === 'enquiry' ? 2.1 : 1.6} />
            <span className="text-[8.5px] sm:text-[9px] font-sans tracking-[0.16em] uppercase font-semibold mt-1">ENQUIRE</span>
            {activeBottomNav === 'enquiry' && (
              <span className={`w-1 h-1 rounded-full mt-0.5 ${isLight ? 'bg-[#0B1325]' : 'bg-[#FFFFFF]'}`} />
            )}
          </button>

          {/* 5. MORE (Opens Full-Screen Menu) */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open full-screen menu"
            className={`flex flex-col items-center justify-center py-1.5 transition-all duration-200 focus:outline-none cursor-pointer ${
              isLight ? 'text-[#64748B] hover:text-[#0B1325]' : 'text-[#A8B8DA] hover:text-[#FFFFFF]'
            }`}
          >
            <Grid2X2 size={19} strokeWidth={1.6} />
            <span className="text-[8.5px] sm:text-[9px] font-sans tracking-[0.16em] uppercase font-semibold mt-1">MORE</span>
          </button>
        </div>
      </nav>

      {/* ─── FULL-SCREEN LUXURY EDITORIAL SPLIT NAVIGATION OVERLAY ────────────────── */}
      {menuOpen && mounted && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Apex Pacific Holdings Luxury Editorial Navigation Menu"
          data-lenis-prevent
          className={cn(
            "fixed inset-0 z-[200] flex flex-col h-[100dvh] max-h-[100dvh] overflow-hidden select-none transition-colors duration-500",
            isLight
              ? "bg-[#FBF9F6] text-[#0B1325]"
              : "bg-[#040A1C] text-[#FFFFFF]"
          )}
          style={{
            background: isLight
              ? "radial-gradient(ellipse at 85% 15%, rgba(223, 186, 115, 0.12) 0%, rgba(251, 249, 246, 0.98) 60%), #FBF9F6"
              : "#040A1C",
          }}
        >
          {/* Top Bar */}
          <div className={cn(
            "flex items-center justify-between px-3.5 sm:px-8 lg:px-12 py-3 sm:py-5 border-b shrink-0 transition-colors",
            isLight ? "border-[#0B1325]/10" : "border-[rgba(184,199,230,0.12)]"
          )}>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className={cn(
                "w-1.5 h-1.5 rounded-full",
                isLight ? "bg-[#DFBA73] shadow-[0_0_8px_rgba(223,186,115,0.8)]" : "bg-[#FFFFFF]"
              )} />
              <span className={cn(
                "font-serif font-bold tracking-[0.24em] sm:tracking-[0.32em] text-[11px] sm:text-sm uppercase select-none truncate",
                isLight ? "text-[#0B1325]" : "text-[#FFFFFF]"
              )}>
                APEX PACIFIC HOLDINGS
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              <CinematicThemeSwitcher />
              <button
                ref={closeRef}
                onClick={closeMenu}
                aria-label="Close navigation menu"
                className={cn(
                  "w-8 h-8 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all duration-300 cursor-pointer",
                  isLight
                    ? "border-[#9E7B44]/30 hover:border-[#9E7B44] text-[#0B1325] hover:bg-[#9E7B44]/10"
                    : "border-[rgba(184,199,230,0.22)] hover:border-[rgba(255,255,255,0.45)] text-[#FFFFFF] hover:bg-[rgba(184,199,230,0.08)]"
                )}
              >
                <X size={16} className="sm:w-[18px] sm:h-[18px]" />
              </button>
            </div>
          </div>

          {/* Main Editorial Split-Screen Grid (Desktop & Mobile side-by-side) */}
          <div className="flex-1 w-full max-w-6xl mx-auto flex flex-row items-stretch overflow-hidden px-2.5 sm:px-6 lg:px-10 py-2 sm:py-5 lg:py-8 gap-2 sm:gap-6 lg:gap-10">
            {/* ─── LEFT COLUMN: Main Navigation Links ─── */}
            <div className="w-[47%] sm:w-[46%] lg:w-[46%] flex flex-col justify-between pr-1.5 sm:pr-5 lg:pr-8 overflow-y-auto no-scrollbar">
              {/* Directory Tag */}
              <div className="shrink-0 mb-1 sm:mb-2">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className={cn("w-2.5 sm:w-4 h-px", isLight ? "bg-[#DFBA73]" : "bg-[#FFFFFF]")} />
                  <span className={cn(
                    "font-mono text-[8.5px] sm:text-[10px] tracking-[0.22em] sm:tracking-[0.28em] uppercase font-semibold",
                    isLight ? "text-[#DFBA73]" : "text-[#B8C7E6]"
                  )}>
                    01 — 08 DIRECTORY
                  </span>
                </div>
              </div>

              {/* 7 Links */}
              <nav aria-label="Editorial Main Navigation" className="flex flex-col justify-center my-auto space-y-2 sm:space-y-3 lg:space-y-3.5">
                {previewItems.map((item, idx) => {
                  const isActive = activeIndex === idx
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => {
                        isHoveredDesktopRef.current = true
                        setActiveIndex(idx)
                      }}
                      onMouseLeave={() => {
                        isHoveredDesktopRef.current = false
                      }}
                      onFocus={() => {
                        setActiveIndex(idx)
                      }}
                      onClick={(e) => navigateToSection(e, item.id)}
                      className={cn(
                        "group relative flex items-center w-full py-1.5 sm:py-2 lg:py-2.5 text-left transition-all duration-300 cursor-pointer focus:outline-none rounded-lg",
                        isActive ? "translate-x-1 sm:translate-x-2" : "hover:translate-x-0.5 sm:hover:translate-x-1"
                      )}
                    >
                      {/* Number */}
                      <span className={cn(
                        "font-mono text-[11px] sm:text-xs lg:text-sm tracking-wider transition-colors duration-300 mr-2 sm:mr-3.5 shrink-0 font-medium",
                        isActive
                          ? (isLight ? "text-[#9E7B44] font-bold" : "text-[#B8C7E6] font-bold")
                          : (isLight ? "text-[#9E7B44]/50 group-hover:text-[#9E7B44]" : "text-[#8A9BBE] group-hover:text-[#B8C7E6]")
                      )}>
                        {item.number}
                      </span>

                      {/* Label in Luxury Serif */}
                      <span className={cn(
                        "font-serif font-bold text-[17px] sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl tracking-tight transition-all duration-300 truncate leading-tight",
                        isActive
                          ? (isLight ? "text-[#9E7B44]" : "text-[#B8C7E6]")
                          : (isLight ? "text-[#0B1325]/85 group-hover:text-[#0B1325]" : "text-[#D3DDF2] group-hover:text-[#FFFFFF]")
                      )}>
                        {item.label}
                      </span>

                      {/* Subtle active indicator dot */}
                      {isActive && (
                        <span className={cn(
                          "w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ml-1.5 sm:ml-2.5 shrink-0 animate-pulse",
                          isLight ? "bg-[#9E7B44]" : "bg-[#FFFFFF]"
                        )} />
                      )}
                    </button>
                  )
                })}
              </nav>

              {/* Left Column Bottom: Footer row */}
              <div className={cn(
                "shrink-0 pt-2 sm:pt-4 border-t flex flex-col gap-1 sm:gap-2 transition-colors",
                isLight ? "border-[#0B1325]/10" : "border-[rgba(184,199,230,0.12)]"
              )}>
                {/* Desktop: Countries + Privacy Policy */}
                <div className={cn(
                  "hidden lg:flex items-center justify-between text-[10.5px] font-mono tracking-widest uppercase",
                  isLight ? "text-[#C5A880]" : "text-[#A8B8DA]"
                )}>
                  <span className="truncate">{countryStripText}</span>
                  <Link
                    href="/privacy-policy"
                    onClick={closeMenu}
                    className={cn(
                      "transition-colors shrink-0",
                      isLight ? "hover:text-[#DFBA73]" : "hover:text-[#B8C7E6]"
                    )}
                  >
                    PRIVACY POLICY ↗
                  </Link>
                </div>

                {/* Mobile / Tablet Compact Row */}
                <div className={cn(
                  "lg:hidden flex items-center justify-between gap-1 text-[8px] sm:text-[9.5px] font-mono tracking-wider uppercase",
                  isLight ? "text-[#C5A880]" : "text-[#A8B8DA]"
                )}>
                  <button
                    type="button"
                    onClick={(e) => openContactModal(e)}
                    className={cn(
                      "transition-colors truncate",
                      isLight ? "hover:text-[#DFBA73]" : "hover:text-[#B8C7E6]"
                    )}
                  >
                    ADVISORY
                  </button>
                  <Link
                    href="/privacy-policy"
                    onClick={closeMenu}
                    className={cn(
                      "font-semibold shrink-0",
                      isLight ? "text-[#DFBA73]" : "text-[#B8C7E6]"
                    )}
                  >
                    PRIVACY POLICY ↗
                  </Link>
                </div>
              </div>
            </div>

            {/* ─── RIGHT COLUMN: Dynamic Visual Preview Showcase ─── */}
            <div className={cn(
              "w-[53%] sm:w-[54%] lg:w-[54%] flex flex-col justify-center pl-2 sm:pl-5 lg:pl-8 border-l transition-colors overflow-hidden",
              isLight ? "border-[#0B1325]/10" : "border-[rgba(184,199,230,0.12)]"
            )}>
              <div className={cn(
                "relative w-full max-w-[580px] mx-auto rounded-xl sm:rounded-2xl border transition-all duration-500 p-2 sm:p-4 lg:p-5 flex flex-col justify-between max-h-[96%]",
                isLight
                  ? "bg-white/90 border-[#9E7B44]/25 shadow-[0_15px_40px_rgba(11,19,37,0.08)]"
                  : "bg-[#071230]/90 border-[rgba(184,199,230,0.22)] shadow-[0_20px_50px_rgba(1,4,14,0.6)] backdrop-blur-md"
              )}>
                {/* Architectural Media Box */}
                <div className={cn(
                  "relative w-full rounded-lg sm:rounded-xl overflow-hidden aspect-[4/3] sm:aspect-[16/10] lg:aspect-[16/9] border transition-colors shrink-0",
                  isLight ? "border-[#0B1325]/10 bg-[#FAF8F5]" : "border-[rgba(184,199,230,0.12)] bg-[#040A1C]"
                )}>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={previewItems[activeIndex]?.id + (previewItems[activeIndex]?.mediaUrl || '')}
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 1.02 }}
                      transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
                      className="w-full h-full relative"
                    >
                      {previewItems[activeIndex]?.mediaType === 'video' ? (
                        <video
                          ref={videoRef}
                          key={previewItems[activeIndex]?.mediaUrl}
                          src={previewItems[activeIndex]?.mediaUrl}
                          poster={previewItems[activeIndex]?.poster}
                          autoPlay
                          loop
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={previewItems[activeIndex]?.mediaUrl}
                          alt={previewItems[activeIndex]?.title || 'Preview'}
                          className="w-full h-full object-cover"
                        />
                      )}
                      {/* Vignette Overlay */}
                      <div className={cn(
                        "absolute inset-0 bg-gradient-to-t to-transparent pointer-events-none",
                        isLight ? "from-black/85 via-black/20" : "from-[rgba(4,10,28,0.85)] via-[rgba(4,10,28,0.20)]"
                      )} />

                      {/* Number Tag in Top Corner */}
                      <div className={cn(
                        "absolute top-1.5 sm:top-2.5 left-1.5 sm:left-2.5 px-2 py-0.5 rounded-full backdrop-blur-md border flex items-center gap-1 font-mono text-[8px] sm:text-[9.5px] tracking-[0.2em]",
                        isLight ? "bg-black/60 border-[#DFBA73]/35 text-[#DFBA73]" : "bg-[#020617]/60 border-[rgba(184,199,230,0.30)] text-[#B8C7E6]"
                      )}>
                        <span>{previewItems[activeIndex]?.number}</span>
                        <span className="opacity-50">/</span>
                        <span className="opacity-70">{String(previewItems.length).padStart(2, '0')}</span>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Content Block Below Media */}
                <div className="mt-2 sm:mt-3 flex-1 flex flex-col justify-between min-h-0">
                  <div>
                    {/* Eyebrow */}
                    <div className={cn(
                      "font-mono text-[8px] sm:text-[9.5px] lg:text-[10.5px] tracking-[0.2em] sm:tracking-[0.25em] uppercase font-medium truncate",
                      isLight ? "text-[#DFBA73]" : "text-[#B8C7E6]"
                    )}>
                      {previewItems[activeIndex]?.eyebrow}
                    </div>

                    {/* Section Title */}
                    <h3 className={cn(
                      "font-serif text-[14px] sm:text-lg lg:text-2xl font-bold tracking-tight leading-snug line-clamp-1 mt-0.5 transition-colors",
                      isLight ? "text-[#0B1325]" : "text-[#FFFFFF]"
                    )}>
                      {previewItems[activeIndex]?.title}
                    </h3>

                    {/* Description */}
                    <p className={cn(
                      "font-sans text-[9px] sm:text-xs lg:text-sm leading-snug sm:leading-relaxed font-light line-clamp-2 sm:line-clamp-3 mt-0.5 sm:mt-1 transition-colors",
                      isLight ? "text-[#4A5568]" : "text-[#D3DDF2]"
                    )}>
                      {previewItems[activeIndex]?.description}
                    </p>
                  </div>

                  {/* Bottom: Rotation Progress Indicator + Explore Link */}
                  <div className={cn(
                    "flex items-center justify-between gap-1 pt-1.5 sm:pt-3 mt-1 sm:mt-2 border-t",
                    isLight ? "border-black/[0.08]" : "border-[rgba(184,199,230,0.12)]"
                  )}>
                    {/* 7 Auto-rotation Indicator Ticks */}
                    <div className="flex items-center gap-1 sm:gap-1.5" aria-hidden="true">
                      {previewItems.map((_, dotIdx) => (
                        <button
                          key={dotIdx}
                          type="button"
                          onClick={() => {
                            isHoveredDesktopRef.current = true
                            setActiveIndex(dotIdx)
                          }}
                          aria-label={`Show ${previewItems[dotIdx]?.label} preview`}
                          className={cn(
                            "h-1 sm:h-1.5 rounded-full transition-all duration-300 cursor-pointer",
                            activeIndex === dotIdx
                              ? (isLight ? "w-3.5 sm:w-5 bg-[#9E7B44]" : "w-3.5 sm:w-5 bg-[#FFFFFF]")
                              : (isLight ? "w-1 sm:w-1.5 bg-black/15 hover:bg-black/30" : "w-1 sm:w-1.5 bg-[rgba(184,199,230,0.20)] hover:bg-[rgba(184,199,230,0.40)]")
                          )}
                        />
                      ))}
                    </div>

                    {/* Direct Explore CTA Button */}
                    <button
                      type="button"
                      onClick={(e) => navigateToSection(e, previewItems[activeIndex]?.id || 'home')}
                      className={cn(
                        "inline-flex items-center gap-1 text-[8.5px] sm:text-[10px] lg:text-[11px] font-mono tracking-[0.18em] uppercase transition-all duration-300 font-semibold cursor-pointer group hover:translate-x-0.5",
                        isLight ? "text-[#9E7B44] hover:text-[#0B1325]" : "text-[#B8C7E6] hover:text-[#FFFFFF]"
                      )}
                    >
                      <span className="truncate">{previewItems[activeIndex]?.actionLabel || 'EXPLORE'}</span>
                      <ArrowRight size={10} className="transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

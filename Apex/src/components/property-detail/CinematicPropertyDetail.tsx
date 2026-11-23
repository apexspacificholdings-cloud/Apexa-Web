'use client'

import React, { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { OrbitalLoader } from '@/components/ui/orbital-loader'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Check,
  ShieldCheck,
  Sparkles,
  Building,
  Phone,
  Mail,
  Calendar,
} from 'lucide-react'
import { Navigation } from '@/components/layout/Navigation'
import { Footer } from '@/components/layout/Footer'
import { GatewayFlow } from '@/components/ui/gateway-flow'
import { CircularTestimonials, Testimonial } from '@/components/ui/circular-testimonials'
import { useTheme } from '@/components/providers/ThemeProvider'
import { themeTokens } from '@/lib/theme'
import { cn } from '@/lib/utils'

interface PropertyDetailData {
  id: string
  slug: string
  name: string
  cardLabel?: string
  country?: string
  city?: string
  cityName?: string
  locationLine?: string
  mapUrl?: string | null
  latitude?: number | null
  longitude?: number | null
  type?: string
  beds?: string | number
  baths?: string | number
  area?: string
  price?: string
  tagline?: string
  shortDescription?: string
  description?: string
  highlights?: string[]
  image?: string
  gallery?: string[]
  galleryItems?: Array<{ url: string; alt?: string; description?: string }>
  mainVideoUrl?: string | null
  mainVideoThumb?: string | null
  mainVideoMobileUrl?: string | null
  mainVideoMobileThumb?: string | null
  isFeaturedLaunch?: boolean
  services?: any[]
}

export interface CinematicPropertyDetailProps {
  property: PropertyDetailData
  backHref?: string
}

export function CinematicPropertyDetail({ property, backHref }: CinematicPropertyDetailProps) {
  const router = useRouter()
  const { isLight } = useTheme()
  const containerRef = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const section1Ref = useRef<HTMLElement>(null)
  const section2Ref = useRef<HTMLElement>(null)
  const section3Ref = useRef<HTMLElement>(null)
  const section4Ref = useRef<HTMLElement>(null)

  const isFeaturedLaunch = Boolean(property.isFeaturedLaunch)

  // Context-aware origin detection for reverse routing
  const [originSection, setOriginSection] = useState<'launches' | 'spaces' | 'collection' | 'services' | null>(
    isFeaturedLaunch ? 'launches' : 'collection'
  )

  const [isMobileDevice, setIsMobileDevice] = useState(false)
  useEffect(() => {
    const checkViewport = () => setIsMobileDevice(window.innerWidth <= 1024)
    checkViewport()
    window.addEventListener('resize', checkViewport)
    window.addEventListener('orientationchange', checkViewport)
    return () => {
      window.removeEventListener('resize', checkViewport)
      window.removeEventListener('orientationchange', checkViewport)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const from = params.get('from')
    if (from === 'launches' || from === 'spaces' || from === 'collection' || from === 'services') {
      setOriginSection(from)
      try {
        sessionStorage.setItem('apex_from_section', from)
      } catch {}
    } else {
      try {
        const stored = sessionStorage.getItem('apex_from_section') as any
        if (stored) {
          setOriginSection(stored)
        } else if (document.referrer.includes('launches') || isFeaturedLaunch) {
          setOriginSection('launches')
        } else if (document.referrer.includes('spaces')) {
          setOriginSection('spaces')
        }
      } catch {}
    }
  }, [isFeaturedLaunch])

  // Calculate dynamic back route based on where user actually came from
  let targetBackHref = backHref || '/#collection'
  let targetBackLabel = 'Residences'

  if (originSection === 'launches') {
    targetBackHref = '/#launches'
    targetBackLabel = 'Launches'
  } else if (originSection === 'spaces') {
    targetBackHref = '/#spaces'
    targetBackLabel = 'Spaces'
  } else if (originSection === 'collection') {
    targetBackHref = backHref || '/#collection'
    targetBackLabel = 'Residences'
  } else if (originSection === 'services') {
    targetBackHref = '/#services'
    targetBackLabel = 'Services'
  }

  // 1. Video resolution (art-directed mobile cut vs desktop 16:9, database media only)
  const videoSrc = (isMobileDevice && property.mainVideoMobileUrl)
    ? property.mainVideoMobileUrl
    : (property.mainVideoUrl || property.mainVideoMobileUrl || null)
  const heroFallbackImage = (isMobileDevice && property.mainVideoMobileThumb)
    ? property.mainVideoMobileThumb
    : (property.mainVideoThumb || property.image || property.mainVideoMobileThumb || null)

  // 2. Highlights from database only
  const highlights = Array.isArray(property.highlights) ? property.highlights : []

  // 3. Prepare images for CircularTestimonials from database media only
  const rawImages = Array.from(
    new Set([property.image, ...(property.gallery || [])].filter(Boolean) as string[])
  )

  const customItems = property.galleryItems && property.galleryItems.length > 0 ? property.galleryItems : []

  const testimonialsData: Testimonial[] =
    customItems.length > 0
      ? customItems.map((item, idx) => {
          const label = item.alt?.trim() || `${property.name} · Space 0${idx + 1}`
          const quote = item.description?.trim() || highlights[idx] || property.shortDescription || property.description || ''
          return {
            src: encodeURI(item.url),
            name: label,
            designation: `${property.name} · Space 0${idx + 1}`,
            quote,
          }
        })
      : rawImages.map((imgUrl, idx) => ({
          src: encodeURI(imgUrl),
          name: `${property.name} · Space 0${idx + 1}`,
          designation: [property.city, property.country].filter(Boolean).join(', ') || property.name,
          quote: highlights[idx] || property.shortDescription || property.description || '',
        }))

  // 4. Form state for Section 4
  const [formName, setFormName] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formMessage, setFormMessage] = useState(
    `I would like to register confidential interest and request a private dossier for ${property.name}.`
  )
  const [formConsent, setFormConsent] = useState(true)
  const [formHoneypot, setFormHoneypot] = useState('')
  const [formLoading, setFormLoading] = useState(false)
  const [formSubmitted, setFormSubmitted] = useState(false)
  const [enquiryRef, setEnquiryRef] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])
  const [isGsapReady, setIsGsapReady] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Safety fallback timer ensuring loading overlay always dismisses cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsGsapReady(true)
    }, 150)
    return () => clearTimeout(timer)
  }, [])

  // GSAP ScrollTrigger Master Overlay Stack:
  // - Desktop (>= 1024px): Full cinematic pinned overlay stack (Section 2, 3, 4 slide up as cards)
  // - Mobile / Tablet (< 1024px): Natural continuous flowing layout so long descriptions, taglines,
  //   spaces and forms can be read and interacted with cleanly without clipping or text going inside.
  useIsomorphicLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger)
    ScrollTrigger.config({ ignoreMobileResize: true })

    const container = containerRef.current
    const pinEl = pinRef.current
    const s1 = section1Ref.current
    const s2 = section2Ref.current
    const s3 = section3Ref.current
    const s4 = section4Ref.current

    if (!container || !pinEl || !s1 || !s2 || !s3 || !s4) {
      setIsGsapReady(true)
      return
    }

    const ctx = gsap.context(() => {
<<<<<<< HEAD
      const isMob = window.innerWidth < 768
      const scrollDist = isMob ? 2800 : 3200

      // Set initial state
      gsap.set(s1, { yPercent: 0, opacity: 1 })
      gsap.set(s2, { yPercent: 100, opacity: 1 })
      gsap.set(s3, { yPercent: 100, opacity: 1 })
      gsap.set(s4, { yPercent: 100, opacity: 1 })
=======
      const mm = gsap.matchMedia()

      // DESKTOP ONLY: >= 1024px -> Pinned cinematic stacked card overlay experience
      mm.add("(min-width: 1024px)", () => {
        const scrollDist = 3000
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5

        // Set initial state for desktop stacked cards
        gsap.set(s1, { yPercent: 0, opacity: 1 })
        gsap.set(s2, { yPercent: 100, opacity: 1 })
        gsap.set(s3, { yPercent: 100, opacity: 1 })
        gsap.set(s4, { yPercent: 100, opacity: 1 })

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: container,
            start: 'top top',
            end: `+=${scrollDist}`,
            pin: pinEl,
            pinSpacing: true,
            scrub: 0.85,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        })

        // STAGE 1: Section 2 (Property Specs, Price, Highlights) slides up over Section 1
        tl.to(s2, {
          yPercent: 0,
          duration: 1.0,
          ease: 'power2.out',
        })
        tl.to({}, { duration: 0.3 })

        // STAGE 2: Section 3 (Architectural Spaces & Finishes) slides up over Section 2 while Section 2 fades
        tl.to(s3, {
          yPercent: 0,
          duration: 1.0,
          ease: 'power2.out',
        }, 'stage2')
        tl.to(s2, {
          opacity: 0,
          duration: 0.5,
          ease: 'power1.out',
        }, 'stage2+=0.4')
        tl.to({}, { duration: 0.35 })

        // STAGE 3: Section 4 (Enquiry Form) slides up over Section 3 while Section 3 fades
        tl.to(s4, {
          yPercent: 0,
          duration: 1.0,
          ease: 'power2.out',
        }, 'stage3')
        tl.to(s3, {
          opacity: 0,
          duration: 0.5,
          ease: 'power1.out',
        }, 'stage3+=0.4')
        tl.to({}, { duration: 0.4 })
      })

      // MOBILE & TABLET (< 1024px): Natural continuous flowing page
      mm.add("(max-width: 1023px)", () => {
        gsap.set([s1, s2, s3, s4], {
          clearProps: 'transform,yPercent,opacity,visibility',
        })
      })
<<<<<<< HEAD
      // Reading hold on Section 2 so mobile users can comfortably read specs & long description
      tl.to({}, { duration: isMob ? 0.8 : 0.5 })

      // STAGE 2: Section 3 (Architectural Spaces & Finishes) slides up over Section 2
      // Section 2 smoothly dissolves away to eliminate awkward text collisions
      tl.to(s3, {
        yPercent: 0,
        duration: 1.0,
        ease: 'power2.out',
      }, 'stage2')
      tl.to(s2, {
        opacity: 0,
        yPercent: -15,
        duration: 0.6,
        ease: 'power1.out',
      }, 'stage2')
      // Reading & interaction hold on Section 3 carousel
      tl.to({}, { duration: isMob ? 0.8 : 0.5 })

      // STAGE 3: Section 4 (Enquiry Form) slides up over Section 3
      tl.to(s4, {
        yPercent: 0,
        duration: 1.0,
        ease: 'power2.out',
      }, 'stage3')
      tl.to(s3, {
        opacity: 0,
        yPercent: -15,
        duration: 0.6,
        ease: 'power1.out',
      }, 'stage3')
      tl.to({}, { duration: 0.5 })
=======
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5

      ScrollTrigger.refresh()
      setIsGsapReady(true)
    })

    setIsGsapReady(true)
    return () => ctx.revert()
  }, [])

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (formHoneypot) return

    if (!formName.trim() || !formEmail.trim() || !formPhone.trim()) {
      setFormError('Please complete all required fields.')
      return
    }

    setFormLoading(true)
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName.trim(),
          email: formEmail.trim(),
          phone: formPhone.trim().startsWith('+') ? formPhone.trim() : `+${formPhone.replace(/\D/g, '')}`,
          service: 'Luxury Villas',
          message: formMessage.trim(),
          propertyId: property.id,
          consent: formConsent,
        }),
      })

      const data = await res.json()
      if (res.ok && data.success) {
        setEnquiryRef(data.enquiryRef || data.enquiryId || 'APX-CONFIDENTIAL')
        setFormSubmitted(true)
      } else {
        setFormError(data.error || 'Unable to register enquiry. Please retry.')
      }
    } catch {
      setFormError('Connection error. Please try again or contact our private advisory directly.')
    } finally {
      setFormLoading(false)
    }
  }

  // Format specifications line from available DB values only
  const bedsStr = property.beds != null && String(property.beds).trim() !== '' ? String(property.beds).trim() : ''
  const bedsText = bedsStr ? (bedsStr.toLowerCase().includes('bed') ? bedsStr : `${bedsStr} Bedrooms`) : ''
  const bathsStr = property.baths != null && String(property.baths).trim() !== '' ? String(property.baths).trim() : ''
  const bathsText = bathsStr ? (bathsStr.toLowerCase().includes('bath') ? bathsStr : `${bathsStr} Baths`) : ''
  const areaText = property.area ? String(property.area).trim() : ''
  const specsLine = [bedsText, bathsText, areaText].filter(Boolean).join(' · ')
  const priceDisplay = property.price ? String(property.price).trim() : ''

  return (
    <div className={cn("relative w-full max-w-[100vw] overflow-x-hidden selection:bg-[#7DD3FC]/20 selection:text-white transition-colors duration-300", themeTokens.propertyDetail.pageBg(isLight))}>
      {/* Top Fixed Navigation */}
      <Navigation />

      {/* =========================================================================
          MASTER PINNED OVERLAY SCROLL CONTAINER
          - Handled by GSAP ScrollTrigger
          - Pinned firmly at top: 0
          - Section 1: Hero Video
          - Section 2: Property Details (Overlay card rising from bottom, pinned)
          - Section 3: Architectural Spaces & Finishes (Overlay card rising from bottom, pinned)
          - Section 4: Enquiry About This Property (Overlay card rising from bottom, pinned)
      ========================================================================= */}
      <div ref={containerRef} className="relative w-full overflow-x-hidden">
        <div
          ref={pinRef}
          className={cn(
            "relative w-full transition-colors duration-300",
            "h-auto lg:h-screen lg:overflow-hidden",
            isLight ? "bg-[#FBF9F6]" : "bg-[#040810]"
          )}
        >
          {/* =========================================================================
              SECTION 1: FULL-SCREEN PROPERTY VIDEO (PINNED HERO)
          ========================================================================= */}
          <section
            ref={section1Ref}
            id="property-hero-video"
            className="relative w-full h-[100dvh] min-h-[600px] lg:absolute lg:inset-0 lg:h-full z-10 overflow-hidden bg-black flex items-center justify-center"
          >
            {videoSrc ? (
              <video
                key={videoSrc}
                src={encodeURI(videoSrc)}
                poster={heroFallbackImage || undefined}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            ) : heroFallbackImage ? (
              <img
                src={encodeURI(heroFallbackImage)}
                alt={property.name}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            ) : (
              <div className="absolute inset-0 bg-[#040810]" />
            )}

            {/* Cinematic gradient vignette */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#040810]/80 via-black/30 to-black/50 pointer-events-none" />

            {/* Dynamic Discrete Back Pill (Top Left, context-aware reverse routing) */}
            <div className="absolute top-24 left-6 sm:left-12 z-20">
              <Link
                href={targetBackHref}
                onClick={(e) => {
                  e.preventDefault()
                  if (typeof window !== 'undefined') {
                    router.push(targetBackHref)
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-mono uppercase tracking-[0.2em] transition-all cursor-pointer group",
                  themeTokens.propertyDetail.backButton(isLight)
                )}
              >
                <ArrowLeft size={12} className="group-hover:-translate-x-0.5 transition-transform" />
                <span>Back to {targetBackLabel}</span>
              </Link>
            </div>

            {/* Cinematic Property Name Hero Title — Refined Bespoke Typography */}
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-start sm:justify-center text-center px-6 pt-32 sm:pt-0 pointer-events-none">
              <motion.div
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
                className="max-w-5xl"
              >
                <h1 className="font-serif font-bold text-4xl sm:text-6xl md:text-7xl lg:text-9xl text-white tracking-[0.03em] leading-tight drop-shadow-[0_4px_35px_rgba(0,0,0,0.95)]">
                  {property.name}
                </h1>
              </motion.div>
            </div>

            {/* Left-Side Luxury Architectural Feature Panel & Real Estate Actions */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.9, delay: 0.35, ease: 'easeOut' }}
              className="absolute left-3 right-3 sm:left-8 md:left-12 lg:left-16 bottom-[calc(env(safe-area-inset-bottom)+102px)] sm:bottom-16 lg:bottom-20 z-25 max-w-sm sm:max-w-md pointer-events-auto"
            >
              <div className={cn("rounded-2xl p-3 sm:p-5 transition-all duration-300", themeTokens.propertyDetail.heroCard(isLight))}>
                {/* Architectural Style Tag */}
                <div className="flex items-center gap-2 mb-1">
                  <span className={cn("w-3.5 h-px transition-colors duration-300", themeTokens.propertyDetail.heroCardTagLine(isLight))} />
                  <span className={cn("font-mono text-[9px] sm:text-[10px] tracking-[0.25em] uppercase font-medium transition-colors duration-300", themeTokens.propertyDetail.heroCardTag(isLight))}>
                    {property.type || 'ARCHITECTURAL RESIDENCE'} · {property.city || property.cityName || 'DUBAI'}
                  </span>
                </div>

                {/* Curated Editorial Description */}
                <p className={cn("font-sans text-[11px] sm:text-sm font-light leading-relaxed mb-2 sm:mb-2.5 line-clamp-2 sm:line-clamp-3 transition-colors duration-300", themeTokens.propertyDetail.heroCardDesc(isLight))}>
                  {property.shortDescription || property.tagline || 'Sculptural architectural landmark elevated with private terraces, infinity horizons, and bespoke finishes.'}
                </p>

                {/* Two Action Buttons: Architectural Spaces & Explore via Map */}
                <div className="flex flex-col gap-1.5 sm:gap-2">
                  {/* Button 1: Architectural Spaces & Finishes (Scrolls smoothly to Section 3) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (window.innerWidth < 1024) {
                        const s3 = document.getElementById('property-images-section')
                        if (s3) {
                          s3.scrollIntoView({ behavior: 'smooth' })
                        }
                      } else if (containerRef.current) {
                        const scrollDist = 900
                        const targetY = containerRef.current.offsetTop + scrollDist * 0.63
                        const lenis = (window as unknown as { __lenis?: { scrollTo: (target: number, opts?: { duration?: number }) => void } }).__lenis
                        if (lenis) {
                          lenis.scrollTo(targetY, { duration: 1.0 })
                        } else {
                          window.scrollTo({ top: targetY, behavior: 'smooth' })
                        }
                      }
                    }}
                    className={cn(
                      "w-full inline-flex items-center justify-between gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2.5 rounded-xl font-mono text-[9px] sm:text-[11px] tracking-[0.14em] sm:tracking-[0.16em] uppercase transition-all duration-300 shadow-md group cursor-pointer",
                      themeTokens.propertyDetail.heroCardButton1(isLight)
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles size={12} className={cn("transition-colors shrink-0", isLight ? "text-[#0B1325]" : "text-sky-300 group-hover:text-black")} />
                      <span className="truncate">Architectural Spaces &amp; Finishes</span>
                    </div>
                    <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform shrink-0" />
                  </button>

                  {/* Button 2: Explore via Map */}
                  <a
                    href={
                      property.mapUrl ||
                      (property.latitude && property.longitude
                        ? `https://www.google.com/maps/search/?api=1&query=${property.latitude},${property.longitude}`
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${property.name} ${property.locationLine || property.cityName || property.city || ''} ${property.country || ''}`)}`)
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "w-full inline-flex items-center justify-between gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2.5 rounded-xl font-mono text-[9px] sm:text-[11px] tracking-[0.14em] sm:tracking-[0.16em] uppercase transition-all duration-300 shadow-md group cursor-pointer",
                      themeTokens.propertyDetail.heroCardButton2(isLight)
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <MapPin size={12} className={cn("transition-colors shrink-0", isLight ? "text-[#0B1325]" : "text-[#7DD3FC]")} />
                      <span className="truncate">Explore via Map</span>
                    </div>
                    <ArrowUpRight size={13} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                  </a>
                </div>
              </div>
            </motion.div>
          </section>

          {/* =========================================================================
              SECTION 2: PROPERTY DETAILS SECTION
              - Desktop (>= 1024px): Pinned overlay sliding up over Section 1
              - Mobile (< 1024px): Natural flowing section allowing comfortable reading
                of long descriptions, taglines, and highlights without clipping.
              - Background animation: 21.dev GatewayFlow
          ========================================================================= */}
          <section
            ref={section2Ref}
            id="property-details-section"
            style={{ backgroundColor: isLight ? '#FBF9F6' : '#040810' }}
            className={cn(
<<<<<<< HEAD
              "absolute inset-0 w-full h-full z-20 overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col justify-start sm:justify-center items-center pt-20 sm:pt-20 pb-[calc(env(safe-area-inset-bottom)+85px)] sm:pb-8 px-4 transition-colors duration-300",
=======
              "w-full transition-colors duration-300",
              "relative min-h-[100dvh] z-20 flex flex-col justify-start lg:justify-center items-center pt-24 pb-28 px-4",
              "lg:absolute lg:inset-0 lg:h-full lg:overflow-y-auto lg:overflow-x-hidden no-scrollbar lg:pt-16 sm:lg:pt-20 lg:pb-8",
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
              themeTokens.propertyDetail.sectionContainer(isLight)
            )}
          >
            {/* 21.dev GatewayFlow Background Animation */}
            <div className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-hidden opacity-90 transition-opacity duration-300">
              <GatewayFlow
                key={isLight ? "gateway-light" : "gateway-dark"}
                mode={isLight ? "light" : "dark"}
                speed={0.85}
                density={1}
                size={1.1}
                opacity={1}
                className="w-full h-full"
              />
            </div>

            {/* Ambient Radial Vignette for framing */}
            <div className={cn(
              "absolute inset-0 z-1 pointer-events-none transition-all duration-500",
              isLight
                ? "bg-[radial-gradient(ellipse_at_center,rgba(251,249,246,0.80)_0%,rgba(251,249,246,0.25)_55%,rgba(251,249,246,0.70)_100%)]"
                : "bg-[radial-gradient(ellipse_at_center,rgba(4,8,16,0.80)_0%,rgba(4,8,16,0.25)_55%,rgba(4,8,16,0.70)_100%)]"
            )} />

            {/* Soft Typography Legibility Halo */}
            <div className={cn(
              "absolute inset-0 max-w-3xl mx-auto my-auto h-96 rounded-full blur-3xl pointer-events-none z-[5] transition-colors duration-500",
              isLight ? "bg-[#FBF9F6]/90" : "bg-[#040810]/90"
            )} />

            {/* Centered Luxury Details Container */}
<<<<<<< HEAD
            <div className="relative z-10 max-w-4xl w-full mx-auto px-4 sm:px-10 py-3 sm:py-12 md:py-16 text-center flex flex-col items-center justify-center">
=======
            <div className="relative z-10 max-w-4xl w-full mx-auto px-4 sm:px-10 py-4 sm:py-8 lg:py-16 text-center flex flex-col items-center justify-center">
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
              {/* Location & Name Header */}
              <div className="flex items-center justify-center gap-3 mb-2 sm:mb-4">
                <span className={cn("w-6 sm:w-10 h-px transition-colors duration-300", themeTokens.propertyDetail.labelLine(isLight))} />
                <span className={cn("font-mono text-[10px] sm:text-xs uppercase tracking-[0.3em] font-semibold transition-colors duration-300", themeTokens.propertyDetail.label(isLight))}>
                  {property.city ? `${property.city}, ` : ''}{property.country || 'UNITED ARAB EMIRATES'} · {property.name}
                </span>
                <span className={cn("w-6 sm:w-10 h-px transition-colors duration-300", themeTokens.propertyDetail.labelLine(isLight))} />
              </div>

              {/* Specs line */}
              {specsLine && (
                <p className={cn("font-mono text-xs sm:text-sm md:text-base font-medium tracking-wider mb-1.5 sm:mb-2 transition-colors duration-300", themeTokens.propertyDetail.specs(isLight))}>
                  {specsLine}
                </p>
              )}

              {/* Price Display */}
              {priceDisplay && (
                <h2 className={cn("heading-display text-2xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-3 sm:mb-6 transition-colors duration-300", themeTokens.propertyDetail.price(isLight))}>
                  {priceDisplay}
                </h2>
              )}

              {/* Description paragraph */}
              {(property.description || property.shortDescription) && (
                <p className={cn("font-sans text-xs sm:text-sm md:text-base font-normal leading-relaxed max-w-2xl mx-auto mb-4 sm:mb-8 text-pretty transition-colors duration-300", themeTokens.propertyDetail.description(isLight))}>
                  {property.description || property.shortDescription}
                </p>
              )}

              {/* Highlights bullet points */}
              {highlights.length > 0 && (
                <div className={cn("w-full max-w-2xl mx-auto pt-3 sm:pt-6 border-t transition-colors duration-300", isLight ? "border-[#0B1325]/10" : "border-white/10")}>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 text-left">
                    {highlights.map((h, i) => (
                      <li key={i} className={cn("flex items-start gap-2.5 text-xs sm:text-[13px] font-light leading-snug transition-colors duration-300", themeTokens.propertyDetail.highlightItem(isLight))}>
                        <span className={cn("w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 transition-all duration-300", themeTokens.propertyDetail.highlightDot(isLight))} />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* =========================================================================
              SECTION 3: ARCHITECTURAL SPACES & FINISHES
              - Desktop (>= 1024px): Pinned overlay sliding up over Section 2
              - Mobile (< 1024px): Natural flowing section, crisp header, 3D carousel
                with fully visible space title and quote.
          ========================================================================= */}
          <section
            ref={section3Ref}
            id="property-images-section"
            style={{ backgroundColor: isLight ? '#FBF9F6' : '#060D1A' }}
            className={cn(
<<<<<<< HEAD
              "absolute inset-0 w-full h-full z-30 overflow-y-auto overflow-x-hidden sm:overflow-hidden flex flex-col justify-start sm:justify-center items-center pt-16 sm:pt-20 pb-20 sm:pb-8 px-2 sm:px-8 transition-colors duration-300",
              themeTokens.propertyDetail.showcaseContainer(isLight)
            )}
          >
            {/* Subtle Ambient Background Gradients (Desktop only to prevent masking mobile headings) */}
            <div className={cn(
              "hidden sm:block absolute top-0 inset-x-0 h-40 pointer-events-none transition-colors duration-300",
=======
              "w-full transition-colors duration-300",
              "relative min-h-[100dvh] z-30 flex flex-col justify-start lg:justify-center items-center pt-20 pb-28 px-4",
              "lg:absolute lg:inset-0 lg:h-full lg:overflow-hidden lg:py-10 lg:px-8",
              themeTokens.propertyDetail.showcaseContainer(isLight)
            )}
          >
            {/* Subtle Ambient Background Gradients — desktop only to prevent text masking on mobile */}
            <div className={cn(
              "hidden lg:block absolute top-0 inset-x-0 h-40 pointer-events-none transition-colors duration-300",
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
              isLight ? "bg-gradient-to-b from-[#FBF9F6] to-transparent" : "bg-gradient-to-b from-[#040810] to-transparent"
            )} />
            <div className="absolute -top-32 right-12 w-96 h-96 bg-sky-500/5 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-32 left-12 w-96 h-96 bg-sky-500/5 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 w-full max-w-6xl mx-auto px-2 sm:px-8 flex flex-col items-center">
              {/* Section Header */}
              <div className="text-center mb-2 sm:mb-8 max-w-2xl px-4">
                <span className={cn(
                  "font-mono text-[9px] sm:text-xs uppercase tracking-[0.25em] block mb-1 sm:mb-1.5 transition-colors duration-300",
                  themeTokens.propertyDetail.label(isLight)
                )}>
                  Curated Residence Showcase
                </span>
                <h3 className={cn(
                  "heading-display text-xl sm:text-3xl md:text-4xl font-bold tracking-wide transition-colors duration-300",
                  themeTokens.propertyDetail.showcaseTitle(isLight)
                )}>
                  Architectural Spaces &amp; Finishes
                </h3>
              </div>

              {/* Circular 3D Interactive Testimonials / Features Carousel */}
              <div className="w-full">
                {testimonialsData.length > 0 ? (
                  <CircularTestimonials
                    testimonials={testimonialsData}
                    autoplay={testimonialsData.length > 1}
                    colors={{
                      name: isLight ? '#0B1325' : '#F8FAFC',
                      designation: isLight ? '#6B6661' : '#7DD3FC',
                      testimony: isLight ? '#6B6661' : '#CBD5E1',
                      arrowBackground: isLight ? '#FFFFFF' : '#040810',
                      arrowForeground: isLight ? '#0B1325' : '#F8FAFC',
                      arrowHoverBackground: isLight ? '#F5F2EC' : '#38BDF8',
                      arrowBorder: isLight ? 'rgba(11, 19, 37, 0.2)' : 'rgba(255, 255, 255, 0.15)',
                    }}
                    fontSizes={{
                      name: isMobileDevice ? '1.35rem' : '1.75rem',
                      designation: isMobileDevice ? '0.72rem' : '0.8rem',
                      quote: isMobileDevice ? '0.85rem' : '0.95rem',
                    }}
                  />
                ) : (
                  <div className="py-12 text-center">
                    <p className={cn("font-mono text-xs uppercase tracking-[0.2em]", themeTokens.propertyDetail.label(isLight))}>
                      Gallery media pending upload in Admin Panel
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* =========================================================================
              SECTION 4: ENQUIRY SECTION
              - Desktop (>= 1024px): Pinned overlay sliding up over Section 3
              - Mobile (< 1024px): Natural flowing section with ample bottom spacing
                above mobile navigation bar.
          ========================================================================= */}
          <section
            ref={section4Ref}
            id="property-enquiry-section"
            style={{ backgroundColor: isLight ? '#FBF9F6' : '#040810' }}
            className={cn(
<<<<<<< HEAD
              "absolute inset-0 w-full h-full z-40 overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col justify-start sm:justify-center items-center pt-16 sm:pt-20 pb-[calc(env(safe-area-inset-bottom)+85px)] sm:pb-8 px-4 sm:px-6 transition-colors duration-300",
=======
              "w-full transition-colors duration-300",
              "relative min-h-[100dvh] z-40 flex flex-col justify-start lg:justify-center items-center pt-20 pb-32 px-4",
              "lg:absolute lg:inset-0 lg:h-full lg:overflow-y-auto lg:overflow-x-hidden no-scrollbar lg:pt-16 sm:lg:pt-20 lg:pb-8 lg:px-6",
>>>>>>> 52536b72fa22c2966971cbcb0c19378b6a0eeec5
              themeTokens.propertyDetail.sectionContainer(isLight)
            )}
          >
            {/* Ambient glow */}
            <div className={cn(
              "absolute inset-0 pointer-events-none transition-opacity duration-300",
              isLight ? "opacity-0" : "bg-[radial-gradient(circle_at_50%_30%,rgba(56,189,248,0.06)_0%,transparent_70%)] opacity-100"
            )} />

            <div className="relative z-10 max-w-3xl w-full mx-auto">
              {/* Header */}
              <div className="text-center mb-4 sm:mb-6">
                <div className={cn(
                  "inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-mono tracking-widest uppercase mb-2 transition-colors duration-300",
                  themeTokens.propertyDetail.enquiryBadge(isLight)
                )}>
                  <Sparkles size={12} />
                  <span>Private Acquisition Desk</span>
                </div>
                <h2 className={cn(
                  "heading-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-1 transition-colors duration-300",
                  themeTokens.propertyDetail.enquiryTitle(isLight)
                )}>
                  Enquire About This Property
                </h2>
                <p className={cn(
                  "font-sans text-xs sm:text-sm font-light max-w-lg mx-auto transition-colors duration-300",
                  themeTokens.propertyDetail.enquiryDesc(isLight)
                )}>
                  Direct connection with our senior partners for {property.name}. Receive the comprehensive property dossier and confidential schedule of private viewings.
                </p>
              </div>

              {/* Form Card */}
              <div className={cn(
                "rounded-2xl p-4 sm:p-8 backdrop-blur-xl transition-all duration-300",
                themeTokens.propertyDetail.enquiryCard(isLight)
              )}>
                {formSubmitted ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="py-10 text-center flex flex-col items-center"
                  >
                    <div className="w-16 h-16 rounded-full border border-sky-400 bg-sky-400/10 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(56,189,248,0.3)]">
                      <Check size={28} className="text-[#7DD3FC]" strokeWidth={2} />
                    </div>
                    <h3 className={cn("heading-display text-2xl sm:text-3xl font-bold mb-2 transition-colors", themeTokens.propertyDetail.enquiryTitle(isLight))}>
                      Enquiry Registered Confidentially
                    </h3>
                    <p className={cn("text-sm max-w-md mx-auto mb-6 leading-relaxed transition-colors", themeTokens.propertyDetail.enquiryDesc(isLight))}>
                      Thank you for registering interest in <strong className={isLight ? "text-[#0B1325]" : "text-white"}>{property.name}</strong>. Our private advisory desk has been notified and will reach out directly.
                    </p>
                    {enquiryRef && (
                      <div className={cn(
                        "inline-flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-xs mb-6",
                        isLight ? "bg-black/5 border border-black/10 text-[#0B1325]" : "bg-white/[0.04] border border-white/10 text-[#7DD3FC]"
                      )}>
                        <span className="opacity-40 uppercase">Ref:</span>
                        <span className="font-semibold">{enquiryRef}</span>
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <form onSubmit={handleEnquirySubmit} className="space-y-3.5">
                    {/* Honeypot anti-spam */}
                    <input
                      type="text"
                      name="honeypot"
                      value={formHoneypot}
                      onChange={(e) => setFormHoneypot(e.target.value)}
                      className="hidden"
                      tabIndex={-1}
                      autoComplete="off"
                    />

                    {formError && (
                      <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                        {formError}
                      </div>
                    )}

                    {/* Row 1: Full Name */}
                    <div>
                      <label className={cn("block text-[11px] font-mono tracking-wider uppercase mb-1.5 transition-colors duration-300", themeTokens.propertyDetail.formLabel(isLight))}>
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="e.g. Lord Alexander Wright"
                        className={cn(
                          "w-full px-3.5 py-2.5 rounded-lg text-xs sm:text-sm focus:outline-none transition-colors",
                          themeTokens.propertyDetail.formInput(isLight)
                        )}
                      />
                    </div>

                    {/* Row 2: Email & Phone */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className={cn("block text-[11px] font-mono tracking-wider uppercase mb-1.5 transition-colors duration-300", themeTokens.propertyDetail.formLabel(isLight))}>
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={formEmail}
                          onChange={(e) => setFormEmail(e.target.value)}
                          placeholder="name@example.com"
                          className={cn(
                            "w-full px-3.5 py-2.5 rounded-lg text-xs sm:text-sm focus:outline-none transition-colors",
                            themeTokens.propertyDetail.formInput(isLight)
                          )}
                        />
                      </div>

                      <div>
                        <label className={cn("block text-[11px] font-mono tracking-wider uppercase mb-1.5 transition-colors duration-300", themeTokens.propertyDetail.formLabel(isLight))}>
                          Phone (+Country Code) *
                        </label>
                        <input
                          type="tel"
                          required
                          value={formPhone}
                          onChange={(e) => setFormPhone(e.target.value)}
                          placeholder="+971 50 123 4567"
                          className={cn(
                            "w-full px-3.5 py-2.5 rounded-lg text-xs sm:text-sm focus:outline-none transition-colors",
                            themeTokens.propertyDetail.formInput(isLight)
                          )}
                        />
                      </div>
                    </div>

                    {/* Target Residence Context */}
                    <div>
                      <label className={cn("block text-[11px] font-mono tracking-wider uppercase mb-1.5 transition-colors duration-300", themeTokens.propertyDetail.formLabel(isLight))}>
                        Target Residence
                      </label>
                      <div className={cn(
                        "px-3.5 py-2.5 rounded-lg text-xs sm:text-sm flex items-center justify-between transition-colors",
                        themeTokens.propertyDetail.formTargetContext(isLight)
                      )}>
                        <span className="font-medium truncate">{property.name}</span>
                        <span className={cn(
                          "font-mono text-[10px] uppercase ml-2 flex-shrink-0 font-medium transition-colors",
                          isLight ? "text-[#6B6661]" : "text-[#7DD3FC]"
                        )}>
                          {property.city || 'Dubai'}
                        </span>
                      </div>
                    </div>

                    {/* Message */}
                    <div>
                      <label className={cn("block text-[11px] font-mono tracking-wider uppercase mb-1.5 transition-colors duration-300", themeTokens.propertyDetail.formLabel(isLight))}>
                        Specific Requirements or Questions
                      </label>
                      <textarea
                        rows={2}
                        value={formMessage}
                        onChange={(e) => setFormMessage(e.target.value)}
                        className={cn(
                          "w-full px-3.5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm focus:outline-none transition-colors resize-none",
                          themeTokens.propertyDetail.formInput(isLight)
                        )}
                      />
                    </div>

                    {/* Consent */}
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="checkbox"
                        id="property-enquiry-consent"
                        checked={formConsent}
                        onChange={(e) => setFormConsent(e.target.checked)}
                        className={cn(
                          "w-4 h-4 rounded cursor-pointer",
                          isLight ? "border-[#0B1325]/30 text-[#0B1325] focus:ring-0" : "border-white/20 bg-white/5 text-[#7DD3FC] focus:ring-0"
                        )}
                      />
                      <label htmlFor="property-enquiry-consent" className={cn("text-[11px] cursor-pointer transition-colors duration-300", themeTokens.propertyDetail.formLabel(isLight))}>
                        I authorize Apex Pacific Holdings to contact me regarding this residence in accordance with privacy policies.
                      </label>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={formLoading}
                      className={cn(
                        "w-full py-3 sm:py-3.5 rounded-full font-mono text-xs uppercase tracking-widest font-semibold transition-all duration-300 disabled:opacity-50 cursor-pointer",
                        themeTokens.propertyDetail.formButton(isLight)
                      )}
                    >
                      {formLoading ? 'Submitting Confidential Inquiry...' : 'Register Confidential Interest'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* =========================================================================
          FOOTER (Follows the 4 stacked pinned sections)
      ========================================================================= */}
      <div className={cn("relative z-20 border-t transition-colors duration-300", isLight ? "bg-[#FBF9F6] border-[#0B1325]/10" : "bg-[#040810] border-white/10")}>
        <Footer />
      </div>

      {/* Luxury Loading Transition Overlay */}
      {mounted && createPortal(
        <AnimatePresence>
          {!isGsapReady && (
            <motion.div
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className={cn(
                "fixed inset-0 z-[9999] flex flex-col items-center justify-center pointer-events-auto select-none transition-colors",
                isLight ? "bg-[#FBF9F6]" : "bg-[#040810]"
              )}
            >
              <OrbitalLoader
                size="md"
                message={`Entering ${property.name}...`}
                messagePlacement="bottom"
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}

export default CinematicPropertyDetail

"use client"

import React, { useEffect, useRef, useState, useLayoutEffect } from "react"
import { createPortal } from "react-dom"
import { motion, AnimatePresence } from "framer-motion"
import { OrbitalLoader } from "@/components/ui/orbital-loader"

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect
import Link from "next/link"
import { useRouter } from "next/navigation"
import Image from "next/image"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { ArrowLeft, ArrowRight, ArrowUpRight, ArrowDown, CheckCircle2, Sparkles, Compass, Film } from "lucide-react"
import type { ServiceItem } from "@/lib/services-cms"
import { ScrollingProjectItem } from "@/components/ui/images-scrolling-animation"
import { useTheme } from "@/components/providers/ThemeProvider"
import { themeTokens } from "@/lib/theme"
import { cn } from "@/lib/utils"

interface ServiceDetailClientProps {
  service: ServiceItem
  nextService: ServiceItem | null
  properties: ScrollingProjectItem[]
}

export function ServiceDetailClient({
  service,
  nextService,
  properties,
}: ServiceDetailClientProps) {
  const router = useRouter()
  const { isLight } = useTheme()
  const containerRef = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const section1Ref = useRef<HTMLElement>(null)
  const section2Ref = useRef<HTMLElement>(null)
  const section3Ref = useRef<HTMLElement>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])
  const timelineRef = useRef<gsap.core.Timeline | null>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])
  const [isGsapReady, setIsGsapReady] = useState(false)

  // Safety fallback timer ensuring loading overlay always dismisses cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsGsapReady(true)
    }, 150)
    return () => clearTimeout(timer)
  }, [])

  const handleBackToServices = (e: React.MouseEvent) => {
    e.preventDefault()
    if (typeof window !== "undefined") {
      router.push('/#services')
    }
  }

  // Dynamic label for exploring signature residences of this specific service discipline
  const exploreLabel = `Explore Signature ${service.title.replace(/^Luxury\s+/i, '')}`

  const handleExploreSignature = (e: React.MouseEvent) => {
    e.preventDefault()
    if (typeof window === 'undefined') return
    const tl = timelineRef.current
    if (tl?.scrollTrigger) {
      const st = tl.scrollTrigger
      const stage2Time = (tl as any).labels?.stage2_ready ?? 0.9
      const totalDur = tl.totalDuration() || 1
      const progress = stage2Time / totalDur
      const targetScroll = st.start + (st.end - st.start) * progress + 10
      window.scrollTo({ top: targetScroll, behavior: 'smooth' })
    } else {
      const target = section2Ref.current || document.getElementById('signature-properties')
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
      } else {
        window.scrollTo({ top: window.innerHeight * 0.9, behavior: 'smooth' })
      }
    }
  }

  // Ensure cardRefs array matches properties length
  cardRefs.current = cardRefs.current.slice(0, properties.length)

  // Master GSAP ScrollTrigger Pinned Stack & Vertical Overlapping Cards Reveal
  useIsomorphicLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger)
    ScrollTrigger.config({ ignoreMobileResize: true })

    const container = containerRef.current
    const pinEl = pinRef.current
    const s1 = section1Ref.current
    const s2 = section2Ref.current
    const s3 = section3Ref.current

    if (!container || !pinEl || !s1 || !s2 || !s3) {
      setIsGsapReady(true)
      return
    }

    const ctx = gsap.context(() => {
      const isMob = window.innerWidth < 768
      const cardElements = cardRefs.current.filter(Boolean) as HTMLDivElement[]

      // Initial state of sections
      gsap.set(s1, { yPercent: 0, opacity: 1 })
      gsap.set(s2, { yPercent: 100 })
      gsap.set(s3, { yPercent: 100 })

      // Initial state of cards inside Section 2
      // Card 0 is in center; subsequent cards start completely off-screen below viewport (zero peeking!)
      if (cardElements.length > 0) {
        gsap.set(cardElements[0], { yPercent: 0, scale: 1, opacity: 1 })
        for (let i = 1; i < cardElements.length; i++) {
          gsap.set(cardElements[i], { yPercent: 125, scale: 0.95, opacity: 0 })
        }
      }

      // Responsive, fluid scroll distance across mobile and desktop:
      // Responsive, fluid scroll distance across mobile and desktop:
      // Mobile-first calibrated: exactly 1 natural, deliberate thumb swipe (~380px) per section / card transition.
      // Eliminates multi-swipe fatigue while preventing accidental section skipping.
      const totalCards = Math.max(1, cardElements.length)
      const perCardTravel = isMob ? 380 : 550
      const scrollDistance = (isMob ? 1150 : 1600) + totalCards * perCardTravel

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: "top top",
          end: `+=${scrollDistance}`,
          pin: pinEl,
          pinSpacing: true,
          scrub: isMob ? 0.25 : 0.5,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      })
      timelineRef.current = tl

      // ─── STAGE 1: Hero Section holds stably on initial touch ───
      tl.to({}, { duration: 0.2 })

      // ─── STAGE 2: 1 Natural swipe brings Section 2 (Signature Residences) into full view ───
      tl.to(s2, {
        yPercent: 0,
        duration: 0.7,
        ease: "none",
        onStart: () => {
          const heroVid = container.querySelector('#service-hero-video') as HTMLVideoElement | null
          if (heroVid && !heroVid.paused) heroVid.pause()
        },
        onReverseComplete: () => {
          const heroVid = container.querySelector('#service-hero-video') as HTMLVideoElement | null
          if (heroVid && heroVid.paused) heroVid.play().catch(() => {})
        },
      }, 'stage2')
      tl.to(s1, {
        opacity: 0,
        duration: 0.55,
        ease: "none",
      }, 'stage2+=0.1')

      // Mark label when Section 2 is fully visible
      tl.addLabel('stage2_ready')

      // ─── STAGE 3: Card 0 settles comfortably ───
      tl.to({}, { duration: 0.2 })

      // ─── STAGE 4: 1 swipe cleanly stacks each residence card ───
      for (let i = 1; i < cardElements.length; i++) {
        const currentCard = cardElements[i]
        const prevCard = cardElements[i - 1]

        // Current card slides up and stacks directly over previous card
        tl.to(currentCard, {
          yPercent: 0,
          scale: 1,
          opacity: 1,
          duration: 0.7,
          ease: "none",
        })

        // Previous card scales down and moves slightly up (parallax depth)
        tl.to(
          prevCard,
          {
            scale: 0.94,
            y: -14,
            opacity: 0.7,
            duration: 0.7,
            ease: "none",
          },
          "<"
        )

        // Card before previous scales down further
        if (i >= 2 && cardElements[i - 2]) {
          tl.to(
            cardElements[i - 2],
            {
              scale: 0.88,
              y: -26,
              opacity: 0.45,
              duration: 0.7,
              ease: "none",
            },
            "<"
          )
        }

        // Brief settling hold between cards
        if (i < cardElements.length - 1) {
          tl.to({}, { duration: 0.2 })
        }
      }

      // ─── STAGE 5: 1 Natural swipe brings Section 3 (Scope of Engagement) into full view ───
      tl.to(s3, {
        yPercent: 0,
        duration: 0.75,
        ease: "none",
      }, 'stage5')
      tl.to(s2, {
        opacity: 0,
        duration: 0.55,
        ease: "none",
      }, 'stage5')

      // ─── STAGE 6: Section 3 reading hold before smooth exit to footer ───
      tl.set(s2, { visibility: 'hidden' })
      tl.to({}, { duration: 0.3 })
      ScrollTrigger.refresh()
      setIsGsapReady(true)
    }, container)

    return () => {
      timelineRef.current = null
      ctx.revert()
    }
  }, [properties.length])

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full transition-colors duration-300", isLight ? "selection:bg-[#7DD3FC]/20" : "selection:bg-[#FFFFFF]/25", themeTokens.serviceDetail.pageBg(isLight))}
    >
      {/* Pinned 100vh Master Stage */}
      <div
        ref={pinRef}
        className={cn("relative w-full h-[100dvh] max-h-[100dvh] overflow-hidden select-none transition-colors duration-300", isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]")}
      >
        {/* Subtle ambient luxury light glow */}
        {!isLight && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[450px] bg-[rgba(184,199,230,0.08)] blur-[150px] pointer-events-none z-0" />
        )}

        {/* ════════════════════════════════════════════════════════════════
            PAGE 1 / SECTION 1: HERO & FOCUS (Pinned Initial Screen)
           ════════════════════════════════════════════════════════════════ */}
        <section
          ref={section1Ref}
          style={{ backgroundColor: isLight ? '#FBF9F6' : '#040A1C' }}
          className={cn(
            "absolute inset-0 w-full h-full z-10 flex flex-col justify-between pt-16 sm:pt-20 lg:pt-24 pb-[calc(env(safe-area-inset-bottom)+75px)] sm:pb-8 px-4 sm:px-8 lg:px-14 max-w-[1440px] mx-auto overflow-hidden select-auto transition-colors duration-300",
            isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]"
          )}
        >
          {/* Ambient Service Video (from CMS) */}
          {(service.videoUrl || service.image) && (
            <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-0">
              {service.videoUrl ? (
                <video
                  src={service.videoUrl}
                  poster={service.image || undefined}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  className={cn(
                    "w-full h-full object-cover filter contrast-[1.12] brightness-[1.02] transition-opacity duration-700",
                    isLight ? "opacity-90" : "opacity-95"
                  )}
                />
              ) : service.image ? (
                <img
                  src={service.image}
                  alt={service.title}
                  className={cn(
                    "w-full h-full object-cover filter contrast-[1.12] brightness-[1.02] transition-opacity duration-700",
                    isLight ? "opacity-90" : "opacity-95"
                  )}
                />
              ) : null}
              {/* Vertical soft gradient so text stands out while video shines through clearly */}
              <div
                className={cn(
                  "absolute inset-0 transition-colors duration-500 pointer-events-none",
                  isLight
                    ? "bg-gradient-to-t from-[#FBF9F6] via-[#FBF9F6]/25 to-transparent"
                    : "bg-gradient-to-t from-[#040A1C] via-[#040A1C]/30 to-transparent"
                )}
              />
              {/* Left-edge scrim so editorial text is ultra crisp without obscuring the background video */}
              <div
                className={cn(
                  "absolute inset-0 pointer-events-none transition-colors duration-500",
                  isLight
                    ? "bg-gradient-to-r from-[#FBF9F6]/75 via-[#FBF9F6]/30 to-transparent"
                    : "bg-gradient-to-r from-[#040A1C]/75 via-[#040A1C]/30 to-transparent"
                )}
              />
            </div>
          )}

          {/* Top Bar: Back to Services Navigation */}
          <div className="shrink-0 mb-1.5 sm:mb-4 relative z-10">
            <button
              onClick={handleBackToServices}
              className={cn(
                "inline-flex items-center gap-2 text-[10px] sm:text-xs uppercase tracking-[0.24em] transition-all font-mono py-1 px-2.5 -ml-2.5 rounded-full cursor-pointer",
                themeTokens.serviceDetail.backButton(isLight)
              )}
            >
              <ArrowLeft size={13} className="transition-transform group-hover:-translate-x-1" />
              <span>Back to Services</span>
            </button>
          </div>

          {/* Hero Editorial Grid: Fits 100% inside single screen */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-4 sm:gap-6 lg:gap-12 items-center my-auto flex-1 max-h-[calc(100dvh-140px)] relative z-10">
            {/* Left Column: Title, Subtitle, Description & Actions */}
            <div className="flex flex-col justify-center">
              <div className="flex items-center gap-2.5 mb-1.5 sm:mb-3">
                <span className={cn("font-mono text-xs tracking-[0.25em] font-semibold transition-colors", themeTokens.serviceDetail.tag(isLight))}>
                  {service.number}
                </span>
                <span className={cn("w-6 sm:w-8 h-px transition-colors", themeTokens.serviceDetail.tagLine(isLight))} />
                <span className={cn("font-sans text-[10px] sm:text-xs uppercase tracking-[0.24em] font-medium truncate transition-colors", themeTokens.serviceDetail.tag(isLight))}>
                  {service.subtitle}
                </span>
              </div>

              <h1
                className={cn("font-serif font-bold tracking-tight leading-[0.96] mb-1.5 sm:mb-3 transition-colors", themeTokens.serviceDetail.heading(isLight))}
                style={{ fontSize: "clamp(2.35rem, 5vw, 5.0rem)" }}
              >
                {service.title}
              </h1>

              {service.tagline && (
                <p className={cn("font-serif text-xs sm:text-base lg:text-xl font-bold mb-1.5 sm:mb-3 leading-snug line-clamp-2 transition-colors", themeTokens.serviceDetail.subheading(isLight))}>
                  &ldquo;{service.tagline}&rdquo;
                </p>
              )}

              <p className={cn("font-sans text-xs sm:text-sm lg:text-base leading-relaxed font-light max-w-xl mb-3 sm:mb-6 line-clamp-3 transition-colors", themeTokens.serviceDetail.description(isLight))}>
                {service.heroDescription}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <Link
                  href="/contact"
                  className={cn(
                    "inline-flex items-center justify-center px-4 sm:px-6 py-2 sm:py-3 font-semibold text-[10px] sm:text-[11px] uppercase tracking-[0.2em] font-sans rounded-full transition-all duration-300 hover:scale-[1.02] cursor-pointer",
                    themeTokens.serviceDetail.consultButton(isLight)
                  )}
                >
                  Schedule Consultation
                </Link>
                <button
                  type="button"
                  onClick={handleExploreSignature}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2 sm:py-3 text-[10px] sm:text-[11px] uppercase tracking-[0.2em] font-sans font-medium rounded-full transition-all duration-300 cursor-pointer group",
                    themeTokens.serviceDetail.exploreButton(isLight)
                  )}
                >
                  <span>{exploreLabel}</span>
                  <ArrowDown size={13} className="transition-transform group-hover:translate-y-0.5" />
                </button>
              </div>
            </div>

            {/* Right Column: APEX ARCHITECTURAL FOCUS Card with Apex Logo beside text */}
            <div className={cn(
              "rounded-xl sm:rounded-2xl p-3.5 sm:p-6 lg:p-7 backdrop-blur-xl relative overflow-hidden transition-colors duration-300",
              themeTokens.serviceDetail.focusCard(isLight)
            )}>
              {/* Header: Apex Logo beside APEX ARCHITECTURAL FOCUS */}
              <div className={cn("flex items-center justify-between pb-2.5 sm:pb-4 mb-2.5 sm:mb-4 border-b transition-colors", themeTokens.serviceDetail.focusDivider(isLight))}>
                <div className="flex items-center gap-2.5">
                  <div className={cn("relative w-6 h-6 sm:w-7 sm:h-7 rounded-full overflow-hidden p-1 flex items-center justify-center shrink-0 transition-colors", themeTokens.serviceDetail.focusIconWrap(isLight))}>
                    <Image
                      src="/apex_pacific_holdings_logo.svg"
                      alt="Apex Pacific Holdings"
                      width={22}
                      height={22}
                      className={cn("object-contain", isLight && "invert")}
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className={cn("text-[10px] sm:text-[11px] font-mono tracking-[0.22em] uppercase font-semibold transition-colors", themeTokens.serviceDetail.tag(isLight))}>
                      APEX ARCHITECTURAL FOCUS
                    </span>
                    <span className={cn("text-[8px] sm:text-[9px] font-sans uppercase tracking-widest hidden sm:block transition-colors", themeTokens.serviceDetail.focusSubtext(isLight))}>
                      Studio Tenets &amp; Standards
                    </span>
                  </div>
                </div>
                <Sparkles size={14} className={cn("shrink-0 opacity-80 transition-colors", themeTokens.serviceDetail.tag(isLight))} />
              </div>

              {/* List of Focus Tenets: 2-column on mobile, vertical on desktop */}
              {service.architecturalFocus.length === 0 ? (
                <p className={cn("font-sans text-[11px] sm:text-xs font-light leading-relaxed py-2 transition-colors", themeTokens.serviceDetail.focusItemText(isLight))}>
                  Architectural standards configured through the Admin Panel.
                </p>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 sm:gap-3">
                {service.architecturalFocus.map((focus, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <div className={cn("w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-colors", themeTokens.serviceDetail.focusCheckCircle(isLight))}>
                      <CheckCircle2 size={10} strokeWidth={2.2} />
                    </div>
                    <span className={cn("font-sans text-[11px] sm:text-xs font-light leading-tight transition-colors", themeTokens.serviceDetail.focusItemText(isLight))}>
                      {focus}
                    </span>
                  </div>
                ))}
              </div>
              )}

              {/* Micro footer guarantee */}
              <div className={cn("mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t flex items-center justify-between text-[9px] font-mono uppercase tracking-wider transition-colors", themeTokens.serviceDetail.focusDivider(isLight))}>
                <span className={cn("transition-colors", themeTokens.serviceDetail.focusSubtext(isLight))}>Bespoke Execution</span>
                <span className={cn("transition-colors font-medium", themeTokens.serviceDetail.tag(isLight))}>100% End-to-End</span>
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════
            PAGE 2 / SECTION 2: SIGNATURE PROPERTIES STACKED CARDS
            (Overlays Section 1; cards slide up and stack over each other)
           ════════════════════════════════════════════════════════════════ */}
        <section
          ref={section2Ref}
          id="signature-properties"
          style={{ backgroundColor: isLight ? '#FBF9F6' : '#030818' }}
          className={cn(
            "absolute inset-0 w-full h-full z-20 flex flex-col justify-between pt-16 sm:pt-20 pb-[calc(env(safe-area-inset-bottom)+75px)] sm:pb-6 px-4 sm:px-8 max-w-[1440px] mx-auto overflow-hidden select-auto transition-colors duration-300",
            themeTokens.serviceDetail.propertiesSection(isLight)
          )}
        >
          {/* Fixed Section Header at Top */}
          <div className="shrink-0 pt-1 pb-1 text-center pointer-events-none">
            <div className={cn("flex items-center justify-center gap-2 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.28em] mb-0.5 transition-colors", themeTokens.serviceDetail.tag(isLight))}>
              <Compass size={12} />
              <span>REPRESENTATIVE RESIDENCES</span>
            </div>
            <h2 className={cn("font-serif text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight transition-colors", themeTokens.serviceDetail.heading(isLight))}>
              Signature Properties in {service.title}
            </h2>
            <p className={cn("font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.2em] mt-0.5 transition-colors", themeTokens.serviceDetail.scrollPrompt(isLight))}>
              {properties.length} Architectural Masterworks Recorded
            </p>
          </div>

          {/* Stacked Cards Stage: Centered in the remaining viewport */}
          <div className="relative flex-1 w-full max-w-4xl mx-auto flex items-center justify-center overflow-hidden my-auto">
            {properties.length === 0 ? (
              <div
                className={cn(
                  "rounded-2xl sm:rounded-3xl relative flex flex-col items-center justify-center text-center px-6 py-12 w-[88vw] max-w-[560px] transition-all duration-500",
                  themeTokens.serviceDetail.propertyCard(isLight)
                )}
              >
                <span className={cn("font-mono text-[10px] uppercase tracking-[0.28em] mb-2", themeTokens.serviceDetail.tag(isLight))}>
                  {service.title}
                </span>
                <p className={cn("font-serif text-lg sm:text-xl font-light mb-2", themeTokens.serviceDetail.heading(isLight))}>
                  No residences currently assigned
                </p>
                <p className={cn("font-sans text-xs max-w-sm leading-relaxed", themeTokens.serviceDetail.description(isLight))}>
                  Assign published projects to this discipline in the Admin Panel to showcase them here.
                </p>
              </div>
            ) : (
            properties.map((project, idx) => {
              const CardWrapper = project.href ? Link : "div"
              const wrapperProps = project.href
                ? { href: project.href, className: "block w-full h-full" }
                : { className: "w-full h-full" }

              return (
                <div
                  key={`card_${idx}_${project.title}`}
                  ref={(el) => {
                    cardRefs.current[idx] = el
                  }}
                  style={{ zIndex: 10 + idx }}
                  className="absolute inset-0 flex items-center justify-center p-2 sm:p-4 will-change-[transform,opacity]"
                >
                  <div
                    className={cn(
                      "rounded-2xl sm:rounded-3xl relative flex origin-top flex-col overflow-hidden w-[88vw] max-w-[340px] h-[310px] sm:max-w-[460px] sm:h-[350px] md:max-w-[600px] md:h-[380px] lg:max-w-[720px] lg:h-[410px] group transition-all duration-500",
                      themeTokens.serviceDetail.propertyCard(isLight)
                    )}
                  >
                    <CardWrapper {...(wrapperProps as any)}>
                      {/* Main Visual Image */}
                      {project.src ? (
                        <img
                          src={project.src}
                          alt={project.title}
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="h-full w-full bg-[#0A1838]" />
                      )}

                      {/* Luxury Vignette Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,10,28,0.95)] via-[rgba(4,10,28,0.35)] to-[rgba(4,10,28,0.20)] pointer-events-none" />

                      {/* Top Badges */}
                      <div className="absolute top-3 left-3 sm:top-5 sm:left-5 z-10 flex items-center gap-2">
                        {project.type && (
                          <span className={cn(
                            "px-2.5 py-0.5 rounded-full font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.2em] transition-colors",
                            themeTokens.serviceDetail.propertyBadge(isLight)
                          )}>
                            {project.type}
                          </span>
                        )}
                        {project.city && (
                          <span className={cn(
                            "px-2.5 py-0.5 rounded-full font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.2em] transition-colors",
                            themeTokens.serviceDetail.propertyBadgeSecondary(isLight)
                          )}>
                            {project.city}
                          </span>
                        )}
                      </div>

                      {/* Bottom Editorial Content Bar */}
                      <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-5 z-10 flex items-end justify-between gap-3">
                        <div>
                          <span className={cn("font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.28em] block mb-0.5 transition-colors", isLight ? "text-white/80" : "text-[#B8C7E6]")}>
                            RESIDENCE 0{idx + 1}
                          </span>
                          <h3 className="heading-display font-bold text-2xl sm:text-4xl md:text-5xl text-[#FFFFFF] tracking-tight leading-tight">
                            {project.title}
                          </h3>
                          {(project.beds || project.price) && (
                            <p className="font-mono text-[9px] sm:text-xs text-[#F4F7FF] mt-0.5">
                              {project.beds && <span>{project.beds}</span>}
                              {project.beds && project.price && <span> · </span>}
                              {project.price && (
                                <span className={cn("font-medium transition-colors", isLight ? "text-white font-semibold" : "text-[#FFFFFF]")}>{project.price}</span>
                              )}
                            </p>
                          )}
                        </div>

                        {project.href && (
                          <div className={cn(
                            "inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.16em] transition-all duration-300 backdrop-blur-md shrink-0 cursor-pointer",
                            themeTokens.serviceDetail.propertyViewBtn(isLight)
                          )}>
                            <span>View</span>
                            <ArrowUpRight
                              size={11}
                              className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                            />
                          </div>
                        )}
                      </div>
                    </CardWrapper>
                  </div>
                </div>
              )
            })
            )}
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════
            PAGE 3 / SECTION 3: STRUCTURED DELIVERABLES + ENQUIRE + NEXT
            (Overlays Section 2; Large Visual/Video, 4 Pillars, Banner)
           ════════════════════════════════════════════════════════════════ */}
        <section
          ref={section3Ref}
          style={{
            backgroundColor: isLight ? '#FBF9F6' : '#040A1C',
          }}
          className={cn(
            "absolute inset-0 w-full h-full z-30 flex flex-col justify-between pt-14 sm:pt-20 pb-[calc(env(safe-area-inset-bottom)+72px)] sm:pb-8 px-3.5 sm:px-8 lg:px-14 max-w-[1440px] mx-auto overflow-y-auto lg:overflow-hidden select-auto transition-colors duration-300 gap-2 sm:gap-4 touch-pan-y",
            themeTokens.serviceDetail.deliverablesSection(isLight)
          )}
        >
          {/* Top Header & Intro */}
          <div className="shrink-0 max-w-2xl">
            <div className={cn("flex items-center gap-2 font-mono text-[9px] sm:text-[11px] uppercase tracking-[0.28em] mb-1 transition-colors", themeTokens.serviceDetail.tag(isLight))}>
              <span className={cn("w-4 sm:w-5 h-px transition-colors", themeTokens.serviceDetail.tagLine(isLight))} />
              <span>SCOPE OF ENGAGEMENT</span>
            </div>
            <h2 className={cn("font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-1 transition-colors", themeTokens.serviceDetail.heading(isLight))}>
              Structured Deliverables
            </h2>
            <p className={cn("font-sans text-[11px] sm:text-xs leading-relaxed font-light transition-colors", themeTokens.serviceDetail.description(isLight))}>
              {service.deliverablesSubtitle || "Four pillars. One uncompromising standard."}
            </p>
          </div>

          {/* Large Architectural Visual / Video Container (Directly matches wireframe) */}
          <div className={cn(
            "relative w-full rounded-2xl overflow-hidden border transition-all duration-300 shadow-xl shrink-0 aspect-[16/8] sm:aspect-[21/8] max-h-[110px] sm:max-h-[220px] md:max-h-[280px]",
            isLight
              ? "bg-[#F3EFEA] border-[#0B1325]/15"
              : "bg-[#071230] border-[rgba(184,199,230,0.22)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]"
          )}>
            {service.deliverablesVideoUrl ? (
              <video
                key={service.deliverablesVideoUrl}
                src={service.deliverablesVideoUrl}
                poster={service.deliverablesImageUrl || undefined}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="w-full h-full object-cover"
              />
            ) : service.deliverablesImageUrl ? (
              <img
                src={service.deliverablesImageUrl}
                alt={service.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1 sm:gap-2 text-center p-2 sm:p-6 select-none">
                <div className={cn(
                  "w-7 h-7 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl border flex items-center justify-center transition-colors",
                  isLight ? "border-[#0B1325]/20 text-[#0B1325]/60 bg-white/40" : "border-[rgba(184,199,230,0.22)] text-[#B8C7E6]/70 bg-[rgba(184,199,230,0.06)]"
                )}>
                  <Film className="w-3.5 h-3.5 sm:w-6 sm:h-6" />
                </div>
                <span className={cn(
                  "font-sans text-[9px] sm:text-xs tracking-wider uppercase transition-colors font-medium leading-tight",
                  isLight ? "text-[#0B1325]/70" : "text-[#D3DDF2]"
                )}>
                  Architectural Deliverables Framework
                </span>
                <span className={cn(
                  "font-mono text-[7.5px] sm:text-[9px] tracking-widest uppercase opacity-60 leading-tight",
                  isLight ? "text-[#0B1325]" : "text-[#A8B8DA]"
                )}>
                  Configurable via Admin Panel &amp; CMS
                </span>
              </div>
            )}
            {/* Cinematic subtle vignette overlay */}
            <div className={cn(
              "absolute inset-0 pointer-events-none transition-colors",
              isLight
                ? "bg-gradient-to-t from-[#FBF9F6]/30 via-transparent to-transparent"
                : "bg-gradient-to-t from-[#040A1C]/70 via-[rgba(4,10,28,0.10)] to-transparent"
            )} />
          </div>

          {/* 4 Pillars Grid (2x2 on all viewports, exactly matching wireframe) */}
          {service.deliverables.length === 0 ? (
            <div className="py-4 text-center text-xs opacity-60">
              Deliverable pillars configured through the Admin Panel.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-3.5 shrink-0">
              {service.deliverables.slice(0, 4).map((item, index) => (
                <div
                  key={index}
                  className={cn(
                    "p-2 sm:p-4 rounded-xl transition-all duration-300 border flex flex-col justify-between min-h-[64px] sm:min-h-[85px]",
                    isLight
                      ? "bg-white/80 border-[#0B1325]/10 shadow-sm hover:border-[#0B1325]/25"
                      : "bg-[#071230]/80 border-[rgba(184,199,230,0.12)] hover:border-[rgba(255,255,255,0.45)]/40 shadow-[0_4px_20px_rgba(1,4,14,0.5)]"
                  )}
                >
                  <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                    <span className={cn("font-mono text-[9px] sm:text-xs tracking-widest font-semibold transition-colors", isLight ? "text-[#6B6661]" : "text-[#B8C7E6]")}>
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className={cn("font-serif text-sm sm:text-lg lg:text-xl font-bold mb-0.5 sm:mb-1 transition-colors leading-snug line-clamp-1 sm:line-clamp-none", isLight ? "text-[#0B1325]" : "text-[#FFFFFF]")}>
                    {item.title}
                  </h3>
                  <p className={cn("font-mono text-[7.5px] sm:text-[9px] uppercase tracking-[0.16em] sm:tracking-[0.2em] transition-colors leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none", isLight ? "text-[#6B6661]" : "text-[#B8C7E6]/80")}>
                    {item.detail || "PILLAR / DELIVERY FRAMEWORK"}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Bottom Banner Card (Matching Wireframe: "BEYOND THE ORDINARY" + Actions) */}
          <div className={cn(
            "shrink-0 p-3 sm:p-5 rounded-2xl border transition-all duration-300 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 sm:gap-4",
            isLight
              ? "bg-white/90 border-[#0B1325]/15 shadow-md"
              : "bg-[#071230]/90 border-[rgba(184,199,230,0.22)] shadow-[0_10px_30px_rgba(1,4,14,0.7)]"
          )}>
            <div className="max-w-xl">
              <span className={cn("inline-block font-mono text-[8.5px] sm:text-[10px] tracking-[0.25em] uppercase mb-0.5 transition-colors", isLight ? "text-[#6B6661] font-semibold" : "text-[#B8C7E6]")}>
                {service.deliverablesBannerEyebrow || "BEYOND THE ORDINARY"}
              </span>
              <h4 className={cn("font-serif text-sm sm:text-xl font-bold tracking-tight transition-colors leading-tight", isLight ? "text-[#0B1325]" : "text-[#FFFFFF]")}>
                {service.deliverablesBannerHeading || "Architecture is only the beginning."}
              </h4>
              <p className={cn("font-sans text-[9px] sm:text-xs font-light transition-colors mt-0.5 line-clamp-1 sm:line-clamp-none", isLight ? "text-[#6B6661]" : "text-[#A8B8DA]")}>
                {service.deliverablesBannerSubtext || "Discover our approach to luxury residences."}
              </p>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap pt-0.5">
              <button
                onClick={handleBackToServices}
                className={cn(
                  "inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-[9px] sm:text-xs uppercase tracking-[0.16em] sm:tracking-[0.18em] transition-colors font-sans cursor-pointer rounded-full border",
                  isLight ? "border-[#0B1325]/20 text-[#0B1325] hover:bg-[#0B1325]/5" : "border-[rgba(184,199,230,0.22)] text-[#D3DDF2] hover:text-[#FFFFFF] hover:border-[rgba(184,199,230,0.38)]"
                )}
              >
                <ArrowLeft size={11} />
                <span>All Services</span>
              </button>

              <Link
                href="/contact"
                className={cn(
                  "inline-flex items-center justify-center px-3.5 sm:px-6 py-1.5 sm:py-2 font-semibold text-[9.5px] sm:text-[11px] uppercase tracking-[0.18em] sm:tracking-[0.2em] font-sans rounded-full transition-all duration-300 hover:scale-[1.03] cursor-pointer",
                  themeTokens.serviceDetail.enquireButton(isLight)
                )}
              >
                <span>ENQUIRE</span>
              </Link>

              {nextService && (
                <Link
                  href={nextService.route}
                  className={cn(
                    "inline-flex items-center gap-1 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-[9px] sm:text-[11px] uppercase tracking-[0.16em] sm:tracking-[0.18em] transition-all font-sans group cursor-pointer",
                    themeTokens.serviceDetail.nextButton(isLight)
                  )}
                >
                  <span className="hidden sm:inline">Next: {nextService.title}</span>
                  <span className="sm:hidden">Next</span>
                  <div className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border flex items-center justify-center transition-all group-hover:translate-x-0.5", isLight ? "border-[#0B1325]/30 text-[#0B1325]" : "border-[rgba(184,199,230,0.35)] text-[#B8C7E6]")}>
                    <ArrowRight size={9} />
                  </div>
                </Link>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Luxury Loading Transition Overlay */}
      {mounted && createPortal(
        <AnimatePresence>
          {!isGsapReady && (
            <motion.div
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className={cn(
                "fixed inset-0 z-[9999] flex flex-col items-center justify-center pointer-events-auto select-none transition-colors",
                isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]"
              )}
            >
              <OrbitalLoader
                size="md"
                message={`Loading ${service.title}...`}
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

'use client'

import React, { useRef, useEffect, useLayoutEffect, useState, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Search,
  X,
  Loader2,
} from 'lucide-react'
import { PropertyItem } from '@/data/properties'
import { PropertySearchDrawer } from '@/components/search/PropertySearchDrawer'
import { OrbitalLoader } from '@/components/ui/orbital-loader'
import { ThreeDPhotoCarousel, CarouselCardItem } from '@/components/ui/3d-carousel'
import { PulsingBorder } from '@/components/ui/snapcn-pulsing-border'
import { ApexBrandTransition } from '@/components/brand-transition/ApexBrandTransition'
import { cn } from '@/lib/utils'
import { useTheme } from '@/components/providers/ThemeProvider'
import { usePerformanceProfile } from '@/components/providers/PerformanceProvider'
import { themeTokens } from '@/lib/theme'

export interface VideoLaunch {
  id: string
  number: string
  tag: string
  title: string
  location: string
  type: string
  beds: string
  price: string
  videoSrc: string
  videoMobileSrc?: string | null
  fallbackSrc?: string
  fallbackMobileSrc?: string | null
  href: string
}

export interface CollectionCountry {
  id: string
  countryCode: string
  countryKey: string
  countryName: string
  displayName?: string
  region: string
  title: string
  category: string
  location: string
  specs: string
  image: string
  href: string
  cities: string
  description: string
}

export interface HomepageContentProps {
  heroVideoUrl?: string | null
  heroVideoThumb?: string | null
  heroVideoMobileUrl?: string | null
  heroVideoMobileThumb?: string | null
  unveilLabel?: string | null
  unveilHeading?: string | null
  unveilSubtext?: string | null
  oneTeamVideoUrl?: string | null
  advisoryVideoUrl?: string | null
  collectionEyebrow?: string | null
  collectionHeading?: string | null
  collectionDescription?: string | null
  spacesHeading?: string | null
  spacesDescription?: string | null
  advisoryEyebrow?: string | null
  advisoryHeading?: string | null
  advisoryDescription?: string | null
  advisoryFooterNote?: string | null
}

export interface OneTeamServiceItem {
  id: string
  slug: string
  name: string
  subtitle?: string | null
  image?: string | null
  videoUrl?: string | null
}

export interface OneTeamMediaProps {
  sectionEyebrow?: string | null
  sectionHeading?: string | null
  sectionDescription?: string | null
  bannerLabel?: string | null
  bannerHeading?: string | null
  luxuryVillasImageUrl?: string | null
  commercialImageUrl?: string | null
  skyResidencesImageUrl?: string | null
  waterfrontImageUrl?: string | null
  centerVideoUrl?: string | null
}

export interface LaunchesCinematicStackProps {
  launches?: VideoLaunch[]
  countries?: CollectionCountry[]
  spaceProperties?: PropertyItem[]
  homepageContent?: HomepageContentProps | null
  services?: OneTeamServiceItem[]
  oneTeamContent?: OneTeamMediaProps | null
}

function renderSplitHeading(text: string, accentClass: string) {
  const trimmed = text.trim()
  if (!trimmed) return null
  const commaIdx = trimmed.indexOf(',')
  if (commaIdx !== -1 && commaIdx < trimmed.length - 1) {
    return (
      <>
        {trimmed.slice(0, commaIdx + 1)}{' '}
        <span className={accentClass}>{trimmed.slice(commaIdx + 1).trim()}</span>
      </>
    )
  }
  const inIdx = trimmed.toLowerCase().indexOf(' in ')
  if (inIdx > 0) {
    return (
      <>
        {trimmed.slice(0, inIdx)}{' '}
        <span className={accentClass}>{trimmed.slice(inIdx + 1)}</span>
      </>
    )
  }
  const lastSpace = trimmed.lastIndexOf(' ')
  if (lastSpace > 0) {
    return (
      <>
        {trimmed.slice(0, lastSpace)}{' '}
        <span className={accentClass}>{trimmed.slice(lastSpace + 1)}</span>
      </>
    )
  }
  return trimmed
}

export function LaunchesCinematicStack({
  launches,
  countries,
  spaceProperties,
  homepageContent,
  services,
  oneTeamContent,
}: LaunchesCinematicStackProps = {}) {
  const LAUNCHES = useMemo(() => {
    if (!launches || launches.length === 0) return []
    return launches.slice(0, 3)
  }, [launches])
  const COLLECTION_COUNTRIES = useMemo(() => countries ?? [], [countries])
  const COUNTRY_FILTERS = useMemo(() => {
    return [
      { label: 'All', value: 'All' },
      ...COLLECTION_COUNTRIES.map((c) => ({
        label: c.displayName || c.countryName,
        value: c.countryKey,
      })),
    ]
  }, [COLLECTION_COUNTRIES])
  const PERSPECTIVE_GALLERY_PROPERTIES = useMemo(() => spaceProperties ?? [], [spaceProperties])

  const serviceBySlug = useMemo(() => {
    const map = new Map<string, OneTeamServiceItem>()
    for (const s of services ?? []) {
      map.set(s.slug, s)
    }
    return map
  }, [services])

  const luxuryVillasCard = useMemo(() => {
    const svc = serviceBySlug.get('luxury-villas')
    return {
      title: svc?.name || 'Luxury Villas',
      href: svc ? `/services/${svc.slug}` : '/services/luxury-villas',
      image: svc?.image ?? oneTeamContent?.luxuryVillasImageUrl ?? null,
    }
  }, [serviceBySlug, oneTeamContent])

  const commercialCard = useMemo(() => {
    const svc = serviceBySlug.get('commercial-properties')
    return {
      title: svc?.name || 'Commercial Properties',
      href: svc ? `/services/${svc.slug}` : '/services/commercial-properties',
      image: svc?.image ?? oneTeamContent?.commercialImageUrl ?? null,
    }
  }, [serviceBySlug, oneTeamContent])

  const skyResidencesCard = useMemo(() => {
    const svc = serviceBySlug.get('sky-residences')
    return {
      title: svc?.name || 'Sky Residences',
      href: svc ? `/services/${svc.slug}` : '/services/sky-residences',
      image: svc?.image ?? oneTeamContent?.skyResidencesImageUrl ?? null,
    }
  }, [serviceBySlug, oneTeamContent])

  const waterfrontCard = useMemo(() => {
    const svc = serviceBySlug.get('waterfront-residences')
    return {
      title: svc?.name || 'Waterfront Residences',
      href: svc ? `/services/${svc.slug}` : '/services/waterfront-residences',
      image: svc?.image ?? oneTeamContent?.waterfrontImageUrl ?? null,
    }
  }, [serviceBySlug, oneTeamContent])

  const resolvedOneTeamVideoUrl =
    oneTeamContent?.centerVideoUrl ?? homepageContent?.oneTeamVideoUrl ?? null
  const router = useRouter()
  const { isLight } = useTheme()
  const perfProfile = usePerformanceProfile()
  const containerRef = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const lastStepRef = useRef<number>(-1)

  // 8 Stacked Layer Refs
  const layer0Ref = useRef<HTMLDivElement>(null) // Pinned Hero Video & UI
  const layer1Ref = useRef<HTMLDivElement>(null) // New Launches Intro (Opaque Overlay)
  const layer2Ref = useRef<HTMLDivElement>(null) // Video 1: The Meridian
  const layer3Ref = useRef<HTMLDivElement>(null) // Video 2: Aurelia Villa
  const layer4Ref = useRef<HTMLDivElement>(null) // Video 3: The Peninsula Reserve
  const layer5Ref = useRef<HTMLDivElement>(null) // The Collection (Restored full-viewport overlay)
  const layer6Ref = useRef<HTMLDivElement>(null) // Layer 6: "One team, end to end" Dedicated Text Page
  const layer7Ref = useRef<HTMLDivElement>(null) // Layer 7: "One team, end to end" Pinned Media Stage
  const layer8Ref = useRef<HTMLDivElement>(null) // Layer 8: "Spaces in the round" 3D Rotating Carousel
  const layer9Ref = useRef<HTMLDivElement>(null) // Layer 9: "Private Advisory" Pinned Overlay with ContactBGC.mp4

  // Private advisory background video
  const advisoryVideoRef = useRef<HTMLVideoElement>(null)
  const [advisoryVideoLoaded, setAdvisoryVideoLoaded] = useState(false)

  // Spaces in the round: Tap tracking ref for mobile navigation
  const roundCardTouchRef = useRef<{ x: number; y: number; time: number } | null>(null)

  const roundCarouselCards: CarouselCardItem[] = useMemo(() => {
    return PERSPECTIVE_GALLERY_PROPERTIES.map((prop) => {
      const rawTitle = (prop.cardLabel || prop.name || '').trim()
      const cleanTitle = rawTitle.toUpperCase() === 'BATH' ? prop.name.toUpperCase() : (prop.cardLabel || prop.name)
      return {
        id: prop.id,
        image: prop.image,
        title: cleanTitle,
        subtitle: `${prop.city}, ${prop.country}`,
        href: prop.href,
      }
    })
  }, [PERSPECTIVE_GALLERY_PROPERTIES])

  // One team media refs
  const oneTeamVideoRef = useRef<HTMLVideoElement>(null)
  const oneTeamVideoWrapRef = useRef<HTMLDivElement>(null)
  const oneTeamTopTilesRef = useRef<HTMLDivElement>(null)
  const oneTeamBottomTilesRef = useRef<HTMLDivElement>(null)
  const [oneTeamVideoLoaded, setOneTeamVideoLoaded] = useState(false)

  // Launch video refs for iOS auto-resumption & reliable playback
  const launch1VideoRef = useRef<HTMLVideoElement>(null)
  const launch2VideoRef = useRef<HTMLVideoElement>(null)
  const launch3VideoRef = useRef<HTMLVideoElement>(null)

  // Hero specific elements
  const heroVideoRef = useRef<HTMLVideoElement>(null)
  const heroContentRef = useRef<HTMLDivElement>(null)
  const apexTextRef = useRef<HTMLDivElement>(null)
  const brandProgressRef = useRef<number>(0)
  const brandSkipRef = useRef<boolean>(false)

  const [isPlaying, setIsPlaying] = useState(true)
  const [videoLoaded, setVideoLoaded] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [activeStep, setActiveStep] = useState(() => {
    if (typeof window === 'undefined') return 0
    const hash = window.location.hash.replace('#', '').toLowerCase()
    if (hash === 'launches') return 1
    if (hash === 'collection' || hash === 'communities' || hash === 'residences') return 5
    if (hash === 'spaces') return 8
    if (hash === 'services') return 7
    return 0
  })

  // Collection carousel & filter state
  const [colSearchQuery, setColSearchQuery] = useState('')
  const [selectedCountry, setSelectedCountry] = useState('All')
  const [activeColIndex, setActiveColIndex] = useState(0)
  const prevActiveColIndexRef = useRef(0)
  const isDraggingColRef = useRef(false)
  const colDragStartXRef = useRef(0)
  const colDragStartYRef = useRef(0)
  const colLastStepXRef = useRef(0)
  const colSteppedInGestureRef = useRef(false)
  const hasDraggedColRef = useRef(false)
  const colStageRef = useRef<HTMLDivElement | null>(null)
  const colGestureLockRef = useRef<'idle' | 'undecided' | 'horizontal' | 'vertical'>('idle')
  const colPointerIdRef = useRef<number | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const [isMobileDevice, setIsMobileDevice] = useState(false)
  const [viewportResolved, setViewportResolved] = useState(false)
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 1280, h: 800 })

  useIsomorphicLayoutEffect(() => {
    let rafId: number | null = null
    const applyResize = () => {
      rafId = null
      const w = window.innerWidth
      const h = window.innerHeight
      setIsMobile((prev) => (prev !== (w < 768) ? w < 768 : prev))
      setIsMobileDevice((prev) => (prev !== (w <= 1024) ? w <= 1024 : prev))
      setViewportSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
      setViewportResolved(true)
    }
    const handleResize = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(applyResize)
    }
    applyResize()
    window.addEventListener('resize', handleResize, { passive: true })
    window.addEventListener('orientationchange', handleResize, { passive: true })
    return () => {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('orientationchange', handleResize)
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [])

  // Art-direction video resolution: mobile video for phones, tablets & iPads, desktop video for wider screens
  const hasDistinctHeroMobileVideo = Boolean(
    homepageContent?.heroVideoMobileUrl &&
    homepageContent?.heroVideoUrl &&
    homepageContent.heroVideoMobileUrl !== homepageContent.heroVideoUrl
  )
  const canRenderHeroVideo = Boolean(
    (homepageContent?.heroVideoUrl || homepageContent?.heroVideoMobileUrl) &&
    (!hasDistinctHeroMobileVideo || viewportResolved)
  )

  const activeHeroVideoUrl =
    (isMobileDevice && homepageContent?.heroVideoMobileUrl)
      ? homepageContent.heroVideoMobileUrl
      : (homepageContent?.heroVideoUrl || homepageContent?.heroVideoMobileUrl || '')

  const activeHeroVideoThumb =
    (isMobileDevice && homepageContent?.heroVideoMobileThumb)
      ? homepageContent.heroVideoMobileThumb
      : (homepageContent?.heroVideoThumb || homepageContent?.heroVideoMobileThumb || '')

  // Art-direction video resolution for Featured Launches (Launch 1, 2, 3)
  const launch1ActiveVideo = (isMobileDevice && LAUNCHES[0]?.videoMobileSrc)
    ? LAUNCHES[0].videoMobileSrc
    : (LAUNCHES[0]?.videoSrc || LAUNCHES[0]?.videoMobileSrc || '')

  const launch1ActiveThumb = (isMobileDevice && LAUNCHES[0]?.fallbackMobileSrc)
    ? LAUNCHES[0].fallbackMobileSrc
    : (LAUNCHES[0]?.fallbackSrc || LAUNCHES[0]?.fallbackMobileSrc || '')

  const launch2ActiveVideo = (isMobileDevice && LAUNCHES[1]?.videoMobileSrc)
    ? LAUNCHES[1].videoMobileSrc
    : (LAUNCHES[1]?.videoSrc || LAUNCHES[1]?.videoMobileSrc || '')

  const launch2ActiveThumb = (isMobileDevice && LAUNCHES[1]?.fallbackMobileSrc)
    ? LAUNCHES[1].fallbackMobileSrc
    : (LAUNCHES[1]?.fallbackSrc || LAUNCHES[1]?.fallbackMobileSrc || '')

  const launch3ActiveVideo = (isMobileDevice && LAUNCHES[2]?.videoMobileSrc)
    ? LAUNCHES[2].videoMobileSrc
    : (LAUNCHES[2]?.videoSrc || LAUNCHES[2]?.videoMobileSrc || '')

  const launch3ActiveThumb = (isMobileDevice && LAUNCHES[2]?.fallbackMobileSrc)
    ? LAUNCHES[2].fallbackMobileSrc
    : (LAUNCHES[2]?.fallbackSrc || LAUNCHES[2]?.fallbackMobileSrc || '')

  const [mounted, setMounted] = useState(false)
  const [isGsapReady, setIsGsapReady] = useState(false)
  const [isPageReady, setIsPageReady] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Mark homepage ready when GSAP is initialized and hero video (if configured) has loaded
  useEffect(() => {
    if (isGsapReady && (videoLoaded || !activeHeroVideoUrl)) {
      setIsPageReady(true)
    }
  }, [isGsapReady, videoLoaded, activeHeroVideoUrl])

  // Safety fallback timer ensuring loading overlay dismisses cleanly after at most 2500ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsPageReady(true)
    }, 2500)
    return () => clearTimeout(timer)
  }, [])
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null)
  const [roundVisitingHref, setRoundVisitingHref] = useState<string | null>(null)
  const [navigatingMessage, setNavigatingMessage] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      setNavigatingHref(null)
      setRoundVisitingHref(null)
    }
  }, [])

  const handleExploreCountry = (e: React.MouseEvent, href: string, title?: string) => {
    e.preventDefault()
    e.stopPropagation()
    setNavigatingHref(href)
    if (title) {
      setNavigatingMessage(`Opening ${title}...`)
    } else {
      setNavigatingMessage('Entering Destination...')
    }
    router.push(href)
  }

  const handleExploreLaunch = (e: React.MouseEvent, href: string, title?: string) => {
    e.preventDefault()
    e.stopPropagation()
    setNavigatingHref(href)
    setNavigatingMessage(title ? `Entering ${title}...` : 'Entering Residence...')
    router.push(href)
  }

  const handleServiceCardClick = (e: React.MouseEvent, href: string, title: string) => {
    e.preventDefault()
    e.stopPropagation()
    setNavigatingHref(href)
    setNavigatingMessage(`Opening ${title}...`)
    router.push(href)
  }

  // Universal iOS & Mobile WebKit safe play helper
  const playSafely = useCallback((video: HTMLVideoElement | null) => {
    if (!video) return
    try {
      video.muted = true
      video.defaultMuted = true
      video.playsInline = true
      video.setAttribute('muted', '')
      video.setAttribute('playsinline', '')
      video.setAttribute('webkit-playsinline', 'true')
      const p = video.play()
      if (p !== undefined) {
        p.then(() => {
          if (video === heroVideoRef.current) setIsPlaying(true)
        }).catch(() => {
          // Handled silently for strict autoplay policies
        })
      }
    } catch {
      // safe fallback
    }
  }, [])

  // Universal video playback initialization across desktop and mobile (iOS & Android)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hero-in-view', { detail: { isHero: true } }))
    }

    const syncActiveStepVideo = () => {
      const step = lastStepRef.current
      const vHero = heroVideoRef.current
      const vL1 = launch1VideoRef.current
      const vL2 = launch2VideoRef.current
      const vL3 = launch3VideoRef.current
      const vOne = oneTeamVideoRef.current
      const vAdv = advisoryVideoRef.current

      if (step === 0) playSafely(vHero)
      else if (vHero && !vHero.paused) { try { vHero.pause() } catch {} }

      if (step === 2) playSafely(vL1)
      else if (vL1 && !vL1.paused) { try { vL1.pause() } catch {} }

      if (step === 3) playSafely(vL2)
      else if (vL2 && !vL2.paused) { try { vL2.pause() } catch {} }

      if (step === 4) playSafely(vL3)
      else if (vL3 && !vL3.paused) { try { vL3.pause() } catch {} }

      if (step === 7) playSafely(vOne)
      else if (vOne && !vOne.paused) { try { vOne.pause() } catch {} }

      if (step === 9) playSafely(vAdv)
      else if (vAdv && !vAdv.paused) { try { vAdv.pause() } catch {} }
    }

    // Play ONLY the active hero video on initial mount
    syncActiveStepVideo()

    // Unlock WebKit/iOS media engine on first user interaction strictly for active video
    window.addEventListener('touchstart', syncActiveStepVideo, { once: true, passive: true })
    window.addEventListener('scroll', syncActiveStepVideo, { once: true, passive: true })
    window.addEventListener('pointerdown', syncActiveStepVideo, { once: true, passive: true })

    return () => {
      window.removeEventListener('touchstart', syncActiveStepVideo)
      window.removeEventListener('scroll', syncActiveStepVideo)
      window.removeEventListener('pointerdown', syncActiveStepVideo)
    }
  }, [playSafely])

  const togglePlayPause = (e: React.MouseEvent) => {
    e.stopPropagation()
    const video = heroVideoRef.current
    if (!video) return
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => { })
    } else {
      video.pause()
      setIsPlaying(false)
    }
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    router.push('/collection')
  }

  const totalItems = COLLECTION_COUNTRIES.length
  const normalizedActiveColIndex =
    totalItems > 0 ? ((activeColIndex % totalItems) + totalItems) % totalItems : 0

  useEffect(() => {
    prevActiveColIndexRef.current = normalizedActiveColIndex
  }, [normalizedActiveColIndex])

  // Infinite looping in both directions
  const handlePrevCol = useCallback(() => {
    if (totalItems === 0) return
    setActiveColIndex((prev) => (((prev - 1) % totalItems) + totalItems) % totalItems)
  }, [totalItems])

  const handleNextCol = useCallback(() => {
    if (totalItems === 0) return
    setActiveColIndex((prev) => ((prev + 1) % totalItems + totalItems) % totalItems)
  }, [totalItems])

  // Non-passive wheel listener for The Collection:
  // - Trackpad 2-finger horizontal swipe rotates destination cards and blocks diagonal page jitter.
  // - Mouse wheel & vertical trackpad scroll pass straight through to Lenis/GSAP so the page never gets stuck.
  useEffect(() => {
    const el = colStageRef.current
    if (!el) return

    let wheelAccX = 0
    let lastStepTime = 0

    const onNativeWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX)
      const absY = Math.abs(e.deltaY)

      // If user swipes horizontally on trackpad (explicit horizontal intent)
      if (absX > absY * 1.5 && absX > 8) {
        e.preventDefault()
        e.stopPropagation()

        const now = Date.now()
        wheelAccX += e.deltaX

        // 1 step per swipe gesture with 300ms cooldown for crisp, premium responsiveness
        if (now - lastStepTime > 300 && Math.abs(wheelAccX) > 25) {
          if (wheelAccX > 0) {
            handleNextCol()
          } else {
            handlePrevCol()
          }
          wheelAccX = 0
          lastStepTime = now
        }
      } else {
        // Vertical wheel / scroll: do NOT preventDefault, do NOT stopPropagation!
        // Reset horizontal accumulator and let Lenis/GSAP scroll naturally!
        wheelAccX = 0
      }
    }

    el.addEventListener('wheel', onNativeWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', onNativeWheel)
    }
  }, [handleNextCol, handlePrevCol])

  // Precision native touch listener for mobile:
  // - Cleanly isolates horizontal carousel swiping from vertical page scrolling with high-confidence angle arbitration (ratio >= 1.4, dist >= 10px).
  // - Calls e.preventDefault() exclusively on horizontal swipes and pauses Lenis, preventing reverse/downward scroll jumps!
  // - Leaves vertical & diagonal touch swipes 100% untouched so the page scrolls with natural native momentum.
  useEffect(() => {
    const el = colStageRef.current
    if (!el) return

    let touchStartX = 0
    let touchStartY = 0
    let touchLastStepX = 0
    let touchSteppedInGesture = false
    let touchGestureLock: 'idle' | 'undecided' | 'horizontal' | 'vertical' = 'idle'

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      touchStartX = t.clientX
      touchStartY = t.clientY
      touchLastStepX = t.clientX
      touchSteppedInGesture = false
      touchGestureLock = 'undecided'
    }

    const onTouchMove = (e: TouchEvent) => {
      if (touchGestureLock === 'idle' || e.touches.length !== 1) return
      const t = e.touches[0]
      const deltaX = t.clientX - touchStartX
      const deltaY = t.clientY - touchStartY
      const absX = Math.abs(deltaX)
      const absY = Math.abs(deltaY)

      if (touchGestureLock === 'undecided') {
        const dist = Math.hypot(deltaX, deltaY)
        if (dist < 5) return // wait for gesture intent

        if (absX >= absY) {
          // Horizontal swipe intent: lock to carousel rotation!
          touchGestureLock = 'horizontal'
          try {
            ;(window as any).__lenis?.stop()
          } catch {}
        } else {
          // Vertical swipe intent: let browser & Lenis scroll natively without interference
          touchGestureLock = 'vertical'
          try {
            ;(window as any).__lenis?.start()
          } catch {}
          return
        }
      }

      if (touchGestureLock === 'horizontal') {
        // Prevent default cancels the browser's native vertical scrolling AND stops window scroll!
        if (e.cancelable) e.preventDefault()
        e.stopPropagation()

        const stepThreshold = 38
        const stepDelta = t.clientX - touchLastStepX
        if (stepDelta <= -stepThreshold) {
          handleNextCol()
          touchLastStepX = t.clientX
          touchSteppedInGesture = true
        } else if (stepDelta >= stepThreshold) {
          handlePrevCol()
          touchLastStepX = t.clientX
          touchSteppedInGesture = true
        }
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (touchGestureLock === 'horizontal') {
        try {
          ;(window as any).__lenis?.start()
        } catch {}
        const t = e.changedTouches[0]
        if (t && !touchSteppedInGesture) {
          const totalDelta = t.clientX - touchStartX
          if (totalDelta < -18) {
            handleNextCol()
          } else if (totalDelta > 18) {
            handlePrevCol()
          }
        }
      }
      touchGestureLock = 'idle'
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchEnd, { passive: true })

    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      try {
        ;(window as any).__lenis?.start()
      } catch {}
    }
  }, [handleNextCol, handlePrevCol])

  const handleColPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Native touch listener handles mobile touches; pointer events handle mouse & pen
    if (e.pointerType === 'touch') return
    if (totalItems <= 1) return
    const target = e.target as HTMLElement | null
    if (target?.closest('button, a, input')) return
    if (e.pointerType === 'mouse' && e.button !== 0) return

    colDragStartXRef.current = e.clientX
    colDragStartYRef.current = e.clientY
    colLastStepXRef.current = e.clientX
    colSteppedInGestureRef.current = false
    hasDraggedColRef.current = false
    colPointerIdRef.current = e.pointerId
    colGestureLockRef.current = 'undecided'
    isDraggingColRef.current = true
  }

  const handleColPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    if (!isDraggingColRef.current) return
    if (colPointerIdRef.current !== null && e.pointerId !== colPointerIdRef.current) return

    const deltaX = e.clientX - colDragStartXRef.current
    const deltaY = e.clientY - colDragStartYRef.current
    const absX = Math.abs(deltaX)
    const absY = Math.abs(deltaY)

    // Gesture arbitration: determine if the user intends a vertical page scroll or horizontal card rotate
    if (colGestureLockRef.current === 'undecided') {
      const dist = Math.hypot(deltaX, deltaY)
      if (dist < 10) return

      if (absX > absY * 1.3) {
        colGestureLockRef.current = 'horizontal'
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // safe fallback
        }
      } else {
        colGestureLockRef.current = 'vertical'
        isDraggingColRef.current = false
        return
      }
    }

    if (colGestureLockRef.current === 'horizontal') {
      e.stopPropagation()
      if (absX > 6) {
        hasDraggedColRef.current = true
      }

      const stepThreshold = isMobile ? 45 : 70
      const stepDelta = e.clientX - colLastStepXRef.current
      if (stepDelta <= -stepThreshold) {
        handleNextCol()
        colLastStepXRef.current = e.clientX
        colSteppedInGestureRef.current = true
      } else if (stepDelta >= stepThreshold) {
        handlePrevCol()
        colLastStepXRef.current = e.clientX
        colSteppedInGestureRef.current = true
      }
    }
  }

  const handleColPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    if (!isDraggingColRef.current && colGestureLockRef.current !== 'horizontal') {
      colGestureLockRef.current = 'idle'
      colPointerIdRef.current = null
      return
    }

    const wasHorizontal = colGestureLockRef.current === 'horizontal'
    isDraggingColRef.current = false
    colGestureLockRef.current = 'idle'
    colPointerIdRef.current = null

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // safe fallback
    }

    if (wasHorizontal) {
      const totalDelta = e.clientX - colDragStartXRef.current
      if (!colSteppedInGestureRef.current) {
        if (totalDelta < -20) {
          handleNextCol()
          hasDraggedColRef.current = true
        } else if (totalDelta > 20) {
          handlePrevCol()
          hasDraggedColRef.current = true
        }
      }

      if (hasDraggedColRef.current) {
        setTimeout(() => {
          hasDraggedColRef.current = false
        }, 120)
      }
    }
  }

  // Country selection filter
  const handleSelectCountry = (filterVal: string) => {
    setSelectedCountry(filterVal)
    if (filterVal !== 'All') {
      const idx = COLLECTION_COUNTRIES.findIndex((c) => c.countryKey === filterVal)
      if (idx !== -1) {
        setActiveColIndex(idx)
      }
    }
  }

  // Country / property search
  const handleColSearchChange = (val: string) => {
    setColSearchQuery(val)
    if (val.trim()) {
      const q = val.toLowerCase().trim()
      const idx = COLLECTION_COUNTRIES.findIndex(
        (c) =>
          c.countryName.toLowerCase().includes(q) ||
          c.countryKey.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.cities.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.specs.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      )
      if (idx !== -1) {
        setActiveColIndex(idx)
        setSelectedCountry(COLLECTION_COUNTRIES[idx].countryKey)
      }
    }
  }

  // Keyboard navigation for Collection carousel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        handlePrevCol()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        handleNextCol()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handlePrevCol, handleNextCol])

  const handleVisitButtonClick = useCallback((e: React.MouseEvent, href: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (!href) return
    const targetHref = href.includes('?') ? href : `${href}?from=spaces`
    setRoundVisitingHref(targetHref)
    router.push(targetHref)
  }, [router])

  const renderRoundCard = useCallback(
    (item: CarouselCardItem) => {
      const targetHref = item.href ? (item.href.includes('?') ? item.href : `${item.href}?from=spaces`) : ''

      return (
        <div
          role="button"
          tabIndex={0}
          data-interactive="true"
          className={cn(
            "relative w-full h-full rounded-2xl overflow-hidden transition-all duration-300 group cursor-pointer touch-pan-y",
            themeTokens.spacesInTheRound.cardBorder(isLight)
          )}
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            touchAction: 'pan-y',
          }}
          onClick={(e) => {
            if (targetHref) {
              e.stopPropagation()
              setRoundVisitingHref(targetHref)
              router.push(targetHref)
            }
          }}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && targetHref) {
              e.preventDefault()
              e.stopPropagation()
              setRoundVisitingHref(targetHref)
              router.push(targetHref)
            }
          }}
          onPointerDown={(e) => {
            const el = e.target as HTMLElement | null
            if (el?.closest('a, button, [data-interactive="true"]')) {
              e.stopPropagation()
            }
          }}
          onTouchStart={(e) => {
            const t = e.touches[0]
            roundCardTouchRef.current = { x: t.clientX, y: t.clientY, time: Date.now() }
          }}
          onTouchEnd={(e) => {
            if (!roundCardTouchRef.current) return
            const t = e.changedTouches[0]
            const dx = Math.abs(t.clientX - roundCardTouchRef.current.x)
            const dy = Math.abs(t.clientY - roundCardTouchRef.current.y)
            const dt = Date.now() - roundCardTouchRef.current.time
            // If finger movement is < 12px within 400ms, this is a clean tap, not a drag!
            if (dx < 12 && dy < 12 && dt < 400 && targetHref) {
              e.stopPropagation()
              setRoundVisitingHref(targetHref)
              router.push(targetHref)
            }
          }}
        >
          {item.image ? (
            <img
              src={item.image}
              alt={item.title || 'Property'}
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-[#071230]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,10,28,0.90)] via-[rgba(4,10,28,0.25)] to-transparent pointer-events-none" />

          <div className="absolute inset-x-0 bottom-0 p-2 sm:p-4 flex items-center justify-between gap-1 sm:gap-2 z-20">
            <div className="flex flex-col min-w-0 flex-1">
              <span className="font-mono text-[8px] sm:text-xs uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#FFFFFF] font-medium drop-shadow-md truncate">
                {item.title}
              </span>
              {item.subtitle && (
                <span className={cn(
                  "font-mono text-[7px] sm:text-[9px] uppercase tracking-wider truncate",
                  isLight ? "text-neutral-300" : "text-[#B8C7E6]/80"
                )}>
                  {item.subtitle}
                </span>
              )}
            </div>

            {targetHref ? (
              <Link
                href={targetHref}
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation()
                  setRoundVisitingHref(targetHref)
                }}
                onPointerDown={(e) => {
                  e.stopPropagation()
                }}
                onTouchStart={(e) => {
                  e.stopPropagation()
                }}
                className={cn(
                  "pointer-events-auto inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full font-mono text-[7px] sm:text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] transition-all duration-300 cursor-pointer shrink-0",
                  roundVisitingHref === targetHref
                    ? "bg-[#0B1838] text-[#FFFFFF] border-[rgba(184,199,230,0.45)] font-semibold cursor-wait"
                    : themeTokens.spacesInTheRound.visitButton(isLight)
                )}
                aria-label={`Visit ${item.title}`}
              >
                {roundVisitingHref === targetHref ? (
                  <>
                    <OrbitalLoader size="xs" className="w-3 h-3" />
                    <span>ENTERING...</span>
                  </>
                ) : (
                  <>
                    <span>VISIT</span>
                    <ArrowUpRight size={10} className="group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
                  </>
                )}
              </Link>
            ) : (
              <span className="text-[10px] text-gray-500 font-mono">UNLISTED</span>
            )}
          </div>
        </div>
      )
    },
    [isLight, roundVisitingHref, router]
  )

  // GSAP ScrollTrigger Master Pinned Stack
  // Pinned sequence:
  // Layer 0: Hero Video
  // Layer 1: New Launches Intro overlay
  // Layer 2: Video 1 (The Meridian) overlay
  // Layer 3: Video 2 (Aurelia Villa) overlay
  // Layer 4: Video 3 (The Peninsula Reserve) overlay
  // Layer 5: The Collection overlay (smoothly covers Video 3, occupies 100vh, holds pinned)
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)
    ScrollTrigger.config({ ignoreMobileResize: true })

    const container = containerRef.current
    const pinEl = pinRef.current
    const l0 = layer0Ref.current
    const l1 = layer1Ref.current
    const l2 = layer2Ref.current
    const l3 = layer3Ref.current
    const l4 = layer4Ref.current
    const l5 = layer5Ref.current
    const l6 = layer6Ref.current
    const l7 = layer7Ref.current
    const l8 = layer8Ref.current
    const l9 = layer9Ref.current
    const topTiles = oneTeamTopTilesRef.current
    const bottomTiles = oneTeamBottomTilesRef.current
    const videoWrap = oneTeamVideoWrapRef.current
    const heroContent = heroContentRef.current
    const apexText = apexTextRef.current

    if (!container || !pinEl || !l0 || !l1 || !l2 || !l3 || !l4 || !l5 || !l6 || !l7 || !l8 || !l9) {
      setIsGsapReady(true)
      return
    }

    const ctx = gsap.context(() => {
      const isMob = window.innerWidth < 768
      // Shorten only the mobile hero/globe scroll runway so it completes in ~1-2 crisp swipes instead of 5
      const heroDur = isMob ? 11.0 : 26.0
      const heroShift = heroDur - 26.0
      const totalDur = 103.15 + heroShift
      const at = (t: number) => t + heroShift
      const heroRatio = heroDur / 26.0
      const pAt = (rawTime: number) => at(rawTime) / totalDur

      // Initial States:
      brandProgressRef.current = 0
      gsap.set(l0, { yPercent: 0, opacity: 1, visibility: 'inherit' })
      // Layer 1 sits ready behind the orbital expansion reveal — uses GPU-composited opacity+scale (zero clip-path raster lag on mobile/reverse scroll)
      gsap.set(l1, { yPercent: 0, opacity: 0, scale: 0.96, visibility: 'hidden' })
      gsap.set([l2, l3, l4, l5, l6, l7, l8], { yPercent: 100, opacity: 1, visibility: 'inherit' })
      gsap.set(l9, { yPercent: 100, opacity: 1, visibility: 'hidden' })
      if (apexText && apexText.style.visibility !== 'hidden') gsap.set(apexText, { y: 0, scale: 1.0, opacity: 0.95 })
      if (topTiles) gsap.set(topTiles, { yPercent: isMob ? -160 : -140, opacity: 0 })
      if (bottomTiles) gsap.set(bottomTiles, { yPercent: isMob ? 160 : 140, opacity: 0 })
      if (videoWrap) gsap.set(videoWrap, { scale: 1.0 })
      if (heroContent) gsap.set(heroContent, { opacity: 1 })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * (window.innerWidth < 768 ? 5.4 : 13.0))}`,
          pin: pinEl,
          pinSpacing: true,
          scrub: isMob ? perfProfile.mobileScrub : 1.0,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress
            // Allow intentional fast-skip past New Launches (e.g. nav jump to Collection/Contact)
            brandSkipRef.current = p > pAt(30.65)
            let nextStep = 0
            if (p < pAt(26.0)) {
              nextStep = 0
            } else if (p < pAt(30.65)) {
              nextStep = 1
            } else if (p < pAt(38.65)) {
              nextStep = 2
            } else if (p < pAt(46.65)) {
              nextStep = 3
            } else if (p < pAt(54.65)) {
              nextStep = 4
            } else if (p < pAt(64.15)) {
              nextStep = 5
            } else if (p < pAt(72.65)) {
              nextStep = 6
            } else if (p < pAt(84.15)) {
              nextStep = 7
            } else if (p < pAt(93.65)) {
              nextStep = 8
            } else {
              nextStep = 9
            }

            if (nextStep !== lastStepRef.current) {
              const prevStep = lastStepRef.current
              lastStepRef.current = nextStep
              setActiveStep(nextStep)

              if (typeof window !== 'undefined') {
                if ((prevStep === 0) !== (nextStep === 0)) {
                  window.dispatchEvent(new CustomEvent('hero-in-view', { detail: { isHero: nextStep === 0 } }))
                }
                window.dispatchEvent(new CustomEvent('apex-step-change', { detail: { progress: p, step: nextStep } }))
              }

              // Play only the active step's video and pause all others to free mobile 30fps GPU/decoder bandwidth
              const pauseIfPlaying = (v: HTMLVideoElement | null) => {
                if (v && !v.paused) {
                  try { v.pause() } catch {}
                }
              }

              if (nextStep === 0) playSafely(heroVideoRef.current)
              else pauseIfPlaying(heroVideoRef.current)

              if (nextStep === 2) playSafely(launch1VideoRef.current)
              else pauseIfPlaying(launch1VideoRef.current)

              if (nextStep === 3) playSafely(launch2VideoRef.current)
              else pauseIfPlaying(launch2VideoRef.current)

              if (nextStep === 4) playSafely(launch3VideoRef.current)
              else pauseIfPlaying(launch3VideoRef.current)

              if (nextStep === 7) playSafely(oneTeamVideoRef.current)
              else pauseIfPlaying(oneTeamVideoRef.current)

              if (nextStep === 9) playSafely(advisoryVideoRef.current)
              else pauseIfPlaying(advisoryVideoRef.current)
            }
          },
        },
      })

      // ─── STAGE 0: HERO PINNED (0.0 to 2.5) ───
      if (apexText && apexText.style.visibility !== 'hidden') {
        tl.to(
          apexText,
          {
            y: isMob ? -24 : -38,
            scale: isMob ? 1.05 : 1.08,
            opacity: 1,
            duration: 0.8,
            ease: 'power2.out',
          },
          0.1
        )
        tl.to(
          apexText,
          {
            y: isMob ? -24 : -38,
            scale: isMob ? 1.05 : 1.08,
            opacity: 1,
            duration: 1.0,
            ease: 'none',
          },
          0.9
        )
        tl.to(
          apexText,
          {
            opacity: 0,
            y: isMob ? -42 : -60,
            duration: 0.5,
            ease: 'power1.in',
          },
          2.0
        )
      }

      // ─── STAGE 0: HERO 3D BRAND SCROLL TRANSITION (0.0 to heroDur) ───
      // Desktop keeps the unhurried 26.0 runway; mobile uses a tighter 11.0 runway (~1-2 swipes)
      const brandDriver = { value: 0 }
      tl.to(
        brandDriver,
        {
          value: 1,
          duration: heroDur,
          ease: 'none',
          onUpdate: () => {
            brandProgressRef.current = brandDriver.value
          },
        },
        0
      )

      if (heroContent) {
        tl.to(heroContent, { opacity: 0, duration: 2.4 * heroRatio, ease: 'power1.out' }, 0.2 * heroRatio)
      }

      // ─── STAGE 5-6: ORBITAL EXPANSION REVEALS "NEW LAUNCHES" ───
      // Layer 1 opacity/scale and Layer 0 visibility are now driven directly by the
      // time-controlled cinematicProgress inside ApexBrandTransition so fast swipes
      // NEVER cover or skip the globe sequence prematurely.

      // ─── STAGE 1 HOLD: NEW LAUNCHES PINNED (26.15 to 30.65, duration 4.5) ───
      tl.to(
        l1,
        { yPercent: 0, duration: 4.5, ease: 'none' },
        at(26.15)
      )

      // ─── STAGE 2: VIDEO 1 (THE MERIDIAN) OVERLAYS NEW LAUNCHES (30.65 to 34.15, duration 3.5) ───
      tl.to(
        l2,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(30.65)
      )

      // ─── STAGE 2 HOLD: VIDEO 1 PINNED (34.15 to 38.65, duration 4.5) ───
      tl.set(l1, { visibility: 'hidden' }, at(34.15))
      tl.to(
        l2,
        { yPercent: 0, duration: 4.5, ease: 'none' },
        at(34.15)
      )

      // ─── STAGE 3: VIDEO 2 (AURELIA VILLA) OVERLAYS VIDEO 1 (38.65 to 42.15, duration 3.5) ───
      tl.to(
        l3,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(38.65)
      )

      // ─── STAGE 3 HOLD: VIDEO 2 PINNED (42.15 to 46.65, duration 4.5) ───
      tl.set(l2, { visibility: 'hidden' }, at(42.15))
      tl.to(
        l3,
        { yPercent: 0, duration: 4.5, ease: 'none' },
        at(42.15)
      )

      // ─── STAGE 4: VIDEO 3 (THE PENINSULA RESERVE) OVERLAYS VIDEO 2 (46.65 to 50.15, duration 3.5) ───
      tl.to(
        l4,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(46.65)
      )

      // ─── STAGE 4 HOLD: VIDEO 3 PINNED (50.15 to 54.65, duration 4.5) ───
      tl.set(l3, { visibility: 'hidden' }, at(50.15))
      tl.to(
        l4,
        { yPercent: 0, duration: 4.5, ease: 'none' },
        at(50.15)
      )

      // ─── STAGE 5: THE COLLECTION OVERLAYS VIDEO 3 (54.65 to 58.15, duration 3.5) ───
      tl.to(
        l5,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(54.65)
      )

      // ─── STAGE 5 HOLD: THE COLLECTION PINNED (58.15 to 64.15, duration 6.0) ───
      // Generous hold allowing full browsing of destination cards & filters
      tl.set(l4, { visibility: 'hidden' }, at(58.15))
      tl.to(
        l5,
        { yPercent: 0, duration: 6.0, ease: 'none' },
        at(58.15)
      )

      // ─── STAGE 6: "ONE TEAM, END TO END" TEXT PAGE OVERLAYS THE COLLECTION (64.15 to 67.65, duration 3.5) ───
      tl.to(
        l6,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(64.15)
      )

      // ─── STAGE 6 HOLD: TEXT PAGE (67.65 to 72.65, duration 5.0) ───
      tl.set(l5, { visibility: 'hidden' }, at(67.65))
      tl.to(
        l6,
        { yPercent: 0, duration: 5.0, ease: 'none' },
        at(67.65)
      )

      // ─── STAGE 7: ONE TEAM PINNED VIDEO RISES TO CENTER (72.65 to 75.15, duration 2.5) ───
      tl.to(
        l7,
        { yPercent: 0, duration: 2.5, ease: 'none' },
        at(72.65)
      )

      // ─── STAGE 7 HOLD: PINNED VIDEO HOLDS CENTERED ALONE (75.15 to 77.65, duration 2.5) ───
      tl.set(l6, { visibility: 'hidden' }, at(75.15))
      tl.to(
        l7,
        { yPercent: 0, duration: 2.5, ease: 'none' },
        at(75.15)
      )

      // ─── STAGE 8: 4 SERVICE TILES REVEAL AROUND CENTRAL VIDEO (77.65 to 80.65, duration 3.0) ───
      if (topTiles) {
        tl.to(
          topTiles,
          { yPercent: 0, opacity: 1, duration: 3.0, ease: 'none' },
          at(77.65)
        )
      }
      if (bottomTiles) {
        tl.to(
          bottomTiles,
          { yPercent: 0, opacity: 1, duration: 3.0, ease: 'none' },
          at(77.65)
        )
      }

      // ─── STAGE 8 HOLD: COMPLETE 5-PANEL COMPOSITION (80.65 to 84.15, duration 3.5) ───
      tl.to(
        l7,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(80.65)
      )

      // ─── STAGE 9: "SPACES IN THE ROUND" OVERLAYS ONE TEAM (84.15 to 87.65, duration 3.5) ───
      tl.to(
        l8,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(84.15)
      )

      // ─── STAGE 9 HOLD: "SPACES IN THE ROUND" (87.65 to 93.65, duration 6.0) ───
      // Generous hold allowing interactive exploration of 3D rotating carousel
      tl.set(l7, { visibility: 'hidden' }, at(87.65))
      tl.to(
        l8,
        { yPercent: 0, duration: 6.0, ease: 'none' },
        at(87.65)
      )

      // ─── STAGE 10: "PRIVATE ADVISORY" OVERLAYS "SPACES IN THE ROUND" (93.65 to 97.15, duration 3.5) ───
      tl.set(l9, { visibility: 'inherit' }, at(93.15))
      tl.to(
        l9,
        { yPercent: 0, duration: 3.5, ease: 'none' },
        at(93.65)
      )

      // ─── STAGE 10 HOLD: "PRIVATE ADVISORY" (97.15 to 103.15, duration 6.0) ───
      // Generous hold allowing full appreciation of advisory invitation before natural footer unpin
      tl.set(l8, { visibility: 'hidden' }, at(97.15))
      tl.to(
        l9,
        { yPercent: 0, duration: 6.0, ease: 'none' },
        at(97.15)
      )

      const getProgressForTarget = (targetName: string): number | null => {
        const clean = (targetName || '').replace('#', '').toLowerCase()
        if (clean === 'home' || clean === '') return 0.0
        if (clean === 'launches') return pAt(28.4)
        if (clean === 'collection' || clean === 'communities' || clean === 'residences') return pAt(61.15)
        if (clean === 'services' || clean === 'about' || clean === 'portfolio') return pAt(70.15)
        if (clean === 'spaces') return pAt(90.65)
        if (clean === 'contact' || clean === 'advisory' || clean === 'speak-with-us' || clean === 'enquiry') return pAt(100.15)
        return null
      }

      // Enforce manual scroll restoration so browser does not snap back to (0,0) before our target
      if (typeof window !== 'undefined' && 'scrollRestoration' in history) {
        history.scrollRestoration = 'manual'
      }

      const computeTargetY = (targetProgress: number): number => {
        const isMob = window.innerWidth < 768
        const fallbackDist = (isMob ? 5.8 : 10.5) * window.innerHeight
        const st = tl.scrollTrigger
        const start = (st && typeof st.start === 'number') ? st.start : 0
        const end = (st && typeof st.end === 'number' && st.end > start) ? st.end : (start + fallbackDist)
        return start + (end - start) * targetProgress
      }

      const applyScroll = (targetY: number, immediate = true) => {
        const lenis = (window as unknown as { __lenis?: { resize: () => void; scrollTo: (target: number, opts?: { immediate?: boolean; duration?: number }) => void } }).__lenis
        if (lenis) {
          lenis.resize()
          lenis.scrollTo(targetY, { immediate, duration: immediate ? 0 : 1.1 })
        } else {
          window.scrollTo({ top: targetY, behavior: immediate ? 'auto' : 'smooth' })
        }
      }

      ScrollTrigger.refresh()
      // Synchronous initial placement if arriving with hash
      const initialProgress = typeof window !== 'undefined' ? getProgressForTarget(window.location.hash) : null
      if (initialProgress !== null && initialProgress > 0) {
        tl.progress(initialProgress)
        const targetY = computeTargetY(initialProgress)
        applyScroll(targetY, true)
      }

      const handleNavigateTarget = (targetName: string, immediate = true) => {
        if (typeof window === 'undefined') return
        const targetProgress = getProgressForTarget(targetName)
        if (targetProgress === null) return

        document.body.style.overflow = ''

        const targetY = computeTargetY(targetProgress)
        const lenis = (window as unknown as { __lenis?: { resize: () => void; scrollTo: (target: number, opts?: { immediate?: boolean; duration?: number }) => void } }).__lenis

        if (immediate) {
          tl.progress(targetProgress)
          if (lenis) {
            lenis.resize()
            lenis.scrollTo(targetY, { immediate: true })
          } else {
            window.scrollTo({ top: targetY, behavior: 'auto' })
          }
        } else {
          if (lenis) {
            lenis.resize()
            lenis.scrollTo(targetY, { immediate: false, duration: 1.1 })
          } else {
            window.scrollTo({ top: targetY, behavior: 'smooth' })
          }
        }
      }

      const onApexNavigate = (e: Event) => {
        const ce = e as CustomEvent<{ target: string; immediate?: boolean }>
        if (ce.detail?.target) {
          handleNavigateTarget(ce.detail.target, ce.detail.immediate ?? false)
        }
      }

      const onHashChange = () => {
        handleNavigateTarget(window.location.hash, true)
      }

      window.addEventListener('apex-navigate', onApexNavigate)
      window.addEventListener('hashchange', onHashChange)
      window.addEventListener('popstate', onHashChange)

      // On mount with hash: apply target immediately
      if (window.location.hash) {
        handleNavigateTarget(window.location.hash, true)
        requestAnimationFrame(() => {
          handleNavigateTarget(window.location.hash, true)
        })
      }

      return () => {
        window.removeEventListener('apex-navigate', onApexNavigate)
        window.removeEventListener('hashchange', onHashChange)
        window.removeEventListener('popstate', onHashChange)
      }
    }, container)

    ScrollTrigger.refresh()
    setIsGsapReady(true)
    return () => ctx.revert()
  }, [])

  const activeColItem: CollectionCountry =
    COLLECTION_COUNTRIES[normalizedActiveColIndex] || COLLECTION_COUNTRIES[0]

  return (
    <section ref={containerRef} id="home" className={cn("relative w-full transition-colors duration-300", isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]")}>
      {/* Pinned 100vh Viewport Stage */}
      <div
        ref={pinRef}
        className={cn(
          "relative w-full h-screen h-[100dvh] overflow-hidden flex items-center justify-center select-none transition-colors duration-300",
          isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]"
        )}
      >
        {/* ══════════════════════════════════════════════════════════════════
            LAYER 0: PINNED HOMEPAGE HERO VIDEO (Stays fixed behind overlay)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer0Ref}
          style={{ zIndex: 10 }}
          className={cn(
            "absolute inset-0 w-full h-full select-none z-10 overflow-hidden transition-colors duration-300",
            isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]"
          )}
        >
          {/* Background Video (Clickable to toggle play/pause) */}
          <div
            onClick={togglePlayPause}
            className="absolute inset-0 overflow-hidden cursor-pointer"
          >
            {activeHeroVideoThumb && (
              <img
                src={activeHeroVideoThumb}
                alt="Apex Pacific Holdings"
                fetchPriority="high"
                decoding="sync"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            )}
            {canRenderHeroVideo && activeHeroVideoUrl ? (
              <video
                ref={heroVideoRef}
                key={activeHeroVideoUrl}
                src={encodeURI(activeHeroVideoUrl)}
                poster={activeHeroVideoThumb || undefined}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                onLoadedData={() => {
                  setVideoLoaded(true)
                  playSafely(heroVideoRef.current)
                }}
                onCanPlay={() => {
                  setVideoLoaded(true)
                  playSafely(heroVideoRef.current)
                }}
                onError={() => {
                  setVideoLoaded(true)
                }}
                className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  opacity: activeHeroVideoThumb ? (videoLoaded ? 1 : 0) : 1,
                }}
              />
            ) : !activeHeroVideoThumb ? (
              <div className={cn("absolute inset-0 transition-colors duration-300", isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]")} />
            ) : null}

            {/* 1. Base Subtle Transparent Pacific Ink Tint (18% opacity, pure architectural cinematic tone) */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundColor: '#040A1C',
                opacity: 0.18,
                mixBlendMode: 'multiply',
              }}
            />

            {/* 2. Restrained Pacific Ink Gradient for Depth & Readability */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'linear-gradient(to bottom, rgba(4,10,28, 0.10) 0%, rgba(4,10,28, 0.16) 50%, rgba(4,10,28, 0.32) 100%)',
              }}
            />
          </div>

          {/* Hero UI: Top Logo-Only Branding + Centered Play/Pause + Bottom High-Contrast Search Bar */}
          <div
            ref={heroContentRef}
            className="absolute inset-0 z-20 pointer-events-none will-change-[opacity]"
          >


            {/* Center Video Play/Pause Control:
                - Kept invisible (opacity-0) while playing normally so no icon obstructs the screen.
                - Appears cleanly on hover or when paused so user can tap to resume. */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  togglePlayPause(e)
                }}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className={cn(
                  "pointer-events-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full border flex items-center justify-center backdrop-blur-md transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer",
                  isLight
                    ? "border-[#0B1325]/20 hover:border-[#0B1325] bg-white/80 hover:bg-white text-[#0B1325] shadow-[0_8px_32px_rgba(0,0,0,0.12)]"
                    : "border-[rgba(184,199,230,0.38)] hover:border-[#FFFFFF] bg-[#020617]/45 hover:bg-[#020617]/70 text-[#FFFFFF] hover:text-[#B8C7E6] shadow-[0_8px_32px_rgba(1,4,14,0.6)]",
                  isPlaying ? "opacity-0 hover:opacity-100 focus:opacity-100" : "opacity-100 scale-100"
                )}
              >
                {isPlaying ? (
                  <Pause size={20} strokeWidth={2} className="drop-shadow" />
                ) : (
                  <Play size={20} strokeWidth={2} className="ml-1 drop-shadow" />
                )}
              </button>
            </div>

            {/* Bottom Search Bar — Elevated on mobile so it sits comfortably upside with generous clearance */}
            <div className="absolute bottom-28 sm:bottom-14 md:bottom-16 left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] sm:w-[calc(100%-4rem)] max-w-xl z-30 pointer-events-auto">
              <PulsingBorder
                mode={isLight ? 'light' : 'dark'}
                glowColorA="#1d6bff"
                speed={0.65}
                thickness={1.75}
                bloom={isLight ? 0.34 : 0.45}
                roundedClassName="rounded-xl"
              >
                <div
                  onClick={() => setIsSearchOpen(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setIsSearchOpen(true)
                    }
                  }}
                  className={cn(
                    "relative flex items-center justify-between rounded-[10px] backdrop-blur-2xl px-4 py-3 sm:py-3.5 transition-all duration-300 cursor-pointer group select-none",
                    isLight
                      ? "bg-white/90 hover:bg-white/95 shadow-[0_8px_30px_rgba(29,107,255,0.12)] text-[#0B1325]"
                      : "bg-[#040A1C]/82 hover:bg-[#040A1C]/90 shadow-[0_8px_30px_rgba(1,4,14,0.75)] text-[#FFFFFF]"
                  )}
                  aria-label="Open property search panel"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0 pr-3">
                    <Search
                      size={18}
                      className={cn(
                        "transition-colors flex-shrink-0",
                        isLight ? "text-[#0B1325]" : "text-[#F4F7FF] group-hover:text-[#B8C7E6]"
                      )}
                    />
                    <span className={cn(
                      "text-xs sm:text-sm font-light tracking-wide truncate",
                      isLight ? "text-[#0B1325] font-medium" : "text-[#F4F7FF]"
                    )}>
                      Find your home
                    </span>
                  </div>
                  <div className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all font-mono text-[10px] sm:text-xs tracking-[0.2em] uppercase font-medium flex-shrink-0",
                    isLight
                      ? "bg-white text-[#0B1325] border-[#0B1325]/20 hover:border-[#0B1325]/50 hover:bg-[#F5F2EC] shadow-sm"
                      : "bg-[rgba(184,199,230,0.12)] group-hover:bg-[#FFFFFF]/20 text-[#FFFFFF] group-hover:text-[#E3EAF8] border-[rgba(184,199,230,0.22)] group-hover:border-[#FFFFFF]/40"
                  )}>
                    <span>SEARCH</span>
                  </div>
                </div>
              </PulsingBorder>
            </div>
          </div>

          {/* APEX Hero Brand Typography — Completely removed as requested */}
          <div
            ref={apexTextRef}
            className="hidden pointer-events-none select-none"
            style={{ display: 'none', opacity: 0, visibility: 'hidden' }}
          />

          {/* Apex Pacific Holdings — Real-Time 3D Global Brand Scroll Transition */}
          <ApexBrandTransition
            progressRef={brandProgressRef}
            skipRef={brandSkipRef}
            nextSectionRef={layer1Ref}
            heroLayerRef={layer0Ref}
            isActiveStep={activeStep <= 1}
          />
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 1: "NEW LAUNCHES" FULL-PAGE OVERLAY (Rises over Pinned Video)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer1Ref}
          data-section="launches"
          style={{ zIndex: 20 }}
          className={cn(
            "absolute inset-0 w-full h-full flex flex-col items-center justify-center text-center px-6 sm:px-12 z-20 will-change-transform transition-colors duration-300",
            isLight
              ? "bg-[#FBF9F6] shadow-[0_-25px_60px_rgba(0,0,0,0.06)]"
              : "bg-[#040A1C] shadow-[0_-25px_60px_rgba(1,4,14,0.72)]"
          )}
        >
          {/* Ambient Lighting */}
          <div
            className="absolute inset-0 pointer-events-none opacity-25"
            style={{
              background: isLight
                ? 'radial-gradient(ellipse at 50% 50%, rgba(11, 19, 37, 0.04) 0%, transparent 68%)'
                : 'radial-gradient(ellipse at 50% 50%, rgba(184,199,230,0.30) 0%, transparent 68%)',
            }}
          />

          <div className="relative z-10 max-w-4xl mx-auto flex flex-col items-center">
            {/* Eyebrow */}
            <div className="flex items-center justify-center gap-3 mb-6 sm:mb-8">
              <span className={cn("w-8 h-px transition-colors", isLight ? "bg-[#0B1325]/30" : "bg-[#FFFFFF]/60")} />
              <span className={cn(
                "font-mono text-xs sm:text-sm tracking-[0.32em] uppercase font-medium transition-colors",
                isLight ? "text-[#6B6661]" : "text-[#B8C7E6]"
              )}>
                {homepageContent?.unveilLabel || 'NEW LAUNCHES'}
              </span>
              <span className={cn("w-8 h-px transition-colors", isLight ? "bg-[#0B1325]/30" : "bg-[#FFFFFF]/60")} />
            </div>

            {/* Headline */}
            <h2
              className={cn(
                "heading-display font-bold tracking-tight leading-[1.08] mb-5 sm:mb-8 text-balance transition-colors",
                isLight ? "text-[#0B1325]" : "text-[#FFFFFF]"
              )}
              style={{ fontSize: 'clamp(1.95rem, 5.8vw, 5.6rem)' }}
            >
              {homepageContent?.unveilHeading ? (
                renderSplitHeading(
                  homepageContent.unveilHeading,
                  isLight ? "text-[#1D263B] font-normal" : "text-[#E3EAF8]"
                )
              ) : (
                <>Unveil the Latest in <span className={isLight ? "text-[#1D263B] font-normal" : "text-[#E3EAF8]"}>Exceptional Living</span></>
              )}
            </h2>

            {/* Subtext */}
            <p className={cn(
              "font-sans text-xs sm:text-base md:text-lg font-light max-w-2xl mx-auto leading-relaxed text-pretty mb-10 sm:mb-14 transition-colors",
              isLight ? "text-[#6B6661]" : "text-[#A8B8DA]"
            )}>
              {homepageContent?.unveilSubtext || "Discover exceptional properties across our international portfolio, each selected for its location, design and long-term potential."}
            </p>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 2: LAUNCH 1 (Glides up from bottom)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer2Ref}
          style={{ zIndex: 30 }}
          className="absolute inset-0 w-full h-full will-change-transform z-30 bg-black shadow-[0_-25px_60px_rgba(0,0,0,0.95)] overflow-hidden"
        >
          {LAUNCHES[0] ? (
            <>
              {launch1ActiveVideo ? (
                <video
                  key={launch1ActiveVideo}
                  ref={launch1VideoRef}
                  src={launch1ActiveVideo}
                  poster={launch1ActiveThumb || undefined}
                  autoPlay={false}
                  loop
                  muted
                  playsInline
                  preload={perfProfile.videoPreloadMode === 'active-only' ? (activeStep === 2 ? 'auto' : 'none') : Math.abs(activeStep - 2) <= 1 ? 'auto' : 'none'}
                  onLoadedData={() => { if (!isMobile || activeStep === 2) playSafely(launch1VideoRef.current) }}
                  onCanPlay={() => { if (activeStep === 2) playSafely(launch1VideoRef.current) }}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: 1,
                  }}
                />
              ) : (launch1ActiveThumb || LAUNCHES[0].fallbackSrc) ? (
                <img
                  src={launch1ActiveThumb || LAUNCHES[0].fallbackSrc}
                  alt={LAUNCHES[0].title}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              ) : null}
              <div className={cn(
                "absolute inset-0 pointer-events-none transition-colors duration-300",
                isLight
                  ? "bg-gradient-to-t from-[#FBF9F6]/80 via-transparent to-transparent"
                  : "bg-gradient-to-t from-[#040A1C]/90 via-[rgba(4,10,28,0.20)] to-transparent"
              )} />
              <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-10 md:p-14 lg:p-16 pb-20 sm:pb-12 md:pb-16 z-20 pointer-events-none">
                <div className={cn(
                  "max-w-xl pointer-events-auto backdrop-blur-md p-5 sm:p-6 rounded-2xl border transition-all duration-300",
                  isLight
                    ? "bg-white/75 border-[#0B1325]/15 shadow-xl text-[#0B1325]"
                    : "bg-[#020617]/50 border-[rgba(184,199,230,0.22)] shadow-[0_8px_30px_rgba(1,4,14,0.72)] text-[#FFFFFF]"
                )}>
                  <span className={cn(
                    "inline-block text-[10px] sm:text-xs font-mono tracking-[0.25em] uppercase mb-0.5 sm:mb-1 transition-colors",
                    isLight ? "text-[#6B6661] font-semibold" : "text-[#B8C7E6]"
                  )}>
                    {LAUNCHES[0].tag}
                  </span>
                  <h2 className={cn(
                    "font-display text-xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-tight mb-0.5 sm:mb-1 transition-colors",
                    isLight ? "text-[#0B1325]" : "text-[#FFFFFF]"
                  )}>
                    {LAUNCHES[0].title}
                  </h2>
                  <div className={cn(
                    "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-xs font-sans tracking-[0.18em] uppercase mb-0.5 sm:mb-2 transition-colors",
                    isLight ? "text-[#6B6661]" : "text-[#A8B8DA]"
                  )}>
                    {[LAUNCHES[0].location, LAUNCHES[0].type, LAUNCHES[0].beds].filter(Boolean).map((tok, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && <span>·</span>}
                        <span>{tok}</span>
                      </React.Fragment>
                    ))}
                  </div>
                  {LAUNCHES[0].price && (
                    <div className="flex items-baseline gap-2 mb-2.5 sm:mb-4">
                      <span className={cn(
                        "text-[9px] sm:text-[10px] uppercase tracking-[0.2em] transition-colors",
                        isLight ? "text-[#6B6661]" : "text-[#A8B8DA]"
                      )}>
                        From
                      </span>
                      <span className={cn(
                        "font-display text-base sm:text-2xl md:text-3xl tracking-wide transition-colors",
                        isLight ? "text-[#0B1325] font-normal" : "text-[#FFFFFF]"
                      )}>
                        {LAUNCHES[0].price}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleExploreLaunch(e, `${LAUNCHES[0].href}?from=launches`)}
                    disabled={navigatingHref?.startsWith(LAUNCHES[0].href)}
                    className={cn(
                      "inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] transition-all duration-300 cursor-pointer disabled:opacity-90",
                      isLight
                        ? "bg-white text-[#0B1325] border border-[#0B1325]/20 hover:border-[#0B1325]/50 hover:bg-[#FDFCFB] shadow-md"
                        : "bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(184,199,230,0.45)] shadow-[0_4px_25px_rgba(1,4,14,0.72)]"
                    )}
                  >
                    {navigatingHref?.startsWith(LAUNCHES[0].href) ? (
                      <>
                        <OrbitalLoader size="xs" className="w-3.5 h-3.5" />
                        <span>Entering...</span>
                      </>
                    ) : (
                      <>
                        <span>Explore Launch</span>
                        <ArrowUpRight size={14} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-[#040A1C] text-center px-6">
              <div className="max-w-md space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#B8C7E6]">
                  Featured Launch · 01
                </span>
                <p className="font-display text-2xl text-[#F4F7FF] font-light">
                  New Residences Unveiling Soon
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 3: LAUNCH 2 (Glides up from bottom)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer3Ref}
          style={{ zIndex: 40 }}
          className="absolute inset-0 w-full h-full will-change-transform z-40 bg-black shadow-[0_-25px_60px_rgba(0,0,0,0.95)] overflow-hidden"
        >
          {LAUNCHES[1] ? (
            <>
              {launch2ActiveVideo ? (
                <video
                  key={launch2ActiveVideo}
                  ref={launch2VideoRef}
                  src={launch2ActiveVideo}
                  poster={launch2ActiveThumb || undefined}
                  autoPlay={false}
                  loop
                  muted
                  playsInline
                  preload={perfProfile.videoPreloadMode === 'active-only' ? (activeStep === 3 ? 'auto' : 'none') : Math.abs(activeStep - 3) <= 1 ? 'auto' : 'none'}
                  onLoadedData={() => { if (!isMobile || activeStep === 3) playSafely(launch2VideoRef.current) }}
                  onCanPlay={() => { if (activeStep === 3) playSafely(launch2VideoRef.current) }}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: 1,
                  }}
                />
              ) : (launch2ActiveThumb || LAUNCHES[1].fallbackSrc) ? (
                <img
                  src={launch2ActiveThumb || LAUNCHES[1].fallbackSrc}
                  alt={LAUNCHES[1].title}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              ) : null}
              <div className={cn(
                "absolute inset-0 pointer-events-none transition-colors duration-300",
                isLight
                  ? "bg-gradient-to-t from-[#FBF9F6]/80 via-transparent to-transparent"
                  : "bg-gradient-to-t from-[#040A1C]/90 via-[rgba(4,10,28,0.20)] to-transparent"
              )} />
              <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-10 md:p-14 lg:p-16 pb-20 sm:pb-12 md:pb-16 z-20 pointer-events-none">
                <div className={cn(
                  "max-w-xl pointer-events-auto backdrop-blur-md p-5 sm:p-6 rounded-2xl border transition-all duration-300",
                  isLight
                    ? "bg-white/75 border-[#0B1325]/15 shadow-xl text-[#0B1325]"
                    : "bg-[#020617]/50 border-[rgba(184,199,230,0.22)] shadow-[0_8px_30px_rgba(1,4,14,0.72)] text-[#FFFFFF]"
                )}>
                  <span className={cn(
                    "inline-block text-[10px] sm:text-xs font-mono tracking-[0.25em] uppercase mb-0.5 sm:mb-1 transition-colors",
                    isLight ? "text-[#6B6661] font-semibold" : "text-[#B8C7E6]"
                  )}>
                    {LAUNCHES[1].tag}
                  </span>
                  <h2 className={cn(
                    "font-display text-xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-tight mb-0.5 sm:mb-1 transition-colors",
                    isLight ? "text-[#0B1325]" : "text-[#FFFFFF]"
                  )}>
                    {LAUNCHES[1].title}
                  </h2>
                  <div className={cn(
                    "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-xs font-sans tracking-[0.18em] uppercase mb-0.5 sm:mb-2 transition-colors",
                    isLight ? "text-[#6B6661]" : "text-[#A8B8DA]"
                  )}>
                    {[LAUNCHES[1].location, LAUNCHES[1].type, LAUNCHES[1].beds].filter(Boolean).map((tok, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && <span>·</span>}
                        <span>{tok}</span>
                      </React.Fragment>
                    ))}
                  </div>
                  {LAUNCHES[1].price && (
                    <div className="flex items-baseline gap-2 mb-2.5 sm:mb-4">
                      <span className={cn(
                        "text-[9px] sm:text-[10px] uppercase tracking-[0.2em] transition-colors",
                        isLight ? "text-[#6B6661]" : "text-[#A8B8DA]"
                      )}>
                        From
                      </span>
                      <span className={cn(
                        "font-display text-base sm:text-2xl md:text-3xl tracking-wide transition-colors",
                        isLight ? "text-[#0B1325] font-normal" : "text-[#FFFFFF]"
                      )}>
                        {LAUNCHES[1].price}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleExploreLaunch(e, `${LAUNCHES[1].href}?from=launches`)}
                    disabled={navigatingHref?.startsWith(LAUNCHES[1].href)}
                    className={cn(
                      "inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] transition-all duration-300 cursor-pointer disabled:opacity-90",
                      isLight
                        ? "bg-white text-[#0B1325] border border-[#0B1325]/20 hover:border-[#0B1325]/50 hover:bg-[#FDFCFB] shadow-md"
                        : "bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(184,199,230,0.45)] shadow-[0_4px_25px_rgba(1,4,14,0.72)]"
                    )}
                  >
                    {navigatingHref?.startsWith(LAUNCHES[1].href) ? (
                      <>
                        <OrbitalLoader size="xs" className="w-3.5 h-3.5" />
                        <span>Entering...</span>
                      </>
                    ) : (
                      <>
                        <span>Explore Launch</span>
                        <ArrowUpRight size={14} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-[#040A1C] text-center px-6">
              <div className="max-w-md space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#B8C7E6]">
                  Featured Launch · 02
                </span>
                <p className="font-display text-2xl text-[#F4F7FF] font-light">
                  New Residences Unveiling Soon
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 4: LAUNCH 3 (Glides up from bottom)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer4Ref}
          style={{ zIndex: 50 }}
          className="absolute inset-0 w-full h-full will-change-transform z-50 bg-black shadow-[0_-25px_60px_rgba(0,0,0,0.95)] overflow-hidden"
        >
          {LAUNCHES[2] ? (
            <>
              {launch3ActiveVideo ? (
                <video
                  key={launch3ActiveVideo}
                  ref={launch3VideoRef}
                  src={launch3ActiveVideo}
                  poster={launch3ActiveThumb || undefined}
                  autoPlay={false}
                  loop
                  muted
                  playsInline
                  preload={perfProfile.videoPreloadMode === 'active-only' ? (activeStep === 4 ? 'auto' : 'none') : Math.abs(activeStep - 4) <= 1 ? 'auto' : 'none'}
                  onLoadedData={() => { if (!isMobile || activeStep === 4) playSafely(launch3VideoRef.current) }}
                  onCanPlay={() => { if (activeStep === 4) playSafely(launch3VideoRef.current) }}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: 1,
                  }}
                />
              ) : (launch3ActiveThumb || LAUNCHES[2].fallbackSrc) ? (
                <img
                  src={launch3ActiveThumb || LAUNCHES[2].fallbackSrc}
                  alt={LAUNCHES[2].title}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              ) : null}
              <div className={cn(
                "absolute inset-0 pointer-events-none transition-colors duration-300",
                isLight
                  ? "bg-gradient-to-t from-[#FBF9F6]/80 via-transparent to-transparent"
                  : "bg-gradient-to-t from-[#040A1C]/90 via-[rgba(4,10,28,0.20)] to-transparent"
              )} />
              <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-10 md:p-14 lg:p-16 pb-20 sm:pb-12 md:pb-16 z-20 pointer-events-none">
                <div className={cn(
                  "max-w-xl pointer-events-auto backdrop-blur-md p-5 sm:p-6 rounded-2xl border transition-all duration-300",
                  isLight
                    ? "bg-white/75 border-[#0B1325]/15 shadow-xl text-[#0B1325]"
                    : "bg-[#020617]/50 border-[rgba(184,199,230,0.22)] shadow-[0_8px_30px_rgba(1,4,14,0.72)] text-[#FFFFFF]"
                )}>
                  <span className={cn(
                    "inline-block text-[10px] sm:text-xs font-mono tracking-[0.25em] uppercase mb-0.5 sm:mb-1 transition-colors",
                    isLight ? "text-[#6B6661] font-semibold" : "text-[#B8C7E6]"
                  )}>
                    {LAUNCHES[2].tag}
                  </span>
                  <h2 className={cn(
                    "font-display text-xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-tight mb-0.5 sm:mb-1 transition-colors",
                    isLight ? "text-[#0B1325]" : "text-[#FFFFFF]"
                  )}>
                    {LAUNCHES[2].title}
                  </h2>
                  <div className={cn(
                    "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-xs font-sans tracking-[0.18em] uppercase mb-0.5 sm:mb-2 transition-colors",
                    isLight ? "text-[#6B6661]" : "text-[#A8B8DA]"
                  )}>
                    {[LAUNCHES[2].location, LAUNCHES[2].type, LAUNCHES[2].beds].filter(Boolean).map((tok, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && <span>·</span>}
                        <span>{tok}</span>
                      </React.Fragment>
                    ))}
                  </div>
                  {LAUNCHES[2].price && (
                    <div className="flex items-baseline gap-2 mb-2.5 sm:mb-4">
                      <span className={cn(
                        "text-[9px] sm:text-[10px] uppercase tracking-[0.2em] transition-colors",
                        isLight ? "text-[#6B6661]" : "text-[#A8B8DA]"
                      )}>
                        From
                      </span>
                      <span className={cn(
                        "font-display text-base sm:text-2xl md:text-3xl tracking-wide transition-colors",
                        isLight ? "text-[#0B1325] font-normal" : "text-[#FFFFFF]"
                      )}>
                        {LAUNCHES[2].price}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleExploreLaunch(e, `${LAUNCHES[2].href}?from=launches`)}
                    disabled={navigatingHref?.startsWith(LAUNCHES[2].href)}
                    className={cn(
                      "inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] transition-all duration-300 cursor-pointer disabled:opacity-90",
                      isLight
                        ? "bg-white text-[#0B1325] border border-[#0B1325]/20 hover:border-[#0B1325]/50 hover:bg-[#FDFCFB] shadow-md"
                        : "bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(184,199,230,0.45)] shadow-[0_4px_25px_rgba(1,4,14,0.72)]"
                    )}
                  >
                    {navigatingHref?.startsWith(LAUNCHES[2].href) ? (
                      <>
                        <OrbitalLoader size="xs" className="w-3.5 h-3.5" />
                        <span>Entering...</span>
                      </>
                    ) : (
                      <>
                        <span>Explore Launch</span>
                        <ArrowUpRight size={14} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-[#040A1C] text-center px-6">
              <div className="max-w-md space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#B8C7E6]">
                  Featured Launch · 03
                </span>
                <p className="font-display text-2xl text-[#F4F7FF] font-light">
                  New Residences Unveiling Soon
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 5: "THE COLLECTION" RESTORED PINNED OVERLAY SECTION
            (Country Selection Carousel with 5 Exact Images & Direct Routes)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer5Ref}
          data-section="collection"
          style={{ zIndex: 60, backgroundColor: isLight ? '#FBF9F6' : '#040A1C' }}
          className={cn(
            "absolute inset-0 w-full h-[100dvh] max-h-[100dvh] will-change-transform z-[60] flex flex-col justify-between pt-[calc(env(safe-area-inset-top)+76px)] sm:pt-20 md:pt-24 px-4 sm:px-8 md:px-12 pb-[calc(env(safe-area-inset-bottom)+84px)] sm:pb-8 md:pb-10 lg:pb-12 border-t overflow-hidden transition-colors duration-300",
            themeTokens.collection.container(isLight)
          )}
        >
          {/* 1. Header & Controls: Eyebrow, Title, Description, Search Bar & Country Filters */}
          <div className="w-full max-w-7xl mx-auto flex flex-col gap-2 sm:gap-3 shrink-0">
            {/* Eyebrow */}
            <div className="flex items-center gap-2">
              <span className={cn("w-5 h-px transition-colors duration-300", themeTokens.collection.eyebrowLine(isLight))} />
              <span className={cn("font-mono text-[9px] sm:text-[11px] tracking-[0.24em] uppercase font-medium transition-colors duration-300", themeTokens.collection.eyebrow(isLight))}>
                {homepageContent?.collectionEyebrow || 'SIGNATURE RESIDENCES'}
              </span>
            </div>

            {/* Title & Description Row */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 sm:gap-6">
              <h2 className={cn("font-serif text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-none transition-colors duration-300", themeTokens.collection.title(isLight))}>
                {renderSplitHeading(
                  homepageContent?.collectionHeading || 'The collection',
                  themeTokens.collection.titleAccent(isLight)
                )}
              </h2>
              <p className={cn("font-sans text-[11px] sm:text-xs md:text-sm max-w-md font-light leading-relaxed text-left sm:text-right line-clamp-1 sm:line-clamp-none transition-colors duration-300", themeTokens.collection.description(isLight))}>
                {homepageContent?.collectionDescription ||
                  'Five addresses, each designed around its site. Drag, swipe or click to explore the portfolio.'}
              </p>
            </div>

            {/* Search Input & Country Filter Chips Row */}
            <div className={cn("flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1.5 border-t transition-colors duration-300", isLight ? "border-[#0B1325]/10" : "border-[rgba(184,199,230,0.12)]")}>
              {/* Search bar */}
              <div className="relative w-full sm:w-64 md:w-72">
                <Search
                  size={13}
                  className={cn("absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors duration-300", themeTokens.collection.searchIcon(isLight))}
                />
                <input
                  type="text"
                  value={colSearchQuery}
                  onChange={(e) => handleColSearchChange(e.target.value)}
                  placeholder="Search country or residence..."
                  className={cn(
                    "w-full text-[11px] sm:text-xs pl-9 pr-7 py-1.5 sm:py-2 rounded-full border transition-all font-sans focus:outline-none",
                    themeTokens.collection.searchInput(isLight)
                  )}
                />
                {colSearchQuery && (
                  <button
                    onClick={() => {
                      setColSearchQuery('')
                      setSelectedCountry('All')
                    }}
                    className={cn(
                      "absolute right-2.5 top-1/2 -translate-y-1/2 transition-colors",
                      isLight ? "text-[#6B6661] hover:text-[#0B1325]" : "text-[#A8B8DA] hover:text-[#FFFFFF]"
                    )}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {/* Country Filters: Clean wrap on mobile so all 6 chips fit without horizontal scroll */}
              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 py-0.5 max-w-full">
                {COUNTRY_FILTERS.map((chip) => {
                  const isSelected = selectedCountry === chip.value
                  return (
                    <button
                      key={chip.value}
                      onClick={() => handleSelectCountry(chip.value)}
                      className={cn(
                        'px-2 py-0.5 sm:px-2.5 sm:py-1 text-[8.5px] sm:text-[10px] font-mono uppercase tracking-[0.12em] rounded-full transition-all duration-200 border cursor-pointer shrink-0',
                        themeTokens.collection.filterChip(isLight, isSelected)
                      )}
                    >
                      {chip.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 2. Centered Interactive Country Carousel with Infinite Looping */}
          <div
            ref={colStageRef}
            onPointerDown={handleColPointerDown}
            onPointerMove={handleColPointerMove}
            onPointerUp={handleColPointerEnd}
            onPointerCancel={handleColPointerEnd}
            onPointerLeave={() => {
              if (colGestureLockRef.current !== 'horizontal') {
                isDraggingColRef.current = false
                colGestureLockRef.current = 'idle'
              }
            }}
            style={{ touchAction: 'pan-y' }}
            className="relative w-full max-w-5xl lg:max-w-6xl mx-auto flex-1 min-h-0 flex items-center justify-center my-2 sm:my-3 px-4 sm:px-10 overflow-hidden select-none pointer-events-auto cursor-grab active:cursor-grabbing touch-pan-y"
          >
            {/* Left / Right Floating Chevrons for effortless 1-click circular rotation */}
            {totalItems > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous destination"
                  onClick={(e) => {
                    e.stopPropagation()
                    handlePrevCol()
                  }}
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 left-2 sm:left-4 z-40 w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-300 backdrop-blur-md border shadow-2xl cursor-pointer hover:scale-105 active:scale-95",
                    isLight
                      ? "bg-white/85 border-[#0B1325]/15 text-[#0B1325] hover:bg-white shadow-[0_4px_20px_rgba(0,0,0,0.08)]"
                      : "bg-[#0C1B45]/85 border-[rgba(184,199,230,0.22)] text-[#FFFFFF] hover:bg-[#0C1B45] hover:border-[rgba(184,199,230,0.38)] shadow-[0_4px_20px_rgba(1,4,14,0.6)]"
                  )}
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  type="button"
                  aria-label="Next destination"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleNextCol()
                  }}
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 right-2 sm:right-4 z-40 w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-300 backdrop-blur-md border shadow-2xl cursor-pointer hover:scale-105 active:scale-95",
                    isLight
                      ? "bg-white/85 border-[#0B1325]/15 text-[#0B1325] hover:bg-white shadow-[0_4px_20px_rgba(0,0,0,0.08)]"
                      : "bg-[#0C1B45]/85 border-[rgba(184,199,230,0.22)] text-[#FFFFFF] hover:bg-[#0C1B45] hover:border-[rgba(184,199,230,0.38)] shadow-[0_4px_20px_rgba(1,4,14,0.6)]"
                  )}
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}

            <div className="relative w-full h-[clamp(165px,28dvh,230px)] sm:h-[clamp(210px,40dvh,350px)] flex items-center justify-center">
              {COLLECTION_COUNTRIES.length === 0 ? (
                <div className="text-center px-6">
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A8B8DA]">
                    No collections published yet
                  </p>
                </div>
              ) : (
                COLLECTION_COUNTRIES.map((item, idx) => {
                  const computeWrappedDiff = (index: number, active: number) => {
                    let d = ((index - active) % totalItems + totalItems) % totalItems
                    if (d > totalItems / 2) d -= totalItems
                    return d
                  }
                  const diff = computeWrappedDiff(idx, normalizedActiveColIndex)
                  const prevDiff = computeWrappedDiff(idx, prevActiveColIndexRef.current)
                  const isWrappingAround = Math.abs(diff - prevDiff) > Math.max(2, totalItems / 2)

                  const isActive = diff === 0
                  const cardWidthPx = viewportSize.w < 640
                    ? Math.min(Math.max(viewportSize.w * 0.68, 240), 320)
                    : Math.round(Math.min(Math.max(viewportSize.h * 0.40, 210), 350) * 1.54)
                  const spacing = Math.round(cardWidthPx * 0.76)
                  const tx = diff * spacing
                  const scale = isActive ? 1.0 : Math.abs(diff) === 1 ? 0.82 : 0.68
                  const opacity = isActive ? 1.0 : Math.abs(diff) === 1 ? 0.50 : 0.20
                  const zIndex = isActive ? 30 : 25 - Math.abs(diff)

                  return (
                    <motion.div
                      suppressHydrationWarning
                      key={item.id}
                      onClick={(e) => {
                        if (hasDraggedColRef.current) return
                        if (isActive) {
                          const rect = e.currentTarget.getBoundingClientRect()
                          const clickX = e.clientX - rect.left
                          if (clickX < rect.width * 0.35) {
                            handlePrevCol()
                          } else if (clickX > rect.width * 0.65) {
                            handleNextCol()
                          }
                        } else if (diff > 0) {
                          handleNextCol()
                        } else {
                          handlePrevCol()
                        }
                      }}
                      initial={false}
                      animate={{
                        x: tx,
                        scale: scale,
                        opacity: opacity,
                      }}
                      transition={
                        isWrappingAround
                          ? { duration: 0 }
                          : {
                              duration: 0.45,
                              ease: [0.22, 1, 0.36, 1],
                            }
                      }
                      style={{
                        zIndex,
                      }}
                      className={cn(
                        'absolute w-[clamp(240px,68vw,320px)] h-[clamp(165px,28dvh,230px)] sm:w-auto sm:h-[clamp(210px,40dvh,350px)] sm:aspect-[1.54/1] rounded-2xl overflow-hidden shadow-2xl transition-shadow cursor-pointer will-change-transform group',
                        themeTokens.collection.carouselCard(isLight, isActive)
                      )}
                    >
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={`${item.displayName || item.countryName} Collection`}
                          fill
                          className="object-fill rounded-2xl transition-transform duration-700 group-hover:scale-105"
                          sizes="(max-width: 768px) 320px, 540px"
                          priority={isActive}
                        />
                      ) : (
                        <div className="w-full h-full rounded-2xl bg-[#071230] flex items-center justify-center">
                          <span className="font-display text-xl text-[#F4F7FF]">
                            {item.displayName || item.countryName}
                          </span>
                        </div>
                      )}

                    {/* Subtle Gradient Overlay for Clean Artwork Display */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-[rgba(4,10,28,0.55)] via-transparent to-transparent pointer-events-none" />

                    {/* Card Overlay: Place/country text removed as requested since artwork already contains it */}
                    <div className="absolute inset-0 flex flex-col justify-end p-3.5 sm:p-5 pointer-events-none">
                      <div className="flex items-center justify-end pointer-events-auto">
                        {/* Explore Action Button with immediate loading state */}
                        <button
                          type="button"
                          onClick={(e) => handleExploreCountry(e, item.href)}
                          disabled={navigatingHref === item.href}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-mono uppercase tracking-[0.16em] transition-all duration-300 shrink-0 cursor-pointer disabled:opacity-80",
                            themeTokens.collection.cardExploreButton(isLight)
                          )}
                        >
                          {navigatingHref === item.href ? (
                            <>
                              <OrbitalLoader size="xs" className="w-3 h-3" />
                              <span>Loading...</span>
                            </>
                          ) : (
                            <>
                              <span>Explore</span>
                              <ArrowUpRight size={13} />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )
              }))}
            </div>
          </div>

          {/* 3. Bottom Controls Bar: Active Destination Title & Specs + Direct Explore Action */}
          <div className="w-full max-w-5xl lg:max-w-6xl mx-auto shrink-0 pointer-events-auto -mt-2 sm:-mt-4 pt-1 pr-12 sm:pr-14">
            {activeColItem && (
            <div className="flex items-end justify-between gap-4">
              {/* Left: Active Country Details & Specs */}
              <div className="flex flex-col min-w-0 pr-2">
                <span className={cn(
                  "font-mono text-[9px] sm:text-[10px] tracking-[0.2em] uppercase font-medium transition-colors duration-300",
                  themeTokens.collection.bottomLabel(isLight)
                )}>
                  DESTINATION · {activeColItem.countryKey}
                </span>
                <h3 className={cn(
                  "font-serif text-xl sm:text-3xl md:text-4xl font-bold tracking-wide truncate mt-0.5 transition-colors duration-300",
                  themeTokens.collection.bottomTitle(isLight)
                )}>
                  {activeColItem.title}
                </h3>
                <p className={cn(
                  "font-mono text-[9px] sm:text-[11px] tracking-[0.18em] uppercase mt-0.5 truncate transition-colors duration-300",
                  themeTokens.collection.bottomSpecs(isLight)
                )}>
                  {activeColItem.specs}
                </p>
              </div>

              {/* Right: Direct Explore Destination Link with immediate loading state */}
              <button
                type="button"
                onClick={(e) => handleExploreCountry(e, activeColItem.href)}
                disabled={navigatingHref === activeColItem.href}
                className={cn(
                  "inline-flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full text-[10px] sm:text-xs font-mono uppercase tracking-[0.18em] font-medium transition-all duration-300 shrink-0 cursor-pointer disabled:opacity-80",
                  themeTokens.collection.bottomExploreButton(isLight)
                )}
              >
                {navigatingHref === activeColItem.href ? (
                  <>
                    <OrbitalLoader size="xs" className="w-3.5 h-3.5" />
                    <span>Opening {activeColItem.countryKey}...</span>
                  </>
                ) : (
                  <>
                    <span>Explore {activeColItem.countryKey}</span>
                    <ArrowUpRight size={14} />
                  </>
                )}
              </button>
            </div>
            )}

            {/* Reference Bottom Horizontal Divider Rule */}
            <div className={cn("w-full h-px mt-2 sm:mt-3 transition-colors duration-300", themeTokens.collection.divider(isLight))} />
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 6: "ONE TEAM, END TO END" DEDICATED FULL-SCREEN TEXT PAGE
            (Overlays The Collection completely from bottom, 0% video/images)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer6Ref}
          style={{ zIndex: 70, backgroundColor: isLight ? '#FBF9F6' : '#040A1C' }}
          className={cn(
            "absolute inset-0 w-full h-[100dvh] max-h-[100dvh] will-change-transform z-[70] flex flex-col items-center justify-center text-center px-6 sm:px-12 border-t overflow-hidden transition-colors duration-300",
            themeTokens.oneTeam.container(isLight)
          )}
        >
          {/* Subtle Ambient Radial Glow */}
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-500"
            style={{
              background: isLight
                ? 'radial-gradient(ellipse at 50% 50%, rgba(11, 19, 37, 0.04) 0%, transparent 68%)'
                : 'radial-gradient(ellipse at 50% 50%, rgba(184,199,230,0.30) 0%, transparent 68%)',
              opacity: isLight ? 1 : 0.25,
            }}
          />

          <div className="relative z-10 max-w-3xl mx-auto flex flex-col items-center px-4 sm:px-6">
            {/* Eyebrow / Top Sub-headline with fine teal-blue horizontal divider lines */}
            <div className="flex items-center justify-center gap-3 sm:gap-4 mb-3.5 sm:mb-6">
              <span className={cn("w-8 sm:w-14 h-px transition-all duration-300", themeTokens.oneTeam.eyebrowLine(isLight))} />
              <span className={cn("font-sans text-[11px] sm:text-xs md:text-sm tracking-[0.28em] sm:tracking-[0.32em] uppercase font-semibold transition-colors duration-300", themeTokens.oneTeam.eyebrow(isLight))}>
                {oneTeamContent?.sectionEyebrow || 'WHAT WE DO'}
              </span>
              <span className={cn("w-8 sm:w-14 h-px transition-all duration-300", themeTokens.oneTeam.eyebrowLine(isLight))} />
            </div>

            {/* Main Title: Bold contemporary sans-serif with increased line-height */}
            <h2
              className={cn("heading-display font-bold tracking-tight leading-[1.18] sm:leading-[1.12] mb-4 sm:mb-6 text-balance transition-colors duration-300", themeTokens.oneTeam.title(isLight))}
              style={{ fontSize: 'clamp(2.6rem, 5.5vw, 5.2rem)' }}
            >
              {renderSplitHeading(
                oneTeamContent?.sectionHeading || 'One team, end to end',
                themeTokens.oneTeam.titleAccent(isLight)
              )}
            </h2>

            {/* Description: Clean open sans-serif, soft off-white, generous line-height and natural padding */}
            <p className={cn("font-sans text-xs sm:text-sm md:text-base font-normal max-w-2xl mx-auto leading-[1.68] sm:leading-[1.74] px-2 sm:px-4 text-pretty transition-colors duration-300", themeTokens.oneTeam.description(isLight))}>
              {oneTeamContent?.sectionDescription ||
                'Development, design and advice from a single studio, so nothing is lost between the drawing board and the front door.'}
            </p>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 7: "ONE TEAM, END TO END" PINNED MEDIA STAGE
            (Video rises from bottom first, then 4 images reveal around it)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer7Ref}
          data-section="services"
          style={{ zIndex: 80, backgroundColor: isLight ? '#FBF9F6' : '#040A1C' }}
          className={cn(
            "absolute inset-0 w-full h-[100dvh] max-h-[100dvh] will-change-transform z-[80] flex flex-col justify-center items-center px-3 sm:px-6 md:px-8 lg:px-12 pb-[calc(env(safe-area-inset-bottom)+70px)] sm:pb-8 pt-4 sm:pt-6 overflow-hidden border-t transition-colors duration-300",
            themeTokens.oneTeam.container(isLight)
          )}
        >
          {/* 5-Panel Content Grid: Enlarged sizing taking generous viewport space */}
          <div className="w-full max-w-6xl mx-auto flex-1 flex flex-col justify-center my-auto gap-2.5 sm:gap-3.5 md:gap-4 overflow-hidden">
            {/* ─── ROW 1: TOP 2 IMAGE TILES (Slide down from top) ─── */}
            <div
              ref={oneTeamTopTilesRef}
              className="grid grid-cols-2 gap-2 sm:gap-3.5 md:gap-4 will-change-[transform,opacity]"
            >
              {/* Top-Left: Luxury Villas */}
              <div
                role="link"
                tabIndex={0}
                onClick={(e) => handleServiceCardClick(e, luxuryVillasCard.href, luxuryVillasCard.title)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    handleServiceCardClick(e as unknown as React.MouseEvent, luxuryVillasCard.href, luxuryVillasCard.title)
                  }
                }}
                className={cn(
                  "relative h-28 sm:h-36 md:h-44 lg:h-52 rounded-xl sm:rounded-2xl overflow-hidden border transition-all duration-300 group shadow-xl cursor-pointer select-none",
                  navigatingHref === luxuryVillasCard.href
                    ? "border-[rgba(184,199,230,0.45)] ring-2 ring-[rgba(255,255,255,0.35)]"
                    : themeTokens.oneTeam.cardBorder(isLight)
                )}
              >
                {luxuryVillasCard.image ? (
                  <Image
                    src={luxuryVillasCard.image}
                    alt={luxuryVillasCard.title}
                    fill
                    className={cn(
                      "object-cover object-center transition-transform duration-700 group-hover:scale-105",
                      navigatingHref === luxuryVillasCard.href && "scale-105 filter brightness-75"
                    )}
                    sizes="(max-width: 768px) 50vw, 30vw"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[#071230]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,10,28,0.85)] via-[rgba(4,10,28,0.25)] to-transparent pointer-events-none" />
                <div className="absolute bottom-2 sm:bottom-3 left-2.5 sm:left-4 right-2.5 sm:right-4 z-10 flex items-end justify-between gap-2">
                  <div className="flex flex-col min-w-0 pr-1">
                    <span className="w-3.5 h-px bg-[#FFFFFF]/60 block mb-1" />
                    <span className="font-serif text-xs sm:text-base md:text-lg font-bold text-[#FFFFFF] group-hover:text-[#E3EAF8] transition-colors truncate">
                      {luxuryVillasCard.title}
                    </span>
                  </div>
                  <div className="shrink-0 pointer-events-none">
                    {navigatingHref === luxuryVillasCard.href ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1838] text-[#FFFFFF] text-[9px] sm:text-[10px] font-mono uppercase tracking-wider font-semibold shadow-lg">
                        <OrbitalLoader size="xs" className="w-3 h-3 text-[#040A1C]" />
                        <span>Loading...</span>
                      </span>
                    ) : (
                      <span className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded-full font-mono text-[8px] sm:text-[9px] uppercase tracking-wider transition-all duration-300",
                        themeTokens.oneTeam.exploreButton(isLight)
                      )}>
                        <span className="hidden sm:inline">Explore</span>
                        <ArrowUpRight size={11} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Top-Right: Commercial Properties */}
              <div
                role="link"
                tabIndex={0}
                onClick={(e) => handleServiceCardClick(e, commercialCard.href, commercialCard.title)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    handleServiceCardClick(e as unknown as React.MouseEvent, commercialCard.href, commercialCard.title)
                  }
                }}
                className={cn(
                  "relative h-28 sm:h-36 md:h-44 lg:h-52 rounded-xl sm:rounded-2xl overflow-hidden border transition-all duration-300 group shadow-xl cursor-pointer select-none",
                  navigatingHref === commercialCard.href
                    ? "border-[rgba(184,199,230,0.45)] ring-2 ring-[rgba(255,255,255,0.35)]"
                    : themeTokens.oneTeam.cardBorder(isLight)
                )}
              >
                {commercialCard.image ? (
                  <Image
                    src={commercialCard.image}
                    alt={commercialCard.title}
                    fill
                    className={cn(
                      "object-cover object-center transition-transform duration-700 group-hover:scale-105",
                      navigatingHref === commercialCard.href && "scale-105 filter brightness-75"
                    )}
                    sizes="(max-width: 768px) 50vw, 30vw"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[#071230]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,10,28,0.85)] via-[rgba(4,10,28,0.25)] to-transparent pointer-events-none" />
                <div className="absolute bottom-2 sm:bottom-3 left-2.5 sm:left-4 right-2.5 sm:right-4 z-10 flex items-end justify-between gap-2">
                  <div className="flex flex-col min-w-0 pr-1">
                    <span className="w-3.5 h-px bg-[#FFFFFF]/60 block mb-1" />
                    <span className="font-serif text-xs sm:text-base md:text-lg font-bold text-[#FFFFFF] group-hover:text-[#E3EAF8] transition-colors truncate">
                      {commercialCard.title}
                    </span>
                  </div>
                  <div className="shrink-0 pointer-events-none">
                    {navigatingHref === commercialCard.href ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1838] text-[#FFFFFF] text-[9px] sm:text-[10px] font-mono uppercase tracking-wider font-semibold shadow-lg">
                        <OrbitalLoader size="xs" className="w-3 h-3 text-[#040A1C]" />
                        <span>Loading...</span>
                      </span>
                    ) : (
                      <span className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded-full font-mono text-[8px] sm:text-[9px] uppercase tracking-wider transition-all duration-300",
                        themeTokens.oneTeam.exploreButton(isLight)
                      )}>
                        <span className="hidden sm:inline">Explore</span>
                        <ArrowUpRight size={11} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* ─── ROW 2: CENTRAL PINNED VIDEO (Rises from bottom first) ─── */}
            <div
              ref={oneTeamVideoWrapRef}
              className={cn(
                "relative w-full h-44 sm:h-64 md:h-76 lg:h-88 rounded-xl sm:rounded-2xl overflow-hidden bg-black will-change-transform pointer-events-none select-none transition-all duration-300",
                themeTokens.oneTeam.videoContainer(isLight)
              )}
            >
              {resolvedOneTeamVideoUrl ? (
                <video
                  ref={oneTeamVideoRef}
                  src={encodeURI(resolvedOneTeamVideoUrl)}
                  autoPlay={false}
                  muted
                  loop
                  playsInline
                  preload={perfProfile.videoPreloadMode === 'active-only' ? (activeStep === 7 ? 'auto' : 'none') : Math.abs(activeStep - 7) <= 1 ? 'auto' : 'none'}
                  onLoadedData={() => {
                    setOneTeamVideoLoaded(true)
                    if (!isMobile || activeStep === 7) playSafely(oneTeamVideoRef.current)
                  }}
                  onCanPlay={() => {
                    setOneTeamVideoLoaded(true)
                    if (!isMobile || activeStep === 7) playSafely(oneTeamVideoRef.current)
                  }}
                  className="w-full h-full object-cover object-center pointer-events-none select-none"
                  style={{ opacity: 1 }}
                />
              ) : (
                <div className="w-full h-full bg-[#071230]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#040A1C]/80 via-transparent to-transparent pointer-events-none" />

              <div className="absolute bottom-2 sm:bottom-3.5 left-2.5 sm:left-4 z-10">
                <span className="font-mono text-[8px] sm:text-[10px] tracking-widest uppercase text-[#B8C7E6] block mb-0.5">
                  {oneTeamContent?.bannerLabel || 'APEX PACIFIC HOLDINGS'}
                </span>
                <p className="font-serif text-xs sm:text-base md:text-lg text-[#FFFFFF] font-bold">
                  {oneTeamContent?.bannerHeading || 'One team, end to end'}
                </p>
              </div>
            </div>

            {/* ─── ROW 3: BOTTOM 2 IMAGE TILES (Slide up from bottom) ─── */}
            <div
              ref={oneTeamBottomTilesRef}
              className="grid grid-cols-2 gap-2 sm:gap-3.5 md:gap-4 will-change-[transform,opacity]"
            >
              {/* Bottom-Left: Sky Residences */}
              <div
                role="link"
                tabIndex={0}
                onClick={(e) => handleServiceCardClick(e, skyResidencesCard.href, skyResidencesCard.title)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    handleServiceCardClick(e as unknown as React.MouseEvent, skyResidencesCard.href, skyResidencesCard.title)
                  }
                }}
                className={cn(
                  "relative h-28 sm:h-36 md:h-44 lg:h-52 rounded-xl sm:rounded-2xl overflow-hidden border transition-all duration-300 group shadow-xl cursor-pointer select-none",
                  navigatingHref === skyResidencesCard.href
                    ? "border-[rgba(184,199,230,0.45)] ring-2 ring-[rgba(255,255,255,0.35)]"
                    : themeTokens.oneTeam.cardBorder(isLight)
                )}
              >
                {skyResidencesCard.image ? (
                  <Image
                    src={skyResidencesCard.image}
                    alt={skyResidencesCard.title}
                    fill
                    className={cn(
                      "object-cover object-center transition-transform duration-700 group-hover:scale-105",
                      navigatingHref === skyResidencesCard.href && "scale-105 filter brightness-75"
                    )}
                    sizes="(max-width: 768px) 50vw, 30vw"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[#071230]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,10,28,0.85)] via-[rgba(4,10,28,0.25)] to-transparent pointer-events-none" />
                <div className="absolute bottom-2 sm:bottom-3 left-2.5 sm:left-4 right-2.5 sm:right-4 z-10 flex items-end justify-between gap-2">
                  <div className="flex flex-col min-w-0 pr-1">
                    <span className="w-3.5 h-px bg-[#FFFFFF]/60 block mb-1" />
                    <span className="font-serif text-xs sm:text-base md:text-lg font-bold text-[#FFFFFF] group-hover:text-[#E3EAF8] transition-colors truncate">
                      {skyResidencesCard.title}
                    </span>
                  </div>
                  <div className="shrink-0 pointer-events-none">
                    {navigatingHref === skyResidencesCard.href ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1838] text-[#FFFFFF] text-[9px] sm:text-[10px] font-mono uppercase tracking-wider font-semibold shadow-lg">
                        <OrbitalLoader size="xs" className="w-3 h-3 text-[#040A1C]" />
                        <span>Loading...</span>
                      </span>
                    ) : (
                      <span className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded-full font-mono text-[8px] sm:text-[9px] uppercase tracking-wider transition-all duration-300",
                        themeTokens.oneTeam.exploreButton(isLight)
                      )}>
                        <span className="hidden sm:inline">Explore</span>
                        <ArrowUpRight size={11} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom-Right: Waterfront Residences */}
              <div
                role="link"
                tabIndex={0}
                onClick={(e) => handleServiceCardClick(e, waterfrontCard.href, waterfrontCard.title)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    handleServiceCardClick(e as unknown as React.MouseEvent, waterfrontCard.href, waterfrontCard.title)
                  }
                }}
                className={cn(
                  "relative h-28 sm:h-36 md:h-44 lg:h-52 rounded-xl sm:rounded-2xl overflow-hidden border transition-all duration-300 group shadow-xl cursor-pointer select-none",
                  navigatingHref === waterfrontCard.href
                    ? "border-[rgba(184,199,230,0.45)] ring-2 ring-[rgba(255,255,255,0.35)]"
                    : themeTokens.oneTeam.cardBorder(isLight)
                )}
              >
                {waterfrontCard.image ? (
                  <Image
                    src={waterfrontCard.image}
                    alt={waterfrontCard.title}
                    fill
                    className={cn(
                      "object-cover object-center transition-transform duration-700 group-hover:scale-105",
                      navigatingHref === waterfrontCard.href && "scale-105 filter brightness-75"
                    )}
                    sizes="(max-width: 768px) 50vw, 30vw"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[#071230]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,10,28,0.85)] via-[rgba(4,10,28,0.25)] to-transparent pointer-events-none" />
                <div className="absolute bottom-2 sm:bottom-3 left-2.5 sm:left-4 right-2.5 sm:right-4 z-10 flex items-end justify-between gap-2">
                  <div className="flex flex-col min-w-0 pr-1">
                    <span className="w-3.5 h-px bg-[#FFFFFF]/60 block mb-1" />
                    <span className="font-serif text-xs sm:text-base md:text-lg font-bold text-[#FFFFFF] group-hover:text-[#E3EAF8] transition-colors truncate">
                      {waterfrontCard.title}
                    </span>
                  </div>
                  <div className="shrink-0 pointer-events-none">
                    {navigatingHref === waterfrontCard.href ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1838] text-[#FFFFFF] text-[9px] sm:text-[10px] font-mono uppercase tracking-wider font-semibold shadow-lg">
                        <OrbitalLoader size="xs" className="w-3 h-3 text-[#040A1C]" />
                        <span>Loading...</span>
                      </span>
                    ) : (
                      <span className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded-full font-mono text-[8px] sm:text-[9px] uppercase tracking-wider transition-all duration-300",
                        themeTokens.oneTeam.exploreButton(isLight)
                      )}>
                        <span className="hidden sm:inline">Explore</span>
                        <ArrowUpRight size={11} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 8: "SPACES IN THE ROUND" 3D ROTATING PROPERTY CAROUSEL
            (Rises from bottom over pinned Layer 7, interactive continuous 3D ring)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer8Ref}
          style={{ zIndex: 90, backgroundColor: isLight ? '#FBF9F6' : '#040A1C' }}
          className={cn(
            "absolute inset-0 w-full h-[100dvh] max-h-[100dvh] will-change-transform z-[90] flex flex-col justify-center px-4 sm:px-8 lg:px-12 pt-20 sm:pt-24 pb-[calc(env(safe-area-inset-bottom)+78px)] sm:pb-8 border-t overflow-hidden select-none transition-colors duration-300",
            themeTokens.spacesInTheRound.container(isLight)
          )}
        >
          {/* Subtle Ambient Radial Lighting (desktop only to keep low-end mobile GPUs smooth) */}
          <div
            className={cn(
              "hidden md:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[460px] blur-3xl pointer-events-none transition-all duration-500",
              isLight
                ? "bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#0B1325]/5 via-transparent to-transparent"
                : "bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#D3DDF2]/5 via-[#0C1B45]/30 to-transparent"
            )}
          />

          {/* 1. Top Header: Positioned above the rotating 3D carousel with guaranteed clearance */}
          <div className="relative z-20 w-full max-w-7xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-4 shrink-0 pointer-events-auto mb-[clamp(18px,3dvh,42px)]">
            <div>
              <h2 className={cn("heading-display font-bold text-2xl sm:text-3xl md:text-4xl lg:text-5xl tracking-tight leading-none transition-colors duration-300", themeTokens.spacesInTheRound.title(isLight))}>
                {renderSplitHeading(
                  homepageContent?.spacesHeading || 'Spaces in the round',
                  themeTokens.spacesInTheRound.titleAccent(isLight)
                )}
              </h2>
            </div>
            <p className={cn("max-w-md font-sans text-xs sm:text-sm font-light leading-relaxed transition-colors duration-300", themeTokens.spacesInTheRound.description(isLight))}>
              {homepageContent?.spacesDescription ||
                'Exteriors and interiors from across the portfolio. Drag the ring to turn it.'}
            </p>
          </div>

          {/* 2. 3D Rotating Circular Carousel Stage using Framer Motion 3D Physics */}
          <div className="relative z-10 w-full max-w-5xl lg:max-w-6xl mx-auto flex flex-col items-center justify-center pointer-events-auto mt-1 sm:mt-2 overflow-visible px-4 sm:px-8">
            {roundCarouselCards.length === 0 ? (
              <div className="text-center px-6 py-12">
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A8B8DA]">
                  No residences currently assigned to Spaces in the Round
                </p>
              </div>
            ) : (
              <ThreeDPhotoCarousel
                cards={roundCarouselCards}
                showControls={true}
                enableLightbox={false}
                autoRotateSpeed={isMobile ? 6 : 8}
                heightClassName="h-[clamp(235px,38dvh,330px)] sm:h-[clamp(260px,48dvh,520px)]"
                isLight={isLight}
                onItemClick={(item) => {
                  if (item.href) {
                    const targetHref = item.href.includes('?') ? item.href : `${item.href}?from=spaces`
                    setRoundVisitingHref(targetHref)
                    router.push(targetHref)
                  }
                }}
                renderItem={renderRoundCard}
              />
            )}
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LAYER 9: "PRIVATE ADVISORY" FULL-SCREEN PINNED OVERLAY SECTION
            (Overlays "Spaces in the Round" smoothly from bottom, 100dvh,
             public/videos/gemini_generated_video_0e105bc8.mp4 background video + dark overlay)
           ══════════════════════════════════════════════════════════════════ */}
        <div
          ref={layer9Ref}
          data-section="speak-with-us"
          style={{ zIndex: 100, backgroundColor: isLight ? '#FBF9F6' : '#040A1C' }}
          className={cn(
            "absolute inset-0 w-full h-[100dvh] max-h-[100dvh] will-change-transform z-[100] flex flex-col items-center justify-center text-center px-6 sm:px-12 pb-[calc(env(safe-area-inset-bottom)+70px)] sm:pb-0 border-t overflow-hidden select-none pointer-events-auto transition-colors duration-300",
            themeTokens.privateAdvisory.container(isLight)
          )}
          aria-label="Private Advisory"
        >
          {/* Background Video */}
          <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0">
            {homepageContent?.advisoryVideoUrl ? (
              <video
                ref={advisoryVideoRef}
                src={encodeURI(homepageContent.advisoryVideoUrl)}
                autoPlay={false}
                loop
                muted
                playsInline
                preload={perfProfile.videoPreloadMode === 'active-only' ? (activeStep === 9 ? 'auto' : 'none') : Math.abs(activeStep - 9) <= 1 ? 'auto' : 'none'}
                onLoadedData={() => {
                  setAdvisoryVideoLoaded(true)
                  if (!isMobile || activeStep === 9) playSafely(advisoryVideoRef.current)
                }}
                onCanPlay={() => {
                  setAdvisoryVideoLoaded(true)
                  if (!isMobile || activeStep === 9) playSafely(advisoryVideoRef.current)
                }}
                className="absolute inset-0 w-full h-full object-cover object-center"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  opacity: 1,
                }}
              />
            ) : (
              <div className="absolute inset-0 bg-[#040A1C]" />
            )}
            {/* Subtle, crystal-clear dark overlay at ~12% opacity (preserving natural brightness and clarity) */}
            <div className={cn(
              "absolute inset-0 pointer-events-none transition-colors duration-500",
              themeTokens.privateAdvisory.videoOverlay(isLight)
            )} />
          </div>

          {/* Content Container: Centered Vertically & Horizontally */}
          <div className="relative z-10 max-w-4xl mx-auto px-6 sm:px-12 text-center flex flex-col items-center">
            {/* Eyebrow */}
            <div className="flex items-center justify-center gap-3 mb-4 sm:mb-6">
              <span className={cn("w-8 h-px transition-colors duration-300", themeTokens.privateAdvisory.eyebrowLine(isLight))} />
              <span className={cn("font-mono text-xs sm:text-sm tracking-[0.32em] uppercase font-medium transition-colors duration-300", themeTokens.privateAdvisory.eyebrow(isLight))}>
                {homepageContent?.advisoryEyebrow || 'PRIVATE ADVISORY'}
              </span>
              <span className={cn("w-8 h-px transition-colors duration-300", themeTokens.privateAdvisory.eyebrowLine(isLight))} />
            </div>

            {/* Main Title */}
            <h2
              className={cn("heading-display font-bold tracking-tight leading-[1.08] mb-4 sm:mb-6 text-balance transition-colors duration-300", themeTokens.privateAdvisory.title(isLight))}
              style={{ fontSize: 'clamp(2.3rem, 5.2vw, 4.4rem)' }}
            >
              {renderSplitHeading(
                homepageContent?.advisoryHeading || 'Begin your conversation',
                themeTokens.privateAdvisory.titleAccent(isLight)
              )}
            </h2>

            {/* Description */}
            <p className={cn("font-sans text-xs sm:text-base md:text-lg font-light max-w-xl mx-auto leading-relaxed text-pretty mb-8 sm:mb-10 transition-colors duration-300", themeTokens.privateAdvisory.description(isLight))}>
              {homepageContent?.advisoryDescription ||
                'Our senior partners advise private clients and family offices on prime residential acquisitions across the Gulf, Southeast Asia, and Australasia.'}
            </p>

            {/* Click-to-open “SPEAK WITH US” Button */}
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('open-contact'))
                }
              }}
              className={cn(
                "inline-flex items-center gap-3 px-8 py-4 sm:px-10 sm:py-4.5 rounded-full font-sans font-semibold text-xs sm:text-sm tracking-[0.2em] uppercase transition-all duration-300 active:scale-98 cursor-pointer",
                themeTokens.privateAdvisory.button(isLight)
              )}
            >
              <span>SPEAK WITH US</span>
              <ArrowUpRight size={16} />
            </button>

            <span className={cn("font-mono text-[10px] tracking-[0.22em] uppercase mt-4 transition-colors duration-300", themeTokens.privateAdvisory.confidentialText(isLight))}>
              {homepageContent?.advisoryFooterNote || 'CONFIDENTIAL · INVITATION ONLY'}
            </span>
          </div>
        </div>
      </div>

      {/* Full-screen Right-to-Left Property Search Drawer */}
      <PropertySearchDrawer
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      {/* Cinematic Transition Overlay with OrbitalLoader */}
      <AnimatePresence>
        {(!isPageReady || navigatingHref || roundVisitingHref) && (
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className={cn(
              "fixed inset-0 z-[9999] flex flex-col items-center justify-center pointer-events-auto select-none transition-colors",
              isLight ? "bg-[#FBF9F6]" : "bg-[#040A1C]"
            )}
          >
            <OrbitalLoader
              size="md"
              message={navigatingMessage || (!isPageReady ? "Apex Pacific Holdings" : "Entering Residence...")}
              messagePlacement="bottom"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

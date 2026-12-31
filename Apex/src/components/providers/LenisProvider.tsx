'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export function LenisProvider({ children }: { children: React.ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null)
  const pathname = usePathname()
  const isAdmin = pathname?.startsWith('/admin')

  useEffect(() => {
    // Admin routes must use 100% native browser scrolling without any smooth-scroll wrapper interference
    if (isAdmin) {
      if (lenisRef.current) {
        lenisRef.current.destroy()
        lenisRef.current = null
        delete (window as unknown as { __lenis?: Lenis }).__lenis
      }
      return
    }

    // Register GSAP ScrollTrigger plugin & configure mobile stability
    gsap.registerPlugin(ScrollTrigger)
    ScrollTrigger.config({ ignoreMobileResize: true })

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return

    // On touch / mobile / low-power devices, use 100% pure native hardware scrolling
    // without running a 60fps Lenis RAF loop alongside ScrollTrigger.
    const isTouchOrMobile =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
    if (isTouchOrMobile) {
      gsap.ticker.lagSmoothing(500, 33)
      let orientTimer: ReturnType<typeof setTimeout> | null = null
      const onOrientationChange = () => {
        if (orientTimer) clearTimeout(orientTimer)
        orientTimer = setTimeout(() => {
          ScrollTrigger.refresh()
        }, 250)
      }
      window.addEventListener('orientationchange', onOrientationChange, { passive: true })
      const refreshTimer = setTimeout(() => {
        ScrollTrigger.refresh()
      }, 400)
      return () => {
        clearTimeout(refreshTimer)
        if (orientTimer) clearTimeout(orientTimer)
        window.removeEventListener('orientationchange', onOrientationChange)
      }
    }

    // Desktop: Initialize global Lenis with crisp, responsive momentum (no sluggishness or multi-section glide)
    const lenis = new Lenis({
      autoRaf: false, // Frame-locked to GSAP ticker below
      duration: 0.72,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      syncTouch: false, // Native 120Hz hardware touch momentum on mobile screens: prevents gesture fighting with carousels & sliders!
      wheelMultiplier: 1.0,
      infinite: false,
    })

    lenisRef.current = lenis
      ; (window as unknown as { __lenis: Lenis }).__lenis = lenis

    // Synchronize Lenis scroll position with GSAP ScrollTrigger
    lenis.on('scroll', ScrollTrigger.update)

    const onRefresh = () => {
      lenis.resize()
    }
    ScrollTrigger.addEventListener('refresh', onRefresh)

    // Drive Lenis through GSAP ticker for frame-locked synchronization
    const tickerUpdate = (time: number) => {
      lenis.raf(time * 1000)
    }

    gsap.ticker.add(tickerUpdate)
    gsap.ticker.lagSmoothing(0)

    // Allow layout and webfonts to settle then refresh trigger positions
    const refreshTimer = setTimeout(() => {
      ScrollTrigger.refresh()
    }, 500)

    return () => {
      clearTimeout(refreshTimer)
      gsap.ticker.remove(tickerUpdate)
      ScrollTrigger.removeEventListener('refresh', onRefresh)
      lenis.destroy()
      lenisRef.current = null
      delete (window as unknown as { __lenis?: Lenis }).__lenis
    }
  }, [isAdmin])

  // Track browser back/forward (POP) so we do not clobber native scroll restoration
  const isPopNavRef = useRef(false)
  useEffect(() => {
    const onPopState = () => {
      isPopNavRef.current = true
    }
    window.addEventListener('popstate', onPopState, { passive: true })
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Handle route changes: reset scroll for forward navigations to standalone pages
  useEffect(() => {
    if (isPopNavRef.current) {
      isPopNavRef.current = false
      const t = setTimeout(() => ScrollTrigger.refresh(), 120)
      return () => clearTimeout(t)
    }
    if (pathname !== '/' && !isAdmin) {
      const lenis = lenisRef.current
      if (lenis) {
        lenis.scrollTo(0, { immediate: true, duration: 0 })
      }
      window.scrollTo(0, 0)
      ScrollTrigger.refresh()
    }
  }, [pathname, isAdmin])

  return <>{children}</>
}

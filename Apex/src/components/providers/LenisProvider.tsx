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
      const refreshTimer = setTimeout(() => {
        ScrollTrigger.refresh()
      }, 400)
      return () => {
        clearTimeout(refreshTimer)
      }
    }

    // Desktop: Initialize global Lenis with balanced, responsive cinematic momentum
    const lenis = new Lenis({
      autoRaf: false, // Frame-locked to GSAP ticker below
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      syncTouch: false, // Native 120Hz hardware touch momentum on mobile screens: prevents gesture fighting with carousels & sliders!
      wheelMultiplier: 0.85, // Softens notch-wheel steps on desktop mice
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

  // Handle route changes: reset scroll when navigating to standalone pages
  useEffect(() => {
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

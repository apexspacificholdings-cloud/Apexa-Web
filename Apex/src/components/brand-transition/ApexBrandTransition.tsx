'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { computeBrandScrollState } from './useBrandScrollAnimation'
import { usePerformanceProfile } from '@/components/providers/PerformanceProvider'
import './brand-transition.css'

const Apex3DScene = dynamic(
  () => import('./Apex3DScene').then((mod) => mod.Apex3DScene),
  { ssr: false }
)

export interface ApexBrandTransitionProps {
  /** Shared mutable ref holding normalized hero brand scroll progress [0..1] */
  progressRef: React.MutableRefObject<number>
  /** Optional ref signaling an intentional skip past the hero/launches section */
  skipRef?: React.MutableRefObject<boolean>
  /** Optional ref to the Layer 1 ("NEW LAUNCHES") element for synced reveal */
  nextSectionRef?: React.RefObject<HTMLDivElement | null>
  /** Optional ref to the Layer 0 (hero) element so it hides only after globe playback finishes */
  heroLayerRef?: React.RefObject<HTMLDivElement | null>
  /** Whether the hero section is currently near the active scroll window */
  isActiveStep?: boolean
}

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    )
  } catch {
    return false
  }
}

export function ApexBrandTransition({
  progressRef,
  skipRef,
  nextSectionRef,
  heroLayerRef,
  isActiveStep = true,
}: ApexBrandTransitionProps) {
  const [mounted, setMounted] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [viewportWidth, setViewportWidth] = useState(1280)
  const [canUseWebGL, setCanUseWebGL] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [inView, setInView] = useState(true)
  const [pageVisible, setPageVisible] = useState(true)
  const perfProfile = usePerformanceProfile()

  const rootRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const canvasWrapRef = useRef<HTMLDivElement>(null)
  const apertureRingRef = useRef<HTMLDivElement>(null)
  const fallbackImgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    setMounted(true)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const handleResize = () => {
      const w = window.innerWidth
      setIsMobile(w < 768)
      setViewportWidth(w)
    }
    handleResize()
    window.addEventListener('resize', handleResize)

    setCanUseWebGL(detectWebGLSupport())

    const onVisChange = () => setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisChange)

    return () => {
      mq.removeEventListener('change', onMqChange)
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', onVisChange)
    }
  }, [])

  // Pause rendering when hero wrapper is off-screen
  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting)
      },
      { threshold: 0.01 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const applyDomSync = useCallback(
    (
      backdropOpacity: number,
      sceneOpacity: number,
      revealProgress: number,
      _ringOpacity: number,
      cinematicProgress: number
    ) => {
      if (backdropRef.current) {
        backdropRef.current.style.opacity = backdropOpacity.toFixed(3)
      }
      if (canvasWrapRef.current) {
        canvasWrapRef.current.style.opacity = sceneOpacity.toFixed(3)
      }
      if (apertureRingRef.current) {
        if (revealProgress > 0.005 && revealProgress < 0.995) {
          const maxScale = Math.max(window.innerWidth, window.innerHeight) / (Math.min(window.innerWidth, window.innerHeight) * 0.1)
          const ringScale = revealProgress * (maxScale * 1.48)
          const ringAlpha = Math.sin(Math.min(1, revealProgress * 1.05) * Math.PI) * 0.92
          apertureRingRef.current.style.opacity = ringAlpha.toFixed(3)
          apertureRingRef.current.style.transform = `translate(-50%, -50%) scale(${ringScale.toFixed(3)})`
        } else {
          apertureRingRef.current.style.opacity = '0'
        }
      }
      // Single source of truth: drive Layer 1 ("NEW LAUNCHES") reveal directly from
      // the time-controlled cinematicProgress so fast swipes NEVER cover the globe prematurely!
      const nextEl = nextSectionRef?.current
      if (nextEl) {
        if (revealProgress <= 0.002) {
          nextEl.style.opacity = '0'
          nextEl.style.visibility = 'hidden'
          nextEl.style.transform = 'scale(0.96)'
        } else if (revealProgress >= 0.998 || cinematicProgress >= 0.995) {
          nextEl.style.opacity = '1'
          nextEl.style.visibility = 'inherit'
          nextEl.style.transform = 'scale(1)'
        } else {
          const eased = revealProgress * revealProgress * (3 - 2 * revealProgress)
          nextEl.style.opacity = eased.toFixed(3)
          nextEl.style.visibility = 'inherit'
          nextEl.style.transform = `scale(${(0.96 + eased * 0.04).toFixed(4)})`
        }
      }
      // Keep Layer 0 visible until the time-controlled globe sequence actually finishes
      const heroEl = heroLayerRef?.current
      if (heroEl) {
        heroEl.style.visibility = cinematicProgress >= 0.995 ? 'hidden' : 'inherit'
      }
    },
    [nextSectionRef, heroLayerRef]
  )

  // Fallback RAF sync only when WebGL is unavailable or prefers-reduced-motion is active
  useEffect(() => {
    if (!mounted) return
    if (canUseWebGL && !reducedMotion) return

    let rafId = 0
    const tick = () => {
      const s = computeBrandScrollState(progressRef.current, isMobile, viewportWidth)
      applyDomSync(s.backdropOpacity, s.sceneOpacity, s.revealProgress, s.ringOpacity, s.progress)
      if (fallbackImgRef.current) {
        const scale = reducedMotion ? 0.92 : 0.72 + s.progress * 0.42
        const opacity = s.globeOpacity > 0.01 ? Math.max(s.globeOpacity, s.letterOpacity) : 0
        fallbackImgRef.current.style.opacity = opacity.toFixed(3)
        fallbackImgRef.current.style.transform = `scale(${scale.toFixed(3)})`
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [mounted, canUseWebGL, reducedMotion, isMobile, viewportWidth, progressRef, applyDomSync])

  const shouldRender3D = mounted && canUseWebGL && !reducedMotion
  const sceneIsVisible = inView && isActiveStep && pageVisible

  return (
    <div ref={rootRef} className="apex-brand-transition" aria-hidden="true">
      {/* Subtle deep-navy cinematic backdrop fade for high metallic contrast */}
      <div ref={backdropRef} className="apex-brand-backdrop" />

      {shouldRender3D ? (
        <div ref={canvasWrapRef} className="apex-brand-canvas-wrap">
          <Apex3DScene
            progressRef={progressRef}
            skipRef={skipRef}
            isMobile={isMobile}
            viewportWidth={viewportWidth}
            isVisible={sceneIsVisible}
            perfProfile={perfProfile}
            onContextLost={() => setCanUseWebGL(false)}
            onStateSync={applyDomSync}
          />
        </div>
      ) : (
        <div ref={canvasWrapRef} className="apex-brand-fallback">
          <img
            ref={fallbackImgRef}
            src="/apex-logo-icon.png"
            alt=""
            className="apex-brand-fallback-img"
            decoding="async"
          />
        </div>
      )}

      {/* Razor-sharp metallic gold orbital expansion boundary synced with Stage 5 */}
      <div ref={apertureRingRef} className="apex-brand-aperture-ring" />
    </div>
  )
}

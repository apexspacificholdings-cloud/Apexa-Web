"use client"

import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  AnimatePresence,
  animate,
  motion,
  useAnimation,
  useMotionValue,
  useTransform,
} from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTheme } from "@/components/providers/ThemeProvider"
import { themeTokens } from "@/lib/theme"

export const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect

type UseMediaQueryOptions = {
  defaultValue?: boolean
  initializeWithValue?: boolean
}

const IS_SERVER = typeof window === "undefined"

export function useMediaQuery(
  query: string,
  {
    defaultValue = false,
  }: UseMediaQueryOptions = {}
): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      try {
        return window.matchMedia(query).matches
      } catch {
        return defaultValue
      }
    }
    return defaultValue
  })

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    try {
      const matchMedia = window.matchMedia(query)
      setMatches(matchMedia.matches)

      const handleChange = (e: MediaQueryListEvent | MediaQueryList) => {
        setMatches(e.matches)
      }

      if (typeof matchMedia.addEventListener === "function") {
        matchMedia.addEventListener("change", handleChange)
        return () => matchMedia.removeEventListener("change", handleChange)
      } else if (typeof (matchMedia as unknown as { addListener?: (fn: unknown) => void }).addListener === "function") {
        ;(matchMedia as unknown as { addListener: (fn: unknown) => void }).addListener(handleChange)
        return () => {
          ;(matchMedia as unknown as { removeListener: (fn: unknown) => void }).removeListener(handleChange)
        }
      }
    } catch {
      // safe fallback
    }
  }, [query])

  return matches
}

export interface CarouselCardItem {
  id?: string
  image: string
  title?: string
  subtitle?: string
  tag?: string
  href?: string
  cardLabel?: string
  city?: string
  country?: string
}

const duration = 0.15
const transition = { duration, ease: [0.32, 0.72, 0, 1] as const }
const transitionOverlay = { duration: 0.5, ease: [0.32, 0.72, 0, 1] as const }

export interface CarouselProps {
  handleClick: (imgUrl: string, index: number, item?: CarouselCardItem) => void
  controls: any
  cards: (string | CarouselCardItem)[]
  isCarouselActive: boolean
  renderItem?: (item: CarouselCardItem, index: number, radius: number) => React.ReactNode
  autoRotateSpeed?: number
  onRotateRef?: React.MutableRefObject<((delta: number) => void) | null>
}

interface CarouselCardProps {
  card: string | CarouselCardItem
  index: number
  faceCount: number
  faceWidth: number
  radius: number
  rotation: any
  handleClick: (imgUrl: string, index: number, item?: CarouselCardItem) => void
  renderItem?: (item: CarouselCardItem, index: number, radius: number) => React.ReactNode
}

const CarouselCard = memo(
  ({
    card,
    index,
    faceCount,
    faceWidth,
    radius,
    rotation,
    handleClick,
    renderItem,
  }: CarouselCardProps) => {
    const imgUrl = (typeof card === "string" ? card : card?.image) || ""
    const itemObj: CarouselCardItem =
      typeof card === "string" ? { image: card } : (card || { image: "" })
    const angleBase = index * (360 / faceCount)

    // Calculate dynamic visibility and opacity based on angle from camera
    // Front arc cards stay 100% visible, smoothly dissolving as they curve into the side/back arc
    const cardOpacity = useTransform(rotation, (rot: number) => {
      let angle = (angleBase + rot) % 360
      if (angle > 180) angle -= 360
      if (angle < -180) angle += 360
      const absAngle = Math.abs(angle)
      if (absAngle >= 84) return 0
      if (absAngle <= 56) return 1
      return (84 - absAngle) / 28
    })

    const pointerEvents = useTransform(cardOpacity, (op: number) =>
      op > 0.3 ? "auto" : "none"
    )

    return (
      <motion.div
        suppressHydrationWarning
        key={`key-${imgUrl}-${index}`}
        className="absolute flex h-full origin-center items-center justify-center rounded-xl p-1 sm:p-2 touch-pan-y"
        style={{
          width: `${faceWidth}px`,
          transform: `rotateY(${angleBase}deg) translateZ(${radius}px)`,
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          opacity: cardOpacity,
          touchAction: "pan-y",
        }}
        onClick={() => handleClick(imgUrl, index, itemObj)}
      >
        {renderItem ? (
          renderItem(itemObj, index, radius)
        ) : (
          <motion.img
            src={imgUrl}
            alt={itemObj.title || `keyword_${index} ${imgUrl}`}
            layoutId={`img-${imgUrl}`}
            className="pointer-events-none w-full rounded-xl object-cover aspect-square shadow-xl select-none"
            initial={{ filter: "blur(4px)" }}
            animate={{ filter: "blur(0px)" }}
            transition={transition}
          />
        )}
      </motion.div>
    )
  }
)
CarouselCard.displayName = "CarouselCard"

const Carousel = memo(
  ({
    handleClick,
    controls,
    cards,
    isCarouselActive,
    renderItem,
    autoRotateSpeed = 0,
    onRotateRef,
  }: CarouselProps) => {
    const [isMounted, setIsMounted] = useState(false)
    const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1280, h: 800 })
    useEffect(() => {
      setIsMounted(true)
      const updateViewport = () => {
        setViewport({ w: window.innerWidth, h: window.innerHeight })
      }
      updateViewport()
      window.addEventListener("resize", updateViewport)
      return () => window.removeEventListener("resize", updateViewport)
    }, [])
    const effectiveVw = isMounted ? viewport.w : 1280
    const effectiveVh = isMounted ? viewport.h : 800
    const isMobileViewport = effectiveVw < 640
    // Fluid card width constrained so the visible 3D ring fits INSIDE any viewport width & height
    const faceCount = Math.max(cards.length, 6)
    const availableWidth = isMobileViewport
      ? Math.max(effectiveVw - 32, 260)
      : Math.min(effectiveVw - 96, 1200)
    const ringFactor = 1 / Math.tan(Math.PI / faceCount) + 0.45
    const maxFaceForRing = Math.floor(availableWidth / ringFactor)
    const faceWidth = isMobileViewport
      ? Math.round(Math.min(Math.max(maxFaceForRing, 140), Math.min(effectiveVw * 0.44, 210)))
      : Math.round(
          Math.min(
            Math.max(Math.min(maxFaceForRing, effectiveVh * 0.34), 210),
            360
          )
        )
    const perspectivePx = isMobileViewport
      ? 680
      : Math.round(Math.min(Math.max(effectiveVw * 0.72, 920), 1250))
    const radius = Math.round(faceWidth / (2 * Math.tan(Math.PI / faceCount)))
    const cylinderWidth = faceWidth * faceCount
    const rotation = useMotionValue(0)
    // Translate cylinder back by -radius so the front-most card sits at z=0 (scale=1.0)
    // instead of z=+radius where perspective magnifies it into surrounding text and controls.
    const transform = useTransform(
      rotation,
      (value) => `translateZ(-${radius}px) rotate3d(0, 1, 0, ${value}deg)`
    )

    const isHoveredRef = useRef(false)
    const isDraggingRef = useRef(false)
    const isVisibleRef = useRef(true)
    const dragStartRotRef = useRef(0)
    const [carouselInView, setCarouselInView] = useState(true)

    useEffect(() => {
      const el = containerRef.current
      if (!el || typeof IntersectionObserver === 'undefined') return
      const obs = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting ?? true
          isVisibleRef.current = visible
          setCarouselInView(visible)
        },
        { threshold: 0.05 }
      )
      obs.observe(el)
      return () => obs.disconnect()
    }, [])

    // Expose programmatic rotation for Prev/Next controls
    useEffect(() => {
      if (onRotateRef) {
        onRotateRef.current = (delta: number) => {
          const current = rotation.get()
          animate(rotation, current + delta, {
            type: "spring",
            stiffness: 140,
            damping: 24,
            mass: 0.1,
          })
        }
      }
    }, [onRotateRef, rotation])

    // Gentle auto-rotation ONLY when visible in viewport and tab is active (stops RAF completely when hidden)
    useEffect(() => {
      if (autoRotateSpeed <= 0 || !carouselInView) return
      let lastTime: number | null = null
      let animId = 0

      const stop = () => {
        if (animId) {
          cancelAnimationFrame(animId)
          animId = 0
        }
        lastTime = null
      }

      const loop = (now: number) => {
        if (!isVisibleRef.current || document.hidden) {
          stop()
          return
        }
        if (!isHoveredRef.current && !isDraggingRef.current) {
          if (lastTime !== null) {
            const deltaSec = (now - lastTime) / 1000
            if (deltaSec > 0 && deltaSec < 0.1) {
              rotation.set(rotation.get() + autoRotateSpeed * deltaSec)
            }
          }
          lastTime = now
        } else {
          lastTime = null
        }
        animId = requestAnimationFrame(loop)
      }

      const onVisibility = () => {
        if (document.hidden) {
          stop()
        } else if (isVisibleRef.current && !animId) {
          animId = requestAnimationFrame(loop)
        }
      }

      document.addEventListener('visibilitychange', onVisibility)
      if (!document.hidden) {
        animId = requestAnimationFrame(loop)
      }

      return () => {
        stop()
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }, [autoRotateSpeed, rotation, carouselInView])

    const containerRef = useRef<HTMLDivElement | null>(null)

    // Non-passive wheel listener: horizontal trackpad swipe rotates cylinder & prevents diagonal page jump;
    // vertical wheel scrolls flow freely to Lenis/GSAP so the page never gets stuck.
    useEffect(() => {
      const el = containerRef.current
      if (!el) return

      const handleWheel = (e: WheelEvent) => {
        const absX = Math.abs(e.deltaX)
        const absY = Math.abs(e.deltaY)
        // If trackpad 2-finger swipe has clear horizontal intent, rotate the 3D cylinder
        if (absX > absY * 1.5 && absX > 6) {
          e.preventDefault()
          e.stopPropagation()
          rotation.set(rotation.get() - e.deltaX * 0.22)
        }
        // Vertical wheel (absY >= absX): do NOT prevent or stop propagation!
        // Bubbles up to window & Lenis for silky smooth page transitions.
      }

      el.addEventListener("wheel", handleWheel, { passive: false })
      return () => {
        el.removeEventListener("wheel", handleWheel)
      }
    }, [rotation])

    // Precision mobile touch arbitration:
    // - Locks to horizontal rotation on lateral swipes (absX >= absY, dist >= 5px).
    // - Pauses Lenis during horizontal rotation and calls e.preventDefault() so the page NEVER jumps back or forward!
    // - Leaves vertical swipes 100% untouched so the browser/Lenis scrolls naturally with full 120Hz momentum!
    useEffect(() => {
      const el = containerRef.current
      if (!el) return

      let startX = 0
      let startY = 0
      let lastTouchX = 0
      let touchVelocityX = 0
      let lastTouchTime = 0
      let gestureState: 'undecided' | 'horizontal' | 'vertical' = 'undecided'

      const onTouchStart = (e: TouchEvent) => {
        if (e.touches.length !== 1) return
        const t = e.touches[0]
        startX = t.clientX
        startY = t.clientY
        lastTouchX = t.clientX
        touchVelocityX = 0
        lastTouchTime = performance.now()
        gestureState = 'undecided'
      }

      const onTouchMove = (e: TouchEvent) => {
        if (gestureState === 'vertical' || e.touches.length !== 1) return
        const t = e.touches[0]
        const dx = t.clientX - startX
        const dy = t.clientY - startY
        const absX = Math.abs(dx)
        const absY = Math.abs(dy)

        if (gestureState === 'undecided') {
          const dist = Math.hypot(dx, dy)
          if (dist < 5) return

          if (absX >= absY) {
            // Intentional horizontal rotation
            gestureState = 'horizontal'
            isDraggingRef.current = true
            try {
              ;(window as any).__lenis?.stop()
            } catch {}
          } else {
            // Vertical or diagonal: user wants to scroll page naturally
            gestureState = 'vertical'
            try {
              ;(window as any).__lenis?.start()
            } catch {}
            return
          }
        }

        if (gestureState === 'horizontal') {
          if (e.cancelable) e.preventDefault()
          e.stopPropagation()

          const now = performance.now()
          const dt = Math.max(1, now - lastTouchTime)
          const deltaX = t.clientX - lastTouchX
          touchVelocityX = deltaX / dt
          lastTouchX = t.clientX
          lastTouchTime = now
          rotation.set(rotation.get() + deltaX * 0.35)
        }
      }

      const onTouchEnd = () => {
        if (gestureState === 'horizontal') {
          setTimeout(() => {
            isDraggingRef.current = false
          }, 100)
          try {
            ;(window as any).__lenis?.start()
          } catch {}

          const targetRot = rotation.get() + touchVelocityX * 80
          animate(rotation, targetRot, {
            type: "spring",
            stiffness: 120,
            damping: 24,
            mass: 0.15,
          })
        }
        gestureState = 'undecided'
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
    }, [rotation])

    // Desktop mouse pointer drag (mouse only, ignoring touches so native vertical scroll never freezes)
    const isMouseDraggingRef = useRef(false)
    const hasMovedRef = useRef(false)
    const mouseStartXRef = useRef(0)
    const mouseStartYRef = useRef(0)
    const mouseLastXRef = useRef(0)
    const mouseVelocityXRef = useRef(0)
    const mouseLastTimeRef = useRef(0)
    const mouseStartRotRef = useRef(0)

    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') return // Let touch listeners handle touch without pointer capture!
      if (e.button !== 0) return
      // If user clicked directly on a button, link, or interactive item, do NOT steal or capture the pointer!
      const target = e.target as HTMLElement | null
      if (target?.closest('button, a, [data-interactive="true"]')) {
        return
      }
      isMouseDraggingRef.current = true
      hasMovedRef.current = false
      mouseStartXRef.current = e.clientX
      mouseStartYRef.current = e.clientY
      mouseLastXRef.current = e.clientX
      mouseStartRotRef.current = rotation.get()
      mouseVelocityXRef.current = 0
      mouseLastTimeRef.current = performance.now()
    }

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isMouseDraggingRef.current || e.pointerType === 'touch') return
      const dx = e.clientX - mouseStartXRef.current
      const dy = e.clientY - mouseStartYRef.current

      // Only initiate drag capture if movement exceeds threshold (5px)
      if (!hasMovedRef.current) {
        if (Math.hypot(dx, dy) >= 5) {
          hasMovedRef.current = true
          isDraggingRef.current = true
          try {
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          } catch {}
        } else {
          return
        }
      }

      const now = performance.now()
      const dt = Math.max(1, now - mouseLastTimeRef.current)
      mouseVelocityXRef.current = (e.clientX - mouseLastXRef.current) / dt
      mouseLastXRef.current = e.clientX
      mouseLastTimeRef.current = now
      rotation.set(mouseStartRotRef.current + dx * 0.22)
    }

    const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isMouseDraggingRef.current || e.pointerType === 'touch') return
      isMouseDraggingRef.current = false
      if (hasMovedRef.current) {
        try {
          if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
          }
        } catch {}
        setTimeout(() => {
          isDraggingRef.current = false
        }, 100)
        const targetRot = rotation.get() + mouseVelocityXRef.current * 100
        animate(rotation, targetRot, {
          type: "spring",
          stiffness: 100,
          damping: 22,
          mass: 0.15,
        })
      } else {
        isDraggingRef.current = false
      }
    }

    return (
      <div
        ref={containerRef}
        suppressHydrationWarning
        className="flex h-full items-center justify-center bg-transparent touch-pan-y"
        style={{
          perspective: `${perspectivePx}px`,
          transformStyle: "preserve-3d",
          willChange: "transform",
          touchAction: "pan-y",
        }}
        onMouseEnter={() => {
          isHoveredRef.current = true
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false
        }}
      >
        <motion.div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="relative flex h-full origin-center cursor-grab justify-center active:cursor-grabbing touch-pan-y select-none"
          style={{
            transform,
            width: cylinderWidth,
            transformStyle: "preserve-3d",
            touchAction: "pan-y",
          }}
          animate={controls}
        >
          {cards.map((card, i) => (
            <CarouselCard
              key={`card-${typeof card === "string" ? card : card.image}-${i}`}
              card={card}
              index={i}
              faceCount={faceCount}
              faceWidth={faceWidth}
              radius={radius}
              rotation={rotation}
              handleClick={(imgUrl, idx, item) => {
                if (isDraggingRef.current) return
                handleClick(imgUrl, idx, item)
              }}
              renderItem={renderItem}
            />
          ))}
        </motion.div>
      </div>
    )
  }
)
Carousel.displayName = "Carousel"

export interface ThreeDPhotoCarouselProps {
  cards?: (string | CarouselCardItem)[]
  onItemClick?: (item: CarouselCardItem, index: number) => void
  renderItem?: (item: CarouselCardItem, index: number, radius: number) => React.ReactNode
  enableLightbox?: boolean
  autoRotateSpeed?: number
  showControls?: boolean
  className?: string
  heightClassName?: string
  isLight?: boolean
}

function ThreeDPhotoCarousel({
  cards: customCards,
  onItemClick,
  renderItem,
  enableLightbox = true,
  autoRotateSpeed = 0,
  showControls = false,
  className,
  heightClassName = "h-[420px] sm:h-[480px]",
  isLight: isLightProp,
}: ThreeDPhotoCarouselProps = {}) {
  const themeContext = useTheme()
  const activeIsLight = isLightProp !== undefined ? isLightProp : (themeContext?.isLight ?? false)
  const [activeImg, setActiveImg] = useState<string | null>(null)
  const [isCarouselActive, setIsCarouselActive] = useState(true)
  const controls = useAnimation()
  const rotateRef = useRef<((delta: number) => void) | null>(null)

  const cards = useMemo(() => {
    if (customCards && customCards.length > 0) {
      if (customCards.length < 6) {
        // Pad or cycle items to ensure at least 6 faces so 3D cylinder geometry never collapses
        const expanded = [...customCards]
        while (expanded.length < 6) {
          for (const c of customCards) {
            expanded.push(c)
            if (expanded.length >= 6) break
          }
        }
        return expanded
      }
      return customCards
    }
    return []
  }, [customCards])

  const handleClick = (imgUrl: string, index: number, item?: CarouselCardItem) => {
    if (onItemClick && item) {
      onItemClick(item, index)
      return
    }

    if (enableLightbox) {
      setActiveImg(imgUrl)
      setIsCarouselActive(false)
      controls.stop()
    }
  }

  const handleClose = () => {
    setActiveImg(null)
    setIsCarouselActive(true)
  }

  const handlePrev = () => {
    const angleStep = 360 / Math.max(cards.length, 1)
    rotateRef.current?.(-angleStep)
  }

  const handleNext = () => {
    const angleStep = 360 / Math.max(cards.length, 1)
    rotateRef.current?.(angleStep)
  }

  if (cards.length === 0) {
    return (
      <div className={cn("relative w-full flex flex-col items-center justify-center py-12 px-4 text-center", heightClassName, className)}>
        <p className={cn("font-mono text-xs uppercase tracking-[0.24em] mb-2 opacity-60", activeIsLight ? "text-[#0B1320]" : "text-[#FFFFFF]")}>
          SPACES IN THE ROUND
        </p>
        <p className={cn("font-serif text-lg sm:text-xl font-light opacity-80", activeIsLight ? "text-[#0B1320]" : "text-[#FFFFFF]")}>
          No residences currently assigned to Spaces in the Round
        </p>
        <p className={cn("font-sans text-xs mt-1 max-w-sm font-light opacity-50", activeIsLight ? "text-[#0B1320]" : "text-[#FFFFFF]")}>
          Curate properties in the Admin Panel to display them in this circular perspective gallery.
        </p>
      </div>
    )
  }

  return (
    <div className={`relative w-full ${className || ""}`}>
      <AnimatePresence mode="sync">
        {activeImg && enableLightbox && (
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0 }}
            layoutId={`img-container-${activeImg}`}
            onClick={handleClose}
            className="fixed inset-0 bg-[#020617]/80 backdrop-blur-md flex items-center justify-center z-50 m-5 md:m-36 lg:mx-[19rem] rounded-3xl cursor-pointer"
            style={{ willChange: "opacity" }}
            transition={transitionOverlay}
          >
            <motion.img
              layoutId={`img-${activeImg}`}
              src={activeImg}
              className="max-w-full max-h-full rounded-2xl shadow-2xl object-cover"
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{
                delay: 0.2,
                duration: 0.4,
                ease: [0.25, 0.1, 0.25, 1],
              }}
              style={{
                willChange: "transform",
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`relative ${heightClassName} w-full overflow-visible flex items-center justify-center`}>
        <Carousel
          handleClick={handleClick}
          controls={controls}
          cards={cards}
          isCarouselActive={isCarouselActive}
          renderItem={renderItem}
          autoRotateSpeed={autoRotateSpeed}
          onRotateRef={rotateRef}
        />
      </div>

      {showControls && (
        <div className="w-full flex items-center justify-center gap-10 sm:gap-14 mt-[clamp(22px,3.5dvh,48px)] pt-2 pb-2 shrink-0 pointer-events-auto relative z-20">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Rotate Previous"
            className={cn(
              "w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-all cursor-pointer active:scale-95 shrink-0",
              themeTokens.spacesInTheRound.navButton(activeIsLight)
            )}
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Rotate Next"
            className={cn(
              "w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-all cursor-pointer active:scale-95 shrink-0",
              themeTokens.spacesInTheRound.navButton(activeIsLight)
            )}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

export { ThreeDPhotoCarousel, Carousel }

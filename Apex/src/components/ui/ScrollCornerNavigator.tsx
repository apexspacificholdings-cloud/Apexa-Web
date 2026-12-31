'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useTheme } from '@/components/providers/ThemeProvider'

const RING_RADIUS = 20
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export function ScrollCornerNavigator() {
  const { isLight } = useTheme()
  const [isAtTop, setIsAtTop] = useState(true)
  const progressCircleRef = useRef<SVGCircleElement | null>(null)
  const isAtTopRef = useRef(true)

  useEffect(() => {
    let rafId: number | null = null
    let maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)

    const updateMaxScroll = () => {
      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    }

    const paintProgress = () => {
      rafId = null
      const scrollY = window.scrollY
      const progress = maxScroll > 0 ? Math.min(Math.max(scrollY / maxScroll, 0), 1) : 0

      // Mutate SVG stroke-dashoffset directly to avoid React re-renders during scroll
      if (progressCircleRef.current) {
        progressCircleRef.current.style.strokeDashoffset = `${RING_CIRCUMFERENCE - progress * RING_CIRCUMFERENCE}`
      }

      const nextIsAtTop = scrollY < 260
      if (nextIsAtTop !== isAtTopRef.current) {
        isAtTopRef.current = nextIsAtTop
        setIsAtTop(nextIsAtTop)
      }
    }

    const handleScroll = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(paintProgress)
    }

    // Recalculate cached maxScroll only on resize/orientation/DOM height changes
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            updateMaxScroll()
            handleScroll()
          })
        : null
    ro?.observe(document.documentElement)

    updateMaxScroll()
    paintProgress()
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', updateMaxScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', updateMaxScroll)
      ro?.disconnect()
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [])

  const handleClick = () => {
    const lenis = (
      window as unknown as {
        __lenis?: { scrollTo: (target: number | string, opts?: { duration?: number }) => void }
      }
    ).__lenis

    if (isAtTop) {
      // From top: smoothly scroll down into New Launches
      const target = window.innerHeight * 1.1
      if (lenis) {
        lenis.scrollTo(target, { duration: 1.0 })
      } else {
        window.scrollTo({ top: target, behavior: 'smooth' })
      }
    } else {
      // From bottom: directly scroll back to homepage top
      if (lenis) {
        lenis.scrollTo(0, { duration: 1.1 })
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }
  }

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+5rem)] sm:bottom-8 right-4 sm:right-8 z-40 pointer-events-auto">
      <motion.button
        type="button"
        onClick={handleClick}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        aria-label={isAtTop ? 'Scroll down into launches' : 'Back to homepage top'}
        className={`relative group w-11 h-11 sm:w-12 sm:h-12 rounded-full backdrop-blur-xl flex items-center justify-center transition-colors duration-300 cursor-pointer select-none ${
          isLight
            ? 'bg-white/90 hover:bg-[#FDFCFB] border border-[#0B1325]/20 hover:border-[#0B1325] text-[#0B1325] hover:text-[#0B1325] shadow-[0_8px_30px_rgba(0,0,0,0.12)] hover:shadow-[0_0_20px_rgba(11,19,37,0.15)]'
            : 'bg-[rgba(184,199,230,0.08)] hover:bg-[#0B1838] border border-[rgba(184,199,230,0.40)] hover:border-[#0B1838] text-[#FFFFFF] shadow-[0_8px_30px_rgba(1,4,14,0.65)]'
        }`}
      >
        {/* Subtle SVG Scroll Progress Ring */}
        <svg
          className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none p-0.5"
          viewBox="0 0 48 48"
        >
          {/* Base track */}
          <circle
            cx="24"
            cy="24"
            r={RING_RADIUS}
            fill="none"
            stroke={isLight ? 'rgba(11, 19, 37, 0.12)' : 'rgba(184, 199, 230, 0.12)'}
            strokeWidth="2"
          />
          {/* Active progress fill (updated directly via ref for 0 scroll re-renders) */}
          <circle
            ref={progressCircleRef}
            cx="24"
            cy="24"
            r={RING_RADIUS}
            fill="none"
            stroke={isLight ? '#0B1325' : '#FFFFFF'}
            strokeWidth="2"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={RING_CIRCUMFERENCE}
            strokeLinecap="round"
          />
        </svg>

        {/* Dynamic Center Icon: Down Arrow (when at top) / Up Arrow (when scrolled) */}
        <AnimatePresence mode="wait">
          {isAtTop ? (
            <motion.div
              key="scroll-down"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 flex items-center justify-center animate-bounce"
              style={{ animationDuration: '2s' }}
            >
              <ArrowDown size={17} strokeWidth={2.2} />
            </motion.div>
          ) : (
            <motion.div
              key="scroll-top"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 flex items-center justify-center"
            >
              <ArrowUp size={17} strokeWidth={2.2} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Tooltip Pill on Desktop Hover */}
        <span
          className={`hidden sm:inline-block absolute right-full mr-3.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md text-[10px] font-mono tracking-widest uppercase whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none shadow-lg ${
            isLight
              ? 'bg-white/95 border border-[#0B1325]/15 text-[#0B1325]'
              : 'bg-[#071230]/90 border border-[rgba(184,199,230,0.22)] text-[#FFFFFF]'
          }`}
        >
          {isAtTop ? 'EXPLORE' : 'TOP'}
        </span>
      </motion.button>
    </div>
  )
}

'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, ArrowLeft, ArrowRight } from 'lucide-react'
import type { ServiceItem } from '@/lib/services-cms'
import { cn } from '@/lib/utils'

// Architectural line emblems for each service category
function ServiceCardIcon({ type }: { type: ServiceItem['iconType'] }) {
  if (type === 'villa') {
    return (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-[#B8C7E6]">
        <path d="M3 22L14 6L25 22H3Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M10 22V15H18V22" stroke="currentColor" strokeWidth="1.2" />
        <line x1="6" y1="22" x2="22" y2="22" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    )
  }
  if (type === 'sky') {
    return (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-[#B8C7E6]">
        <rect x="8" y="5" width="12" height="18" stroke="currentColor" strokeWidth="1.2" />
        <line x1="5" y1="23" x2="23" y2="23" stroke="currentColor" strokeWidth="1.5" />
        <line x1="11" y1="9" x2="17" y2="9" stroke="currentColor" strokeWidth="1" />
        <line x1="11" y1="13" x2="17" y2="13" stroke="currentColor" strokeWidth="1" />
        <line x1="11" y1="17" x2="17" y2="17" stroke="currentColor" strokeWidth="1" />
      </svg>
    )
  }
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-[#B8C7E6]">
      <path d="M4 23V8L14 3L24 8V23H4Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <line x1="3" y1="23" x2="25" y2="23" stroke="currentColor" strokeWidth="1.5" />
      <rect x="9" y="11" width="3" height="3" stroke="currentColor" strokeWidth="1" />
      <rect x="16" y="11" width="3" height="3" stroke="currentColor" strokeWidth="1" />
      <rect x="9" y="16" width="3" height="3" stroke="currentColor" strokeWidth="1" />
      <rect x="16" y="16" width="3" height="3" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

export function ServicesSection({ services = [] }: { services?: ServiceItem[] }) {
  const [isMobile, setIsMobile] = useState(false)
  const [mobileIndex, setMobileIndex] = useState(0)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const safeIndex = services.length > 0 ? Math.min(mobileIndex, services.length - 1) : 0
  const activeMobileService = services[safeIndex]

  const handlePrev = useCallback(() => {
    if (services.length === 0) return
    setMobileIndex((prev) => (prev > 0 ? prev - 1 : services.length - 1))
  }, [services.length])

  const handleNext = useCallback(() => {
    if (services.length === 0) return
    setMobileIndex((prev) => (prev < services.length - 1 ? prev + 1 : 0))
  }, [services.length])

  return (
    <section
      id="services"
      className="relative w-full overflow-hidden bg-[#040A1C] text-[#FFFFFF] py-20 sm:py-28 lg:py-36 border-t border-[rgba(184,199,230,0.12)]"
      aria-label="Apex What We Do — Core Practice"
    >
      {/* Background ambient pacific glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[500px] rounded-full opacity-20 blur-[140px]"
          style={{ background: 'radial-gradient(circle, rgba(184,199,230,0.30) 0%, #071230 70%, transparent 100%)' }}
        />
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16">
        {/* Section Header */}
        <div className="flex items-center gap-4 mb-12 sm:mb-16">
          <div className="w-8 h-px bg-[#FFFFFF]" />
          <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#B8C7E6] font-medium">
            WHAT WE DO · INTEGRATED PRACTICE
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 mb-14 sm:mb-20">
          <motion.h2
            className="font-serif font-bold text-[#FFFFFF] tracking-tight leading-[0.96]"
            style={{ fontSize: 'clamp(3.0rem, 4.8vw, 5.3rem)' }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
          >
            One team,{' '}
            <span className="font-serif font-bold text-[#E3EAF8]">
              end to end
            </span>
          </motion.h2>

          <motion.p
            className="font-sans text-[#A8B8DA] text-sm sm:text-base font-light leading-relaxed lg:pt-4 text-pretty"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: 0.15 }}
          >
            Development, architectural engineering, and landmark property delivery united under a single disciplined studio, ensuring uncompromised execution from conception through handover.
          </motion.p>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            DESKTOP LAYOUT (>= 768px): 3-Card Architectural Grid
           ════════════════════════════════════════════════════════════════ */}
        {services.length === 0 ? (
          <div className="rounded-2xl p-10 bg-[#071230] border border-[rgba(184,199,230,0.12)] text-center text-sm text-[#A8B8DA]">
            Practice disciplines are currently being updated in the Admin Panel.
          </div>
        ) : (
        <div className="hidden md:grid grid-cols-3 gap-6 lg:gap-8">
          {services.map((service, i) => (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 * i, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <Link
                href={service.route}
                className="group relative block h-full rounded-2xl p-8 bg-[#071230] border border-[rgba(184,199,230,0.12)] hover:border-[rgba(255,255,255,0.45)] transition-all duration-500 overflow-hidden shadow-lg hover:shadow-[0_20px_50px_rgba(1,4,14,0.6)] hover:-translate-y-1"
                aria-label={`Explore ${service.title}`}
              >
                {/* Background Architectural Photo on Hover Reveal */}
                {service.image && (
                <div className="absolute inset-0 opacity-0 group-hover:opacity-20 transition-opacity duration-700 ease-out pointer-events-none">
                  <Image
                    src={service.image}
                    alt={service.title}
                    fill
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    sizes="33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071230] via-[#071230]/60 to-transparent" />
                </div>
                )}

                {/* Top Bar: Service Number & Custom Emblem + Circular Arrow */}
                <div className="relative z-10 flex items-start justify-between mb-8 pb-6 border-b border-[rgba(184,199,230,0.12)]">
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-xs text-[#B8C7E6] tracking-widest">
                      {service.number}
                    </span>
                    <span className="w-4 h-px bg-[rgba(184,199,230,0.20)]" />
                    <ServiceCardIcon type={service.iconType} />
                  </div>

                  <div className="w-10 h-10 rounded-full border border-[rgba(184,199,230,0.35)] group-hover:border-[#FFFFFF] flex items-center justify-center text-[#B8C7E6] group-hover:bg-[#FFFFFF] group-hover:text-[#0A1A3F] transition-all duration-300">
                    <ArrowUpRight
                      size={17}
                      strokeWidth={1.8}
                      className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </div>
                </div>

                {/* Service Heading & Subtitle */}
                <div className="relative z-10 mb-4">
                  <span className="font-sans text-[10px] sm:text-[11px] uppercase tracking-[0.24em] text-[#B8C7E6]/80 block mb-1.5 font-medium">
                    {service.subtitle}
                  </span>
                  <h3 className="font-serif text-4xl text-[#FFFFFF] font-bold tracking-tight group-hover:text-[#E3EAF8] transition-colors duration-300">
                    {service.title}
                  </h3>
                </div>

                {/* Service Description */}
                <p className="relative z-10 font-sans text-xs sm:text-[13px] text-[#A8B8DA] leading-relaxed font-light mb-8 line-clamp-3">
                  {service.description}
                </p>

                {/* Bottom Architectural Focus Pills */}
                <div className="relative z-10 flex flex-wrap gap-2 pt-4 border-t border-[rgba(184,199,230,0.12)]">
                  {service.architecturalFocus.slice(0, 2).map((focus, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] font-sans uppercase tracking-[0.14em] px-2.5 py-1 rounded-full bg-[rgba(184,199,230,0.08)] text-[#B8C7E6] border border-[rgba(184,199,230,0.25)] truncate"
                    >
                      {focus}
                    </span>
                  ))}
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            MOBILE CAROUSEL (< 768px)
           ════════════════════════════════════════════════════════════════ */}
        {activeMobileService && (
        <div className="md:hidden">
          <div className="relative">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMobileService.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.35 }}
              >
                <Link
                  href={activeMobileService.route}
                  className="block rounded-2xl p-7 bg-[#071230] border border-[rgba(184,199,230,0.12)]"
                >
                  <div className="flex items-center justify-between pb-4 mb-6 border-b border-[rgba(184,199,230,0.12)]">
                    <span className="font-mono text-xs text-[#B8C7E6]">
                      {activeMobileService.number}
                    </span>
                    <ServiceCardIcon type={activeMobileService.iconType} />
                  </div>

                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#A8B8DA] block mb-1">
                    {activeMobileService.subtitle}
                  </span>
                  <h3 className="font-serif text-4xl text-[#FFFFFF] font-bold mb-3">
                    {activeMobileService.title}
                  </h3>
                  <p className="font-sans text-xs text-[#D3DDF2] font-light leading-relaxed mb-6">
                    {activeMobileService.description}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t border-[rgba(184,199,230,0.12)] text-xs font-mono text-[#B8C7E6]">
                    <span>EXPLORE PRACTICE</span>
                    <ArrowUpRight size={14} />
                  </div>
                </Link>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between mt-6">
              <div className="flex items-center gap-1.5">
                {services.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setMobileIndex(idx)}
                    className={cn(
                      'h-1.5 rounded-full transition-all duration-300',
                      safeIndex === idx ? 'w-6 bg-[#FFFFFF]' : 'w-2 bg-[rgba(184,199,230,0.20)]'
                    )}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrev}
                  className="w-9 h-9 rounded-full border border-[rgba(184,199,230,0.12)] flex items-center justify-center text-[#FFFFFF]"
                >
                  <ArrowLeft size={14} />
                </button>
                <button
                  onClick={handleNext}
                  className="w-9 h-9 rounded-full border border-[rgba(184,199,230,0.12)] flex items-center justify-center text-[#FFFFFF]"
                >
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>
    </section>
  )
}

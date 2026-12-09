"use client"

import { motion, useScroll, useTransform } from "framer-motion"
import Link from "next/link"
import { useRef } from "react"
import { ArrowUpRight } from "lucide-react"

export interface ScrollingProjectItem {
  id?: string
  title: string
  src: string
  href?: string
  type?: string
  city?: string
  price?: string
  beds?: string
}

const StickyCard_001 = ({
  i,
  title,
  src,
  href,
  type,
  city,
  price,
  beds,
  progress,
  range,
  targetScale,
}: {
  i: number
  title: string
  src: string
  href?: string
  type?: string
  city?: string
  price?: string
  beds?: string
  progress: any
  range: [number, number]
  targetScale: number
}) => {
  const container = useRef<HTMLDivElement>(null)
  const scale = useTransform(progress, range, [1, targetScale])

  const CardWrapper = href ? Link : "div"
  const wrapperProps = href ? { href, className: "block w-full h-full" } : { className: "w-full h-full" }

  return (
    <div
      ref={container}
      className="h-[100dvh] h-screen sticky top-0 flex items-center justify-center px-4 sm:px-6 lg:px-8 pointer-events-none"
    >
      <motion.div
        style={{
          scale,
          top: `calc(10vh + ${i * 16}px)`,
        }}
        className="rounded-2xl sm:rounded-3xl relative flex origin-top flex-col overflow-hidden
                   w-[90vw] max-w-[360px] h-[330px]
                   sm:max-w-[480px] sm:h-[360px] 
                   md:max-w-[620px] md:h-[400px] 
                   lg:max-w-[740px] lg:h-[430px]
                   border border-[rgba(184,199,230,0.22)] bg-[#071230] shadow-[0_30px_70px_rgba(1,4,14,0.72)] 
                   group pointer-events-auto transition-shadow duration-500 hover:shadow-[0_20px_50px_rgba(1,4,14,0.6)]"
      >
        <CardWrapper {...(wrapperProps as any)}>
          {/* Main Visual Image */}
          <img
            src={src || "/placeholder.svg"}
            alt={title}
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />

          {/* Luxury Vignette Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,10,28,0.95)] via-[rgba(4,10,28,0.35)] to-[rgba(4,10,28,0.20)] pointer-events-none" />

          {/* Top Badges */}
          <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 z-10 flex items-center gap-2">
            {type && (
              <span className="px-3 py-1 rounded-full bg-[#020617]/60 backdrop-blur-md border border-[rgba(184,199,230,0.22)] font-mono text-[9px] uppercase tracking-[0.2em] text-[#B8C7E6]">
                {type}
              </span>
            )}
            {city && (
              <span className="px-3 py-1 rounded-full bg-[#020617]/60 backdrop-blur-md border border-[rgba(184,199,230,0.22)] font-mono text-[9px] uppercase tracking-[0.2em] text-[#F4F7FF]">
                {city}
              </span>
            )}
          </div>

          {/* Bottom Editorial Content Bar */}
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 z-10 flex items-end justify-between gap-3">
            <div>
              <span className="font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.28em] text-[#B8C7E6] block mb-1">
                RESIDENCE 0{i + 1}
              </span>
              <h3 className="heading-display font-light text-xl sm:text-2xl md:text-3xl text-[#FFFFFF] tracking-tight leading-tight">
                {title}
              </h3>
              {(beds || price) && (
                <p className="font-mono text-[10px] sm:text-xs text-[#A8B8DA] mt-1">
                  {beds && <span>{beds}</span>}
                  {beds && price && <span> · </span>}
                  {price && <span className="text-[#FFFFFF] font-medium">{price}</span>}
                </p>
              )}
            </div>

            {href && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[rgba(184,199,230,0.08)] group-hover:bg-[#FFFFFF] text-[#FFFFFF] group-hover:text-[#0A1A3F] border border-[rgba(184,199,230,0.38)] group-hover:border-[#FFFFFF] font-mono text-[10px] uppercase tracking-[0.18em] transition-all duration-300 backdrop-blur-md shrink-0 shadow-lg">
                <span>View</span>
                <ArrowUpRight size={12} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
            )}
          </div>
        </CardWrapper>
      </motion.div>
    </div>
  )
}

export function ImagesScrollingAnimation({
  items,
  className,
}: {
  items?: ScrollingProjectItem[]
  className?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const projectsList = items || []

  const { scrollYProgress } = useScroll({
    target: container,
    offset: ["start start", "end end"],
  })

  if (projectsList.length === 0) {
    return (
      <div className={`relative w-full py-20 flex flex-col items-center justify-center text-center px-4 ${className || ""}`}>
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#A8B8DA]">
          Curated portfolio residences in progress
        </p>
      </div>
    )
  }

  return (
    <div
      ref={container}
      className={`relative w-full ${className || ""}`}
    >
      {projectsList.map((project, i) => {
        const targetScale = Math.max(0.72, 1 - (projectsList.length - i - 1) * 0.06)
        const range: [number, number] = [i * (0.85 / Math.max(1, projectsList.length)), 1]
        return (
          <StickyCard_001
            key={`p_${i}_${project.title}`}
            i={i}
            {...project}
            progress={scrollYProgress}
            range={range}
            targetScale={targetScale}
          />
        )
      })}
    </div>
  )
}

export { StickyCard_001 }
export default ImagesScrollingAnimation

'use client'

import React, { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface ShineBorderProps {
  children: ReactNode
  className?: string
  innerClassName?: string
  borderWidth?: number
  duration?: number
  color?: string
  radiusClassName?: string
  staticBorderClassName?: string
}

/**
 * Animated conic meteor-beam border wrapper adapted for Tailwind CSS v3.
 * Clips only the rotating beam layer so floating dropdowns inside children
 * are never clipped by overflow-hidden.
 */
export function ShineBorder({
  children,
  className,
  innerClassName,
  borderWidth = 2.5,
  duration = 4,
  color,
  radiusClassName = 'rounded-2xl',
  staticBorderClassName,
}: ShineBorderProps) {
  const beamGradient = color
    ? `conic-gradient(from 90deg, transparent 0%, transparent 55%, ${color} 100%)`
    : 'conic-gradient(from 90deg, transparent 0%, transparent 48%, #3B82F6 68%, #60A5FA 82%, #7DD3FC 93%, #E0F2FE 100%)'

  return (
    <div
      className={cn('relative', radiusClassName, className)}
      style={{ padding: `${borderWidth}px` }}
    >
      {/* Subtle static base border (behind the beam so it never dims it) */}
      <div
        className={cn(
          'absolute inset-0 pointer-events-none z-0',
          radiusClassName,
          staticBorderClassName || 'border border-[#242D42]'
        )}
        aria-hidden="true"
      />

      {/* Soft Outer Glow Layer (brighter ambient trail for dark backgrounds) */}
      <div
        className={cn(
          'absolute inset-0 overflow-hidden pointer-events-none z-[1] blur-[10px] opacity-85',
          radiusClassName
        )}
        aria-hidden="true"
      >
        <div
          className="absolute left-1/2 top-1/2 w-[250%] aspect-square animate-rotating-beam origin-center"
          style={
            {
              background: beamGradient,
              '--shine-duration': `${duration}s`,
            } as React.CSSProperties
          }
        />
      </div>

      {/* Crisp Animated Conic Beam (clipped to border radius only) */}
      <div
        className={cn(
          'absolute inset-0 overflow-hidden pointer-events-none z-[2]',
          radiusClassName
        )}
        aria-hidden="true"
      >
        <div
          className="absolute left-1/2 top-1/2 w-[250%] aspect-square animate-rotating-beam origin-center"
          style={
            {
              background: beamGradient,
              '--shine-duration': `${duration}s`,
            } as React.CSSProperties
          }
        />
      </div>

      {/* Content Layer (no overflow-hidden so dropdowns stay visible) */}
      <div
        className={cn('relative z-10 h-full', innerClassName)}
        style={{
          borderRadius: `calc(1rem - ${borderWidth}px)`,
        }}
      >
        {children}
      </div>
    </div>
  )
}

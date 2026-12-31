'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export interface PulsingBorderProps {
  /** First glow color. Defaults to snapcn primary (#1d6bff). */
  glowColorA?: string
  /** Second glow color. Defaults to #1d6bff lifted toward warm off-white (#7aa7ff). */
  glowColorB?: string
  /** Animation cycle speed multiplier. */
  speed?: number
  /** Border thickness in pixels. */
  thickness?: number
  /** Outer soft bloom opacity (0..1). */
  bloom?: number
  /** Border radius class matching the wrapped element. */
  roundedClassName?: string
  /** Light or dark mode styling. */
  mode?: 'light' | 'dark'
  className?: string
  children?: React.ReactNode
}

/**
 * Pure GPU-composited adaptation of @snapcn.dev Pulsing Border (#1d6bff primary glow)
 * without Remotion / extra WebGL shader overhead so mobile 60-120Hz stays silky smooth.
 */
export function PulsingBorder({
  glowColorA = '#1d6bff',
  glowColorB,
  speed = 0.6,
  thickness = 1.75,
  bloom = 0.38,
  roundedClassName = 'rounded-xl',
  mode = 'dark',
  className,
  children,
}: PulsingBorderProps) {
  const secondary = glowColorB ?? (mode === 'light' ? '#709efa' : '#5e95ff')
  const durationSec = Math.max(1.8, 3.6 / Math.max(0.15, speed))

  return (
    <div
      className={cn('relative isolate', roundedClassName, className)}
      style={{
        padding: `${thickness}px`,
        ['--snap-glow-a' as string]: glowColorA,
        ['--snap-glow-b' as string]: secondary,
        ['--snap-pulse-duration' as string]: `${durationSec.toFixed(2)}s`,
        ['--snap-bloom' as string]: bloom.toFixed(2),
      }}
    >
      {/* Animated pulsing outer bloom halo */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -inset-[2px] -z-10 overflow-hidden blur-[8px] snapcn-pulsing-bloom',
          roundedClassName
        )}
      >
        <div className="snapcn-pulsing-conic absolute -inset-[120%]" />
      </div>

      {/* Crisp orbiting conic-gradient border ring */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 -z-10 overflow-hidden',
          roundedClassName
        )}
      >
        <div className="snapcn-pulsing-conic absolute -inset-[120%]" />
      </div>

      {children}
    </div>
  )
}

export default PulsingBorder

'use client'

import React, { type ReactNode } from 'react'

interface GlowingShadowProps {
  children: ReactNode
  className?: string
  innerClassName?: string
  borderWidth?: number
  borderRadius?: number
}

/**
 * Animated hue-rotating glowing border wrapper adapted from GlowingShadow
 * for flexible chat panels and floating pill buttons.
 */
export function GlowingShadow({
  children,
  className = '',
  innerClassName = '',
  borderWidth = 2,
  borderRadius = 20,
}: GlowingShadowProps) {
  return (
    <>
      <style jsx>{`
        @property --apex-hue {
          syntax: '<number>';
          inherits: true;
          initial-value: 0;
        }
        @property --apex-angle {
          syntax: '<angle>';
          inherits: true;
          initial-value: 0deg;
        }

        .apex-glow-shell {
          position: relative;
          border-radius: ${borderRadius}px;
          padding: ${borderWidth}px;
          background: conic-gradient(
            from var(--apex-angle),
            hsl(calc(var(--apex-hue) * 1deg) 90% 62%),
            hsl(calc((var(--apex-hue) + 90) * 1deg) 90% 58%),
            hsl(calc((var(--apex-hue) + 180) * 1deg) 85% 60%),
            hsl(calc((var(--apex-hue) + 270) * 1deg) 90% 58%),
            hsl(calc(var(--apex-hue) * 1deg) 90% 62%)
          );
          animation: apex-glow-spin 5s linear infinite, apex-glow-hue 8s linear infinite;
        }

        .apex-glow-shell::before {
          content: '';
          position: absolute;
          inset: -2px;
          border-radius: ${borderRadius + 2}px;
          background: inherit;
          filter: blur(14px);
          opacity: 0.35;
          z-index: -1;
          pointer-events: none;
        }

        .apex-glow-inner {
          position: relative;
          border-radius: ${Math.max(4, borderRadius - borderWidth)}px;
          overflow: hidden;
          background: #ffffff;
          z-index: 1;
        }

        @keyframes apex-glow-spin {
          from {
            --apex-angle: 0deg;
          }
          to {
            --apex-angle: 360deg;
          }
        }

        @keyframes apex-glow-hue {
          from {
            --apex-hue: 0;
          }
          to {
            --apex-hue: 360;
          }
        }
      `}</style>

      <div className={`apex-glow-shell ${className}`}>
        <div className={`apex-glow-inner ${innerClassName}`}>{children}</div>
      </div>
    </>
  )
}

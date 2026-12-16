'use client'

import React from 'react'

/**
 * Renders the official Apex Pacific Holdings icon logo (/apex-logo-icon.png).
 */
export function ApexAiLogoIcon({
  size = 16,
  className = '',
}: {
  size?: number
  className?: string
}) {
  return (
    <img
      src="/apex-logo-icon.png"
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`object-contain shrink-0 ${className}`}
      aria-hidden="true"
    />
  )
}

/**
 * Single source of truth for the Apex AI button across both Admin & Agent portals:
 * Glowing 4-color gradient (#3186FF, #00B95C, #FFE432, #FC413D) with #202124 text.
 */
export const APEX_AI_BUTTON_STYLE: React.CSSProperties = {
  backgroundColor: '#ffffff',
  backgroundImage:
    'linear-gradient(135deg, rgba(49,134,255,0.42) 0%, rgba(0,185,92,0.38) 35%, rgba(255,228,50,0.46) 70%, rgba(252,65,61,0.40) 100%)',
  borderColor: 'rgba(49,134,255,0.58)',
  color: '#202124',
}

export const APEX_AI_BUTTON_CLASS =
  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-[0_2px_14px_rgba(49,134,255,0.28),0_2px_12px_rgba(0,185,92,0.20)] transition hover:brightness-95 hover:shadow-[0_3px_18px_rgba(49,134,255,0.38),0_3px_16px_rgba(252,65,61,0.28)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer'

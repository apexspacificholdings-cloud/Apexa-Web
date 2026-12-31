'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  detectInitialPerformanceProfile,
  getConfigForTier,
  stepDownTier,
  type PerformanceConfig,
  type PerformanceTier,
} from '@/lib/performanceProfile'

const defaultProfile = getConfigForTier('balanced', {
  reducedMotion: false,
  saveData: false,
  cores: null,
  memoryGb: null,
})

const PerformanceContext = createContext<PerformanceConfig>(defaultProfile)

export function PerformanceProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<PerformanceConfig>(defaultProfile)

  useEffect(() => {
    const initial = detectInitialPerformanceProfile()
    setProfile(initial)
    document.documentElement.dataset.perfTier = initial.tier

    // Listen for live reduced-motion preference changes
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e: MediaQueryListEvent) => {
      const next = e.matches
        ? getConfigForTier('low', {
            reducedMotion: true,
            saveData: initial.saveData,
            cores: initial.cores,
            memoryGb: initial.memoryGb,
          })
        : detectInitialPerformanceProfile()
      setProfile(next)
      document.documentElement.dataset.perfTier = next.tier
    }
    mq.addEventListener('change', onMqChange)

    // Lightweight one-shot runtime FPS probe after initial settle:
    // If sustained frame time exceeds ~38ms (<26 FPS) while tab is visible, step down once.
    let active = true
    let rafId = 0
    let startTimer = 0
    let downgradeCount = 0

    const runProbe = () => {
      if (!active || document.hidden || initial.tier === 'low') return
      let frames = 0
      let totalMs = 0
      let last = performance.now()

      const tick = (now: number) => {
        if (!active || document.hidden) return
        const dt = now - last
        last = now
        // Ignore tab-switch spikes (>250ms)
        if (dt > 0 && dt < 250) {
          totalMs += dt
          frames += 1
        }
        if (frames < 45) {
          rafId = requestAnimationFrame(tick)
          return
        }
        const avgMs = totalMs / frames
        if (avgMs > 38 && downgradeCount < 1) {
          downgradeCount += 1
          setProfile((prev) => {
            const nextTier: PerformanceTier = stepDownTier(prev.tier)
            if (nextTier === prev.tier) return prev
            document.documentElement.dataset.perfTier = nextTier
            return getConfigForTier(nextTier, {
              reducedMotion: prev.reducedMotion,
              saveData: prev.saveData,
              cores: prev.cores,
              memoryGb: prev.memoryGb,
            })
          })
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    startTimer = window.setTimeout(runProbe, 2600)

    return () => {
      active = false
      mq.removeEventListener('change', onMqChange)
      window.clearTimeout(startTimer)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <PerformanceContext.Provider value={profile}>
      {children}
    </PerformanceContext.Provider>
  )
}

export function usePerformanceProfile(): PerformanceConfig {
  return useContext(PerformanceContext)
}

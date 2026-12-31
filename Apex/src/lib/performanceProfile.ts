export type PerformanceTier = 'high' | 'balanced' | 'low'

export interface PerformanceConfig {
  tier: PerformanceTier
  reducedMotion: boolean
  saveData: boolean
  cores: number | null
  memoryGb: number | null
  /** Maximum WebGL device pixel ratio */
  maxDpr: number
  /** Globe procedural canvas texture width (height is half) */
  globeTextureWidth: 2048 | 1024
  /** Procedural Environment lightformer cubemap resolution */
  envResolution: 256 | 128
  /** SphereGeometry radial segments */
  globeSegments: [number, number]
  /** Fresnel rim SphereGeometry segments */
  rimSegments: [number, number]
  /** OrbitRing3D ellipse segments */
  ringSegments: number
  /** Which videos may preload beyond the active step */
  videoPreloadMode: 'adjacent' | 'active-only'
  /** Allow ambient auto-rotation on 3D carousel when visible */
  allowCarouselAutoRotate: boolean
  /** Mobile GSAP ScrollTrigger scrub damping (seconds) */
  mobileScrub: number
}

const HIGH_CONFIG: Omit<PerformanceConfig, 'tier' | 'reducedMotion' | 'saveData' | 'cores' | 'memoryGb'> = {
  maxDpr: 2,
  globeTextureWidth: 2048,
  envResolution: 256,
  globeSegments: [72, 56],
  rimSegments: [56, 40],
  ringSegments: 160,
  videoPreloadMode: 'adjacent',
  allowCarouselAutoRotate: true,
  mobileScrub: 0.14,
}

const BALANCED_CONFIG: Omit<PerformanceConfig, 'tier' | 'reducedMotion' | 'saveData' | 'cores' | 'memoryGb'> = {
  maxDpr: 1.75,
  globeTextureWidth: 2048,
  envResolution: 256,
  globeSegments: [64, 48],
  rimSegments: [48, 36],
  ringSegments: 128,
  videoPreloadMode: 'adjacent',
  allowCarouselAutoRotate: true,
  mobileScrub: 0.18,
}

const LOW_CONFIG: Omit<PerformanceConfig, 'tier' | 'reducedMotion' | 'saveData' | 'cores' | 'memoryGb'> = {
  maxDpr: 1.25,
  globeTextureWidth: 1024,
  envResolution: 128,
  globeSegments: [48, 36],
  rimSegments: [36, 24],
  ringSegments: 96,
  videoPreloadMode: 'active-only',
  allowCarouselAutoRotate: false,
  mobileScrub: 0.08,
}

export function getConfigForTier(
  tier: PerformanceTier,
  meta: { reducedMotion: boolean; saveData: boolean; cores: number | null; memoryGb: number | null }
): PerformanceConfig {
  const base =
    tier === 'high' ? HIGH_CONFIG : tier === 'balanced' ? BALANCED_CONFIG : LOW_CONFIG
  return {
    tier,
    ...meta,
    ...base,
  }
}

interface NetworkInformationLike {
  saveData?: boolean
  effectiveType?: string
}

interface NavigatorPerfLike extends Navigator {
  deviceMemory?: number
  connection?: NetworkInformationLike
}

/**
 * Classifies actual device capability using hardware hints, memory, network saver,
 * and reduced-motion preferences — never screen width alone.
 */
export function detectInitialPerformanceProfile(): PerformanceConfig {
  if (typeof window === 'undefined') {
    return getConfigForTier('balanced', {
      reducedMotion: false,
      saveData: false,
      cores: null,
      memoryGb: null,
    })
  }

  const nav = navigator as NavigatorPerfLike
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null
  const memoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null
  const saveData = Boolean(nav.connection?.saveData)
  const effectiveType = nav.connection?.effectiveType ?? ''
  const isSlowNetwork = effectiveType === 'slow-2g' || effectiveType === '2g'
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  const meta = { reducedMotion, saveData, cores, memoryGb }

  // Honour accessibility & explicit data-saver immediately
  if (reducedMotion || saveData || isSlowNetwork) {
    return getConfigForTier('low', meta)
  }

  // Constrained hardware: <=2 CPU cores or <=2 GB RAM
  if ((cores !== null && cores <= 2) || (memoryGb !== null && memoryGb <= 2)) {
    return getConfigForTier('low', meta)
  }

  // Flagship desktop/mobile hardware: >=8 cores and (>=6 GB RAM or unknown on iOS/Safari)
  const isHighCores = cores !== null && cores >= 8
  const isHighMemory = memoryGb === null || memoryGb >= 6
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false

  if (isHighCores && isHighMemory && !isCoarsePointer) {
    return getConfigForTier('high', meta)
  }

  // Modern flagship phones (iPhone/Samsung S/Pixel Pro) report 6+ cores or unknown memory
  if (isCoarsePointer && cores !== null && cores >= 6 && (memoryGb === null || memoryGb >= 6)) {
    return getConfigForTier('high', meta)
  }

  // Mid-range & standard devices: sharp visuals with balanced overhead
  if ((cores !== null && cores >= 4) || (memoryGb !== null && memoryGb >= 4)) {
    return getConfigForTier('balanced', meta)
  }

  // Unknown hardware defaults safely to balanced so luxury quality is preserved
  return getConfigForTier('balanced', meta)
}

export function stepDownTier(tier: PerformanceTier): PerformanceTier {
  if (tier === 'high') return 'balanced'
  return 'low'
}

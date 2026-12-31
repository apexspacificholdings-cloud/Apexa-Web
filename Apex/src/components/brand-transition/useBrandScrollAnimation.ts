export type BrandAnimationStage = 1 | 2 | 3 | 4 | 5 | 6

export interface BrandScrollState {
  /** Normalized progress across the hero 3D transition [0..1] */
  progress: number
  /** Active semantic stage (1..6) */
  stage: BrandAnimationStage

  /** Backdrop tint opacity behind the 3D composition */
  backdropOpacity: number

  /** Globe3D transforms */
  globeOpacity: number
  globeScale: number
  globeRotationY: number
  globeRotationX: number
  globePositionX: number
  globePositionY: number
  globePositionZ: number

  /** OrbitRing3D transforms */
  ringOpacity: number
  ringScale: number
  ringSpin: number
  ringTiltX: number
  ringTiltZ: number
  ringPositionX: number
  ringPositionY: number
  ringPositionZ: number

  /** ApexLetterA3D transforms */
  letterOpacity: number
  letterScale: number
  letterPositionX: number
  letterPositionY: number
  letterPositionZ: number
  letterRotationY: number

  /** Camera transforms */
  cameraZ: number
  cameraY: number
  cameraFov: number

  /** Circular aperture reveal of next section (0..1) */
  revealProgress: number
  /** Overall 3D scene opacity */
  sceneOpacity: number
  /** Whether the scene should actively render */
  isActive: boolean
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function easeOutCubic(t: number): number {
  const c = clamp01(t)
  return 1 - Math.pow(1 - c, 3)
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t)
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * Computes the complete, strictly reversible 6-stage state from normalized scroll progress [0..1].
 *
 * Layering matches the official Apex Pacific Holdings logo:
 * - Globe sits slightly RIGHT and behind the Apex A (z = -0.32)
 * - Apex A sits IN FRONT of the left side of the globe (z = +0.72) so its bold gold right blade overlaps the globe
 * - Orbital ring wraps cleanly AROUND BOTH with its wide axis locked horizontally so it NEVER intersects the A:
 *   - Front lower sweep clears z ≈ +1.70 (well in front of the A)
 *   - Back upper sweep clears z ≈ -1.02 (well behind the globe)
 *
 * Stage 1 (0.00 - 0.14): Globe Emergence
 * Stage 2 (0.14 - 0.28): Golden Orbit
 * Stage 3 (0.28 - 0.44): Apex Identity Reveal (A emerges cleanly IN FRONT of the globe)
 * Stage 4 (0.44 - 0.66): Unhurried Logo Admire Hold & Cinematic Camera Approach
 * Stage 5 (0.66 - 0.94): Smooth, Stately Orbital Expansion Transition
 * Stage 6 (0.94 - 1.00): Next Section Reveal
 */
export function computeBrandScrollState(
  rawProgress: number,
  isMobile: boolean,
  viewportWidth?: number
): BrandScrollState {
  const p = clamp01(rawProgress)

  let stage: BrandAnimationStage = 1
  if (p >= 0.94) stage = 6
  else if (p >= 0.66) stage = 5
  else if (p >= 0.44) stage = 4
  else if (p >= 0.28) stage = 3
  else if (p >= 0.14) stage = 2
  else stage = 1

  // Stage 1: Globe Emergence (0.00 -> 0.14)
  const s1In = smoothstep(0.0, 0.14, p)
  // Stage 2: Golden Orbit (0.12 -> 0.28)
  const s2In = smoothstep(0.12, 0.28, p)
  // Stage 3: Apex Identity Reveal (0.24 -> 0.44)
  const s3In = smoothstep(0.24, 0.44, p)
  // Stage 4: Generous Camera Approach & Admire Hold (0.44 -> 0.66)
  const s4 = easeInOutCubic(clamp01((p - 0.44) / 0.22))
  // Stage 5: Smooth, stately Orbital Expansion Transition (0.66 -> 0.94) — no abrupt snap!
  const s5 = clamp01((p - 0.66) / 0.28)
  const s5Smooth = easeInOutCubic(s5)
  const s5Power = Math.pow(s5, 2.2)
  // Stage 6: Fade out completely (0.90 -> 1.00)
  const s6Out = 1 - smoothstep(0.90, 0.996, p)

  // Backdrop deepens quickly so gold & navy read with luxury contrast
  const backdropOpacity = smoothstep(0.005, 0.10, p) * s6Out
  const sceneOpacity = smoothstep(0.004, 0.05, p) * s6Out

  // Fluid scaling for 320px–430px phones so the globe, A, and orbit ring never clip at the edges
  const mobileWidthFactor =
    isMobile && viewportWidth && viewportWidth > 0
      ? Math.min(1.0, Math.max(0.76, viewportWidth / 390))
      : 1.0
  const mobileScale = isMobile ? 0.56 * mobileWidthFactor : 1.0

  // ── Globe3D (sits BEHIND the Apex A, slightly right of center) ────────────
  // Fades cleanly out earlier in Stage 5 to avoid heavy transparent overdraw while next section reveals
  const globeOpacity = s1In * (1 - smoothstep(0.68, 0.84, p))
  const globeBaseScale = lerp(0.50, 0.98, easeOutCubic(s1In))
  const globeExpandScale = lerp(1.0, isMobile ? 1.24 : 1.38, s5Smooth)
  const globeScale = globeBaseScale * globeExpandScale * mobileScale
  // Gentle rotation centered around 0 so Asia-Pacific / Malaysia / Australia stay prominent during Stages 3–4
  const globeRotationY = lerp(-0.34, 0.22, p)
  const globeRotationX = lerp(0.14, 0.06, s3In)
  const globePositionX = lerp(0.0, 0.42, s3In) * mobileScale
  const globePositionY = lerp(-0.04, 0.04, s3In)
  const globePositionZ = lerp(-0.35, -0.32, s3In)

  // ── ApexLetterA3D (sits IN FRONT of the globe, cutting cleanly across it) ─
  const letterOpacity = s3In * (1 - smoothstep(0.67, 0.83, p))
  const letterScale = lerp(0.78, 1.0, easeOutCubic(s3In)) * lerp(1.0, isMobile ? 1.18 : 1.24, s5Smooth) * mobileScale
  const letterPositionX = lerp(-0.56, -0.38, easeOutCubic(s3In)) * mobileScale
  const letterPositionY = lerp(-0.36, -0.06, easeOutCubic(s3In))
  const letterPositionZ = lerp(0.36, 0.72, easeOutCubic(s3In))
  const letterRotationY = lerp(-0.16, 0.05, smoothstep(0.28, 0.64, p))

  // ── OrbitRing3D (wide axis stays horizontal so it NEVER clips into the A) ─
  const ringOpacity = s2In * (1 - smoothstep(0.84, 0.96, p))
  const ringEnterScale = lerp(0.68, 1.0, easeOutCubic(s2In))
  // Capped expansion scale on mobile (4.4x) still clears the viewport edge with far less GPU overdraw
  const ringExpandScale = 1 + s5Power * (isMobile ? 4.4 : 10.5)
  const ringScale = ringEnterScale * ringExpandScale * mobileScale
  // Subtle stately orbital sway instead of spinning the narrow ellipse axis into the A
  const ringSpin = lerp(-0.08, 0.08, easeInOutCubic(p))
  // Negative X brings the lower front arc way IN FRONT of both the A & globe;
  // Positive Z tilts the ring cleanly from BOTTOM-LEFT to TOP-RIGHT matching the official logo!
  const ringTiltX = lerp(-1.20, -0.06, s5Smooth)
  const ringTiltZ = lerp(0.28, 0.02, s5Smooth)
  const ringPositionX = lerp(0.0, 0.04, s3In) * (1 - s5Smooth)
  const ringPositionY = lerp(0.0, -0.02, s3In) * (1 - s5Smooth)
  // Forward z=+0.34 guarantees the lower arc clears the front A with generous breathing room
  const ringPositionZ = lerp(0.24, 0.34, s3In)

  // ── Camera ────────────────────────────────────────────────────────────────
  const baseCamZ = isMobile ? 7.9 : 5.85
  const approachCamZ = isMobile ? 6.2 : 4.45
  const exitCamZ = isMobile ? 4.4 : 3.15
  const cameraZ = lerp(lerp(baseCamZ, approachCamZ, s4), exitCamZ, s5Smooth)
  const cameraY = lerp(0.12, 0.02, s4)
  const cameraFov = lerp(38, 34, s4)

  // ── Reveal aperture of Layer 1 ────────────────────────────────────────────
  const revealProgress = smoothstep(0.68, 0.96, p)

  return {
    progress: p,
    stage,
    backdropOpacity,
    globeOpacity,
    globeScale,
    globeRotationY,
    globeRotationX,
    globePositionX,
    globePositionY,
    globePositionZ,
    ringOpacity,
    ringScale,
    ringSpin,
    ringTiltX,
    ringTiltZ,
    ringPositionX,
    ringPositionY,
    ringPositionZ,
    letterOpacity,
    letterScale,
    letterPositionX,
    letterPositionY,
    letterPositionZ,
    letterRotationY,
    cameraZ,
    cameraY,
    cameraFov,
    revealProgress,
    sceneOpacity,
    isActive: p > 0.002 && p < 0.998,
  }
}

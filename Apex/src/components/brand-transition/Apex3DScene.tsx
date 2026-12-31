'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { BrandLighting } from './BrandLighting'
import { Globe3D, type GlobeHandle } from './Globe3D'
import { OrbitRing3D, type OrbitRingHandle } from './OrbitRing3D'
import { ApexLetterA3D, type ApexLetterAHandle } from './ApexLetterA3D'
import { computeBrandScrollState } from './useBrandScrollAnimation'
import type { PerformanceConfig } from '@/lib/performanceProfile'

interface BrandSceneContentProps {
  progressRef: React.MutableRefObject<number>
  /** Optional ref holding overall scroll progress [0..1] to detect intentional fast skips beyond Launch 1 */
  skipRef?: React.MutableRefObject<boolean>
  isMobile: boolean
  viewportWidth: number
  perfProfile: PerformanceConfig
  onStateSync?: (backdropOpacity: number, sceneOpacity: number, revealProgress: number, ringOpacity: number, cinematicProgress: number) => void
}

function BrandSceneContent({
  progressRef,
  skipRef,
  isMobile,
  viewportWidth,
  perfProfile,
  onStateSync,
}: BrandSceneContentProps) {
  const { camera } = useThree()
  const globeRef = useRef<GlobeHandle>(null)
  const ringRef = useRef<OrbitRingHandle>(null)
  const letterRef = useRef<ApexLetterAHandle>(null)
  const lastSyncRef = useRef({ backdrop: -1, scene: -1, reveal: -1, ring: -1, progress: -1 })
  const smoothProgressRef = useRef(0)
  const skipAccelRef = useRef(0)

  useFrame((state, delta) => {
    // Clamp delta so tab switches never cause sudden jumps; strictly time-based for 60/90/120/144Hz
    const dt = Math.min(delta, 0.05)
    const target = progressRef.current
    const current = smoothProgressRef.current
    const diff = target - current

    if (skipRef?.current && target >= 0.999) {
      // Intentional anchor jump (e.g. clicking nav link to Collection/Contact): complete immediately
      smoothProgressRef.current = 1.0
      skipAccelRef.current = 0
    } else if (Math.abs(diff) < 0.0005) {
      smoothProgressRef.current = target
      skipAccelRef.current = 0
    } else if (diff > 0) {
      // Time-controlled forward playback caps (progress units / second):
      // Guarantees the globe + ring + A + admire hold ALWAYS get ~3.0s minimum presentation
      // even if a user flicks straight from top to bottom in 0.1s!
      let maxForwardRate: number
      if (current < 0.14) {
        // Stage 1: Globe Emergence (~0.41s)
        maxForwardRate = 0.34
      } else if (current < 0.44) {
        // Stages 2-3: Golden Orbit + Apex A Reveal (~0.97s)
        maxForwardRate = 0.31
      } else if (current < 0.66) {
        // Stage 4: Admire Hold — unhurried appreciation of complete logo (~0.92s)
        maxForwardRate = 0.24
      } else {
        // Stages 5-6: Smooth Orbital Expansion & Reveal (~0.71s)
        maxForwardRate = 0.48
      }

      // If the user keeps holding scroll far past the hero for >0.65s, gently accelerate
      // so they are never trapped inside the globe sequence.
      if (target >= 0.999 && diff > 0.05) {
        skipAccelRef.current = Math.min(2.0, skipAccelRef.current + dt)
      } else {
        skipAccelRef.current = 0
      }
      if (skipAccelRef.current > 0.65 && diff > 0.35) {
        maxForwardRate *= 1.85
      }

      // Slow scrolling tracks naturally; fast scrolling is smoothly clamped to maxForwardRate
      const desiredStep = diff * (1 - Math.exp(-dt * (isMobile ? 10.5 : 8.5)))
      const maxStep = maxForwardRate * dt
      smoothProgressRef.current = current + Math.min(desiredStep, maxStep)
    } else {
      // Reverse scrolling: crisp, continuous replay back to hero without snapping
      skipAccelRef.current = 0
      const desiredStep = diff * (1 - Math.exp(-dt * 10.0))
      const maxReverseStep = -0.82 * dt
      smoothProgressRef.current = current + Math.max(desiredStep, maxReverseStep)
    }

    const s = computeBrandScrollState(smoothProgressRef.current, isMobile, viewportWidth)
    const elapsed = state.clock.getElapsedTime()
    // Extremely restrained luxury idle micro-drift when visible
    const idleSpin = s.isActive ? elapsed * 0.065 : 0
    // Gentle orbital breathing sway (±0.028 rad) keeps the ring alive without ever intersecting the A
    const idleRingTiltSway = s.isActive ? Math.sin(elapsed * 0.65) * 0.028 : 0

    // Update Camera
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.position.set(0, s.cameraY, s.cameraZ)
      if (Math.abs(camera.fov - s.cameraFov) > 0.02) {
        camera.fov = s.cameraFov
        camera.updateProjectionMatrix()
      }
      camera.lookAt(0, 0, 0)
    }

    // Update Globe3D
    const globe = globeRef.current
    if (globe?.group) {
      globe.group.visible = s.globeOpacity > 0.004
      globe.group.position.set(s.globePositionX, s.globePositionY, s.globePositionZ)
      globe.group.scale.setScalar(s.globeScale)
      globe.group.rotation.set(s.globeRotationX, s.globeRotationY + idleSpin, 0)
      if (globe.surfaceMat) {
        globe.surfaceMat.opacity = s.globeOpacity
        globe.surfaceMat.depthWrite = s.globeOpacity > 0.55
      }
      if (globe.rimMat) {
        globe.rimMat.uniforms.uOpacity.value = s.globeOpacity
      }
    }

    // Update OrbitRing3D
    // Order 'ZYX' applies X-tilt first (-1.20 brings the LOWER arc IN FRONT of the A & globe),
    // then Z-tilt last (+0.30 lifts the right side UP and lowers the left side: bottom-left -> top-right).
    const ring = ringRef.current
    if (ring?.group) {
      ring.group.visible = s.ringOpacity > 0.004
      ring.group.position.set(s.ringPositionX, s.ringPositionY, s.ringPositionZ)
      ring.group.scale.setScalar(s.ringScale)
      if (ring.tiltGroup) {
        ring.tiltGroup.rotation.order = 'ZYX'
        ring.tiltGroup.rotation.set(s.ringTiltX + idleRingTiltSway * 0.5, 0, s.ringTiltZ + idleRingTiltSway)
      }
      if (ring.spinGroup) {
        ring.spinGroup.rotation.set(0, 0, s.ringSpin)
      }
      if (ring.primaryMat) {
        ring.primaryMat.opacity = s.ringOpacity
        ring.primaryMat.depthWrite = s.ringOpacity > 0.45
      }
      if (ring.accentMat) {
        ring.accentMat.opacity = s.ringOpacity * 0.72
      }
    }

    // Update ApexLetterA3D
    const letter = letterRef.current
    if (letter?.group) {
      letter.group.visible = s.letterOpacity > 0.004
      letter.group.position.set(s.letterPositionX, s.letterPositionY, s.letterPositionZ)
      letter.group.scale.setScalar(s.letterScale)
      letter.group.rotation.set(0.04, s.letterRotationY, 0)
      if (letter.navyMat) {
        letter.navyMat.opacity = s.letterOpacity
        letter.navyMat.depthWrite = s.letterOpacity > 0.5
      }
      if (letter.goldMat) {
        letter.goldMat.opacity = s.letterOpacity
        letter.goldMat.depthWrite = s.letterOpacity > 0.5
      }
      if (letter.silverMat) {
        letter.silverMat.opacity = s.letterOpacity
        letter.silverMat.depthWrite = s.letterOpacity > 0.5
      }
      letter.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material
          if (mat instanceof THREE.MeshStandardMaterial && mat.userData?.isNavyInlay) {
            mat.opacity = s.letterOpacity
            mat.depthWrite = s.letterOpacity > 0.5
          }
        }
      })
    }

    // Sync lightweight DOM overlays without React re-renders
    if (onStateSync) {
      const last = lastSyncRef.current
      if (
        Math.abs(last.backdrop - s.backdropOpacity) > 0.003 ||
        Math.abs(last.scene - s.sceneOpacity) > 0.003 ||
        Math.abs(last.reveal - s.revealProgress) > 0.002 ||
        Math.abs(last.ring - s.ringOpacity) > 0.003 ||
        Math.abs(last.progress - s.progress) > 0.003
      ) {
        last.backdrop = s.backdropOpacity
        last.scene = s.sceneOpacity
        last.reveal = s.revealProgress
        last.ring = s.ringOpacity
        last.progress = s.progress
        onStateSync(s.backdropOpacity, s.sceneOpacity, s.revealProgress, s.ringOpacity, s.progress)
      }
    }
  })

  return (
    <>
      <BrandLighting isMobile={isMobile} envResolution={perfProfile.envResolution} />
      <ApexLetterA3D ref={letterRef} isMobile={isMobile} />
      <Globe3D
        ref={globeRef}
        isMobile={isMobile}
        textureWidth={perfProfile.globeTextureWidth}
        globeSegments={perfProfile.globeSegments}
        rimSegments={perfProfile.rimSegments}
      />
      <OrbitRing3D ref={ringRef} isMobile={isMobile} segmentsOverride={perfProfile.ringSegments} />
    </>
  )
}

export interface Apex3DSceneProps {
  progressRef: React.MutableRefObject<number>
  skipRef?: React.MutableRefObject<boolean>
  isMobile: boolean
  viewportWidth: number
  isVisible: boolean
  perfProfile: PerformanceConfig
  onContextLost?: () => void
  onStateSync?: (backdropOpacity: number, sceneOpacity: number, revealProgress: number, ringOpacity: number, cinematicProgress: number) => void
}

export function Apex3DScene({
  progressRef,
  skipRef,
  isMobile,
  viewportWidth,
  isVisible,
  perfProfile,
  onContextLost,
  onStateSync,
}: Apex3DSceneProps) {
  const [ready, setReady] = useState(false)
  const canvasElRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const el = canvasElRef.current
    if (!el) return
    const handleLost = (e: Event) => {
      e.preventDefault()
      onContextLost?.()
    }
    el.addEventListener('webglcontextlost', handleLost, false)
    return () => {
      el.removeEventListener('webglcontextlost', handleLost, false)
    }
  }, [ready, onContextLost])

  return (
    <Canvas
      dpr={[1, perfProfile.maxDpr]}
      frameloop={isVisible ? 'always' : 'demand'}
      camera={{ position: [0, 0.14, isMobile ? 6.6 : 5.4], fov: 38, near: 0.1, far: 100 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: perfProfile.tier === 'low' ? 'default' : 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0)
        canvasElRef.current = gl.domElement
        setReady(true)
      }}
      style={{
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    >
      <BrandSceneContent
        progressRef={progressRef}
        skipRef={skipRef}
        isMobile={isMobile}
        viewportWidth={viewportWidth}
        perfProfile={perfProfile}
        onStateSync={onStateSync}
      />
    </Canvas>
  )
}

export default Apex3DScene

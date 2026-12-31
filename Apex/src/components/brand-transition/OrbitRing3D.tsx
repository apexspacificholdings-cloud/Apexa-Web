'use client'

import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

interface OrbitRing3DProps {
  isMobile: boolean
  segmentsOverride?: number
}

export interface OrbitRingHandle {
  group: THREE.Group | null
  tiltGroup: THREE.Group | null
  spinGroup: THREE.Group | null
  primaryMat: THREE.MeshStandardMaterial | null
  accentMat: THREE.MeshStandardMaterial | null
}

/**
 * Generates a custom closed elliptical ribbon ring with a refined chamfered cross-section
 * matching the beveled champagne-gold orbital ring of the Apex Pacific Holdings emblem.
 */
function createEllipticalBandGeometry(
  radiusX: number,
  radiusY: number,
  halfWidth: number,
  halfThickness: number,
  segments: number
): THREE.BufferGeometry {
  // 8-point chamfered jewelry band cross-section (in radial r, height z)
  const bevel = 0.28
  const profile: Array<[number, number]> = [
    [-halfWidth, -halfThickness * (1 - bevel)],
    [-halfWidth * (1 - bevel * 0.45), -halfThickness],
    [halfWidth * (1 - bevel * 0.45), -halfThickness],
    [halfWidth, -halfThickness * (1 - bevel)],
    [halfWidth, halfThickness * (1 - bevel)],
    [halfWidth * (1 - bevel * 0.45), halfThickness],
    [-halfWidth * (1 - bevel * 0.45), halfThickness],
    [-halfWidth, halfThickness * (1 - bevel)],
  ]

  const pCount = profile.length
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    const theta = u * Math.PI * 2
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)

    // Outward normal on ellipse in XY plane
    const nxRaw = cos / radiusX
    const nyRaw = sin / radiusY
    const nLen = Math.hypot(nxRaw, nyRaw) || 1
    const nx = nxRaw / nLen
    const ny = nyRaw / nLen

    const cx = radiusX * cos
    const cy = radiusY * sin

    // Subtle organic thickness modulation matching a calligraphic orbital sweep
    const taper = 0.72 + 0.34 * Math.sin(theta - 0.55)

    for (let j = 0; j < pCount; j++) {
      const [pr, pz] = profile[j]
      const x = cx + nx * (pr * taper)
      const y = cy + ny * (pr * taper)
      const z = pz * (0.85 + 0.22 * Math.sin(theta + 0.3))
      positions.push(x, y, z)
      uvs.push(u * 4, j / pCount)
    }
  }

  for (let i = 0; i < segments; i++) {
    const aBase = i * pCount
    const bBase = (i + 1) * pCount
    for (let j = 0; j < pCount; j++) {
      const jNext = (j + 1) % pCount
      const a = aBase + j
      const b = aBase + jNext
      const c = bBase + jNext
      const d = bBase + j
      indices.push(a, b, c)
      indices.push(a, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export const OrbitRing3D = React.forwardRef<OrbitRingHandle, OrbitRing3DProps>(
  function OrbitRing3D({ isMobile, segmentsOverride }, ref) {
    const groupRef = useRef<THREE.Group>(null)
    const tiltGroupRef = useRef<THREE.Group>(null)
    const spinGroupRef = useRef<THREE.Group>(null)
    const primaryMatRef = useRef<THREE.MeshStandardMaterial>(null)
    const accentMatRef = useRef<THREE.MeshStandardMaterial>(null)

    const segments = segmentsOverride ?? (isMobile ? 128 : 160)

    const primaryGeo = useMemo(
      () => createEllipticalBandGeometry(2.18, 1.46, 0.068, 0.032, segments),
      [segments]
    )

    const innerAccentGeo = useMemo(
      () => createEllipticalBandGeometry(2.06, 1.37, 0.016, 0.012, segments),
      [segments]
    )

    React.useImperativeHandle(ref, () => ({
      get group() {
        return groupRef.current
      },
      get tiltGroup() {
        return tiltGroupRef.current
      },
      get spinGroup() {
        return spinGroupRef.current
      },
      get primaryMat() {
        return primaryMatRef.current
      },
      get accentMat() {
        return accentMatRef.current
      },
    }))

    useEffect(() => {
      return () => {
        primaryGeo.dispose()
        innerAccentGeo.dispose()
      }
    }, [primaryGeo, innerAccentGeo])

    // Nested groups separate diagonal screen-space tilt (outer Z -> inner X) from in-plane spin
    // so the ring sweeps cleanly bottom-left -> top-right with the front arc crossing BELOW center.
    return (
      <group ref={groupRef}>
        <group ref={tiltGroupRef}>
          <group ref={spinGroupRef}>
            {/* Primary champagne-gold sculpted beveled orbital band */}
            <mesh geometry={primaryGeo}>
              <meshStandardMaterial
                ref={primaryMatRef}
                color="#d1aa62"
                metalness={0.94}
                roughness={0.21}
                envMapIntensity={1.55}
                transparent
                opacity={0}
              />
            </mesh>

            {/* Secondary delicate warm-ivory/gold accent hairline */}
            <mesh geometry={innerAccentGeo}>
              <meshStandardMaterial
                ref={accentMatRef}
                color="#ede1c4"
                metalness={0.92}
                roughness={0.24}
                envMapIntensity={1.4}
                transparent
                opacity={0}
              />
            </mesh>
          </group>
        </group>
      </group>
    )
  }
)

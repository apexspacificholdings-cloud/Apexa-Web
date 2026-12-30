'use client'

import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

interface ApexLetterA3DProps {
  isMobile: boolean
}

export interface ApexLetterAHandle {
  group: THREE.Group | null
  navyMat: THREE.MeshStandardMaterial | null
  goldMat: THREE.MeshStandardMaterial | null
  silverMat: THREE.MeshStandardMaterial | null
}

/**
 * Faithful 3D sculptural reconstruction of the Apex Pacific Holdings emblem letter "A":
 * Matches the official logo geometry:
 * - Positioned IN FRONT of the globe so the bold gold right blade cuts cleanly over the globe
 * - Deep midnight navy structural left leg with flared curved serif base
 * - Thick beveled champagne-gold apex peak & sweeping right diagonal blade
 * - Brushed metallic silver curved crossbar arch flowing from mid-left down to the right serif foot
 */
function buildLeftNavyLeg(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(-1.26, -0.96)
  s.quadraticCurveTo(-0.96, -0.82, -0.76, -0.40)
  s.lineTo(-0.08, 1.10)
  s.lineTo(0.08, 1.00)
  s.lineTo(-0.50, -0.40)
  s.quadraticCurveTo(-0.62, -0.78, -0.36, -0.96)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 32,
  })
  geo.translate(0, 0, -0.08)
  return geo
}

function buildGoldRightBladeAndTrim(): THREE.ExtrudeGeometry {
  // Bold champagne-gold apex peak + sweeping solid right diagonal blade + thin left edge bevel
  const s = new THREE.Shape()
  s.moveTo(-0.08, 1.32) // Razor-sharp apex peak
  s.lineTo(0.68, -0.46)
  s.quadraticCurveTo(0.88, -0.82, 1.34, -0.96) // Iconic long sweeping right serif foot
  s.lineTo(0.16, -0.96)
  s.quadraticCurveTo(0.42, -0.80, 0.34, -0.42)
  s.lineTo(-0.10, 0.80)
  s.lineTo(-0.78, -0.44)
  s.quadraticCurveTo(-0.98, -0.82, -1.26, -0.96)
  s.lineTo(-1.36, -0.96)
  s.quadraticCurveTo(-1.04, -0.78, -0.88, -0.38)
  s.lineTo(-0.08, 1.32)

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.028,
    bevelSegments: 5,
    curveSegments: 32,
  })
  geo.translate(0, 0, -0.09)
  return geo
}

function buildRightNavyInlay(): THREE.ExtrudeGeometry {
  // Deep navy architectural inset along lower-right serif base matching the official logo
  const s = new THREE.Shape()
  s.moveTo(0.12, -0.26)
  s.lineTo(0.54, -0.58)
  s.quadraticCurveTo(0.68, -0.80, 0.94, -0.92)
  s.lineTo(0.28, -0.92)
  s.quadraticCurveTo(0.46, -0.80, 0.40, -0.56)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.21,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 24,
  })
  geo.translate(0, 0, -0.105)
  return geo
}

function buildCurvedCrossbarArch(): THREE.ExtrudeGeometry {
  // Graceful brushed silver/champagne curved crossbar sweeping from left leg over the counter to the right foot
  const s = new THREE.Shape()
  s.moveTo(-0.82, -0.06)
  s.bezierCurveTo(-0.56, 0.36, -0.20, 0.26, 0.12, -0.18)
  s.bezierCurveTo(0.38, -0.56, 0.70, -0.82, 1.12, -0.95)
  s.lineTo(0.82, -0.95)
  s.bezierCurveTo(0.46, -0.80, 0.20, -0.54, -0.06, -0.16)
  s.bezierCurveTo(-0.32, 0.20, -0.58, 0.14, -0.74, -0.22)
  s.closePath()

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.20,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 4,
    curveSegments: 32,
  })
  geo.translate(0, 0, -0.04)
  return geo
}

export const ApexLetterA3D = React.forwardRef<ApexLetterAHandle, ApexLetterA3DProps>(
  function ApexLetterA3D(_props, ref) {
    const groupRef = useRef<THREE.Group>(null)
    const navyMatRef = useRef<THREE.MeshStandardMaterial>(null)
    const goldMatRef = useRef<THREE.MeshStandardMaterial>(null)
    const silverMatRef = useRef<THREE.MeshStandardMaterial>(null)

    const leftNavyGeo = useMemo(() => buildLeftNavyLeg(), [])
    const goldFrameGeo = useMemo(() => buildGoldRightBladeAndTrim(), [])
    const rightNavyGeo = useMemo(() => buildRightNavyInlay(), [])
    const archGeo = useMemo(() => buildCurvedCrossbarArch(), [])

    React.useImperativeHandle(ref, () => ({
      get group() {
        return groupRef.current
      },
      get navyMat() {
        return navyMatRef.current
      },
      get goldMat() {
        return goldMatRef.current
      },
      get silverMat() {
        return silverMatRef.current
      },
    }))

    useEffect(() => {
      return () => {
        leftNavyGeo.dispose()
        goldFrameGeo.dispose()
        rightNavyGeo.dispose()
        archGeo.dispose()
      }
    }, [leftNavyGeo, goldFrameGeo, rightNavyGeo, archGeo])

    return (
      <group ref={groupRef}>
        {/* Bold champagne-gold structural right blade, apex peak & left bevel */}
        <mesh geometry={goldFrameGeo}>
          <meshStandardMaterial
            ref={goldMatRef}
            color="#d2a85f"
            metalness={0.94}
            roughness={0.20}
            envMapIntensity={1.65}
            transparent
            opacity={0}
          />
        </mesh>

        {/* Deep midnight navy architectural left leg */}
        <mesh geometry={leftNavyGeo} position={[-0.01, 0, 0.02]}>
          <meshStandardMaterial
            ref={navyMatRef}
            color="#0c2246"
            metalness={0.58}
            roughness={0.26}
            envMapIntensity={1.4}
            transparent
            opacity={0}
          />
        </mesh>

        {/* Deep midnight navy right leg serif inlay */}
        <mesh geometry={rightNavyGeo} position={[0, 0, 0.015]}>
          <meshStandardMaterial
            color="#0c2246"
            metalness={0.58}
            roughness={0.26}
            envMapIntensity={1.4}
            transparent
            opacity={0}
            ref={(m) => {
              if (m) m.userData.isNavyInlay = true
            }}
          />
        </mesh>

        {/* Brushed silver-champagne sweeping curved crossbar arch */}
        <mesh geometry={archGeo} position={[0, 0, 0.075]}>
          <meshStandardMaterial
            ref={silverMatRef}
            color="#ded8cd"
            metalness={0.90}
            roughness={0.22}
            envMapIntensity={1.55}
            transparent
            opacity={0}
          />
        </mesh>
      </group>
    )
  }
)

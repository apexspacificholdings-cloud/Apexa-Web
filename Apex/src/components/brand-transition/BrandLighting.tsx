'use client'

import React from 'react'
import { Environment, Lightformer } from '@react-three/drei'

interface BrandLightingProps {
  isMobile: boolean
  envResolution?: number
}

/**
 * Restrained architectural luxury lighting rig tailored for deep midnight navy
 * and brushed champagne-gold metals without neon glow or harsh bloom.
 */
export function BrandLighting({ isMobile, envResolution = 256 }: BrandLightingProps) {
  return (
    <>
      <ambientLight intensity={0.42} color="#dce4f2" />

      {/* Warm ivory key light from upper front-right */}
      <directionalLight
        position={[5.5, 4.2, 6.0]}
        intensity={2.4}
        color="#f7efe0"
      />

      {/* Champagne gold rim light tracing left silhouette of A and globe horizon */}
      <directionalLight
        position={[-5.2, 2.8, -3.5]}
        intensity={1.75}
        color="#d8b068"
      />

      {/* Cool deep-navy / silver fill from lower-left for metallic contrast */}
      <directionalLight
        position={[-3.0, -3.2, 4.2]}
        intensity={0.95}
        color="#7e9bc9"
      />

      {/* Subtle warm grazing highlight behind-right */}
      {!isMobile && (
        <pointLight
          position={[3.8, -1.6, 2.5]}
          intensity={1.1}
          distance={12}
          decay={2}
          color="#e5c88e"
        />
      )}

      {/* Procedural studio lightformers: crisp gold/ivory reflections, zero external HDR network fetch */}
      <Environment resolution={envResolution} frames={1} environmentIntensity={0.95}>
        {/* Overhead soft warm studio strip */}
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#f7efe2"
          position={[0, 6, 3]}
          rotation={[Math.PI / 2.2, 0, 0]}
          scale={[10, 3.2, 1]}
        />
        {/* Champagne gold accent panel right */}
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#d9b26a"
          position={[6, 1.5, 2]}
          rotation={[0, -Math.PI / 2.3, 0]}
          scale={[5, 8, 1]}
        />
        {/* Cool architectural silver strip left */}
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#b9c8e2"
          position={[-6, 1.2, 2.5]}
          rotation={[0, Math.PI / 2.2, 0]}
          scale={[5, 7, 1]}
        />
        {/* Lower navy-gold bounce */}
        <Lightformer
          form="ring"
          intensity={1.35}
          color="#c49a55"
          position={[0, -5, 1]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={8}
        />
        {/* Rear rim card for crisp bevel sparkle */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#ede8df"
          position={[0, 2, -6]}
          rotation={[0, 0, 0]}
          scale={[12, 2.4, 1]}
        />
      </Environment>
    </>
  )
}

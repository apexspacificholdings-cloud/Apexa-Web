'use client'

import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { FeatureCollection, Geometry, Position } from 'geojson'
import worldAtlas from 'world-atlas/countries-110m.json'

interface Globe3DProps {
  isMobile: boolean
  textureWidth?: 2048 | 1024
  globeSegments?: [number, number]
  rimSegments?: [number, number]
}

export interface GlobeHandle {
  group: THREE.Group | null
  surfaceMat: THREE.MeshStandardMaterial | null
  rimMat: THREE.ShaderMaterial | null
}

function drawRing(
  ctx: CanvasRenderingContext2D,
  ring: Position[],
  width: number,
  height: number
) {
  if (ring.length < 2) return
  let prevLon = ring[0][0]
  const startX = ((ring[0][0] + 180) / 360) * width
  const startY = ((90 - ring[0][1]) / 180) * height
  ctx.moveTo(startX, startY)

  for (let i = 1; i < ring.length; i++) {
    const [lon, lat] = ring[i]
    const x = ((lon + 180) / 360) * width
    const y = ((90 - lat) / 180) * height
    // Break antimeridian jumps so lines never streak across the map
    if (Math.abs(lon - prevLon) > 180) {
      ctx.moveTo(x, y)
    } else {
      ctx.lineTo(x, y)
    }
    prevLon = lon
  }
}

function traceGeometry(
  ctx: CanvasRenderingContext2D,
  geometry: Geometry,
  width: number,
  height: number
) {
  if (geometry.type === 'Polygon') {
    for (const ring of geometry.coordinates) {
      drawRing(ctx, ring, width, height)
    }
  } else if (geometry.type === 'MultiPolygon') {
    for (const polygon of geometry.coordinates) {
      for (const ring of polygon) {
        drawRing(ctx, ring, width, height)
      }
    }
  }
}

function createGlobeTextures(textureWidth: 2048 | 1024) {
  const width = textureWidth
  const height = textureWidth / 2

  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = width
  colorCanvas.height = height
  const cCtx = colorCanvas.getContext('2d')!

  const metalCanvas = document.createElement('canvas')
  metalCanvas.width = width
  metalCanvas.height = height
  const mCtx = metalCanvas.getContext('2d')!

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = width
  roughCanvas.height = height
  const rCtx = roughCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = width
  bumpCanvas.height = height
  const bCtx = bumpCanvas.getContext('2d')!

  // ── Deep midnight navy ocean base ─────────────────────────────────────────
  const oceanGrad = cCtx.createLinearGradient(0, 0, 0, height)
  oceanGrad.addColorStop(0.0, '#0a1c38')
  oceanGrad.addColorStop(0.28, '#07152b')
  oceanGrad.addColorStop(0.5, '#061124')
  oceanGrad.addColorStop(0.72, '#07152b')
  oceanGrad.addColorStop(1.0, '#0a1c38')
  cCtx.fillStyle = oceanGrad
  cCtx.fillRect(0, 0, width, height)

  // Low metalness & glossy lacquer roughness for ocean
  mCtx.fillStyle = '#383838' // ~0.22 metalness
  mCtx.fillRect(0, 0, width, height)

  rCtx.fillStyle = '#4c4c4c' // ~0.30 roughness (sleek navy glass-enamel ocean)
  rCtx.fillRect(0, 0, width, height)

  bCtx.fillStyle = '#242424'
  bCtx.fillRect(0, 0, width, height)

  // ── Subtle geographic graticule grid lines (every 15°) ────────────────────
  const gridColor = 'rgba(185, 196, 214, 0.24)'
  const gridLineWidth = 1.15
  cCtx.strokeStyle = gridColor
  cCtx.lineWidth = gridLineWidth
  bCtx.strokeStyle = '#383838'
  bCtx.lineWidth = gridLineWidth
  rCtx.strokeStyle = '#3a3a3a'
  rCtx.lineWidth = gridLineWidth

  for (let lon = -180; lon <= 180; lon += 15) {
    const x = ((lon + 180) / 360) * width
    cCtx.beginPath()
    cCtx.moveTo(x, 0)
    cCtx.lineTo(x, height)
    cCtx.stroke()

    bCtx.beginPath()
    bCtx.moveTo(x, 0)
    bCtx.lineTo(x, height)
    bCtx.stroke()
  }

  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * height
    const isEquator = lat === 0
    cCtx.strokeStyle = isEquator ? 'rgba(212, 177, 112, 0.34)' : gridColor
    cCtx.lineWidth = isEquator ? gridLineWidth * 1.4 : gridLineWidth
    cCtx.beginPath()
    cCtx.moveTo(0, y)
    cCtx.lineTo(width, y)
    cCtx.stroke()

    bCtx.beginPath()
    bCtx.moveTo(0, y)
    bCtx.lineTo(width, y)
    bCtx.stroke()
  }

  // ── Geographically accurate metallic champagne-gold continents ────────────
  const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>
  const countries = feature(topo, topo.objects.countries) as FeatureCollection<Geometry>

  // Brushed gold gradient across landmasses
  const goldGrad = cCtx.createLinearGradient(0, 0, width, height)
  goldGrad.addColorStop(0.0, '#d2af6e')
  goldGrad.addColorStop(0.32, '#c49a55')
  goldGrad.addColorStop(0.55, '#d9b879')
  goldGrad.addColorStop(0.78, '#b58b46')
  goldGrad.addColorStop(1.0, '#cfa862')

  const drawCountries = (
    ctx: CanvasRenderingContext2D,
    fill: string | CanvasGradient,
    stroke?: string,
    lineWidth = 1
  ) => {
    ctx.beginPath()
    for (const f of countries.features) {
      if (!f.geometry) continue
      traceGeometry(ctx, f.geometry, width, height)
    }
    ctx.fillStyle = fill
    ctx.fill('evenodd')
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = lineWidth
      ctx.stroke()
    }
  }

  // Color map: warm champagne gold continents with crisp hairline border
  drawCountries(cCtx, goldGrad, '#ebd2a0', 0.9)

  // Subtle brushed-metal grain lines strictly over continents using source-atop would erase ocean,
  // so draw delicate horizontal tonal shimmer inside land paths via clip.
  cCtx.save()
  cCtx.beginPath()
  for (const f of countries.features) {
    if (!f.geometry) continue
    traceGeometry(cCtx, f.geometry, width, height)
  }
  cCtx.clip('evenodd')
  for (let i = 0; i < 180; i++) {
    const y = (i / 180) * height
    const alpha = 0.03 + Math.abs(Math.sin(i * 1.7)) * 0.045
    cCtx.fillStyle = i % 2 === 0 ? `rgba(245, 226, 184, ${alpha})` : `rgba(128, 92, 34, ${alpha})`
    cCtx.fillRect(0, y, width, 3)
  }
  cCtx.restore()

  // Country interior hairline borders in warm bronze-gold for refined cartographic elegance
  cCtx.beginPath()
  for (const f of countries.features) {
    if (!f.geometry) continue
    traceGeometry(cCtx, f.geometry, width, height)
  }
  cCtx.strokeStyle = 'rgba(92, 66, 26, 0.34)'
  cCtx.lineWidth = 0.7
  cCtx.stroke()

  // Metalness map: continents are highly metallic gold (~0.92)
  drawCountries(mCtx, '#ebebeb', '#ffffff', 1.0)

  // Roughness map: brushed satin gold (~0.24 - 0.34)
  drawCountries(rCtx, '#424242', '#2f2f2f', 1.0)

  // Bump map: raised relief continents with crisp beveled shoreline
  drawCountries(bCtx, '#d8d8d8', '#909090', 1.5)

  const colorMap = new THREE.CanvasTexture(colorCanvas)
  colorMap.colorSpace = THREE.SRGBColorSpace
  colorMap.anisotropy = 4
  colorMap.needsUpdate = true

  const metalMap = new THREE.CanvasTexture(metalCanvas)
  metalMap.anisotropy = 4
  metalMap.needsUpdate = true

  const roughMap = new THREE.CanvasTexture(roughCanvas)
  roughMap.anisotropy = 4
  roughMap.needsUpdate = true

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.anisotropy = 4
  bumpMap.needsUpdate = true

  return { colorMap, metalMap, roughMap, bumpMap }
}

const RIM_VERTEX_SHADER = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`

const RIM_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = 1.0 - max(dot(viewDir, normalize(vNormal)), 0.0);
    float intensity = pow(fresnel, 3.6) * 0.72;
    gl_FragColor = vec4(uColor, intensity * uOpacity);
  }
`

export const Globe3D = React.forwardRef<GlobeHandle, Globe3DProps>(
  function Globe3D(
    {
      isMobile,
      textureWidth = 2048,
      globeSegments = [64, 48],
      rimSegments = [48, 36],
    },
    ref
  ) {
    const groupRef = useRef<THREE.Group>(null)
    const surfaceMatRef = useRef<THREE.MeshStandardMaterial>(null)
    const rimMatRef = useRef<THREE.ShaderMaterial>(null)

    const textures = useMemo(() => createGlobeTextures(textureWidth), [textureWidth])
    const sphereGeo = useMemo(
      () => new THREE.SphereGeometry(1.0, globeSegments[0], globeSegments[1]),
      [globeSegments[0], globeSegments[1]]
    )
    const rimGeo = useMemo(
      () => new THREE.SphereGeometry(1.028, rimSegments[0], rimSegments[1]),
      [rimSegments[0], rimSegments[1]]
    )
    void isMobile

    const rimUniforms = useMemo(
      () => ({
        uColor: { value: new THREE.Color('#dfc288') },
        uOpacity: { value: 0.0 },
      }),
      []
    )

    React.useImperativeHandle(ref, () => ({
      get group() {
        return groupRef.current
      },
      get surfaceMat() {
        return surfaceMatRef.current
      },
      get rimMat() {
        return rimMatRef.current
      },
    }))

    useEffect(() => {
      return () => {
        textures.colorMap.dispose()
        textures.metalMap.dispose()
        textures.roughMap.dispose()
        textures.bumpMap.dispose()
        sphereGeo.dispose()
        rimGeo.dispose()
      }
    }, [textures, sphereGeo, rimGeo])

    // Exact Y rotation (2.79 rad ≈ 160°) brings Asia-Pacific (Malaysia, SE Asia, China, Australia ~110°E) to +Z
    return (
      <group ref={groupRef}>
        <mesh geometry={sphereGeo} rotation={[0, 2.79, 0]}>
          <meshStandardMaterial
            ref={surfaceMatRef}
            map={textures.colorMap}
            metalnessMap={textures.metalMap}
            roughnessMap={textures.roughMap}
            bumpMap={textures.bumpMap}
            bumpScale={0.018}
            metalness={0.96}
            roughness={0.92}
            envMapIntensity={1.35}
            transparent
            opacity={0}
          />
        </mesh>

        {/* Restrained luxury Fresnel edge highlight — gives realistic spherical depth */}
        <mesh geometry={rimGeo}>
          <shaderMaterial
            ref={rimMatRef}
            vertexShader={RIM_VERTEX_SHADER}
            fragmentShader={RIM_FRAGMENT_SHADER}
            uniforms={rimUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    )
  }
)

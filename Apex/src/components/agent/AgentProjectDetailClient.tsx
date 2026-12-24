'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  MapPin,
  Maximize2,
  Play,
  Share2,
  X,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

export interface AgentProjectDetail {
  id: string
  slug: string
  name: string
  cardLabel: string | null
  tagline: string | null
  shortDescription: string | null
  description: string | null
  type: string | null
  beds: string | null
  baths: string | null
  area: string | null
  price: string | null
  askingPriceNumeric: number | null
  askingCurrency: string | null
  isPOA: boolean
  bedroomsCount: number | null
  bathroomsCount: number | null
  areaNumeric: number | null
  areaUnit: string | null
  cityName: string | null
  locationLine: string | null
  latitude: number | null
  longitude: number | null
  mapUrl: string | null
  mainImage: string | null
  mainVideoUrl: string | null
  mainVideoThumb: string | null
  mainVideoMobileUrl: string | null
  mainVideoMobileThumb: string | null
  highlights: string[]
  isFeaturedLaunch: boolean
  launchDate: string | null
  hasCompletedDeal: boolean
  updatedAt: string
  country: {
    id: string
    slug: string
    name: string
    displayName: string
    region: string
  } | null
  images: Array<{
    id: string
    url: string
    alt: string | null
    description: string | null
    isCover: boolean
    order: number
  }>
  services: Array<{
    id: string
    slug: string
    name: string
  }>
}

interface AgentProjectDetailClientProps {
  agent: {
    id: string
    agentCode: string
    name: string
    email?: string
    verificationStatus: string
    photoUrl?: string | null
    agencyName?: string | null
    locationCity?: string | null
  }
  project: AgentProjectDetail
}

function formatPrice(project: AgentProjectDetail): string {
  if (project.isPOA) return 'Price on Application'
  if (project.price) return project.price
  if (project.askingPriceNumeric !== null) {
    const currency = project.askingCurrency || ''
    return `${currency ? `${currency} ` : ''}${project.askingPriceNumeric.toLocaleString()}`
  }
  return 'Price on Application'
}

export default function AgentProjectDetailClient({
  agent,
  project,
}: AgentProjectDetailClientProps) {
  const galleryImages = useMemo(() => {
    const list: Array<{ id: string; url: string; alt: string; description: string | null }> = []
    const seen = new Set<string>()

    if (project.mainImage) {
      seen.add(project.mainImage)
      list.push({
        id: 'main-image',
        url: project.mainImage,
        alt: project.name,
        description: null,
      })
    }

    for (const img of project.images) {
      if (img.url && !seen.has(img.url)) {
        seen.add(img.url)
        list.push({
          id: img.id,
          url: img.url,
          alt: img.alt || project.name,
          description: img.description,
        })
      }
    }

    return list
  }, [project.images, project.mainImage, project.name])

  const [activeIndex, setActiveIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const countrySlug = project.country?.slug || ''
  const countryName = project.country?.displayName || 'Projects'
  const publicPath = countrySlug
    ? `/collection/${countrySlug}/${project.slug}`
    : `/collection`

  const formattedPrice = formatPrice(project)
  const displayBeds =
    project.beds || (project.bedroomsCount !== null ? `${project.bedroomsCount} Beds` : null)
  const displayBaths =
    project.baths || (project.bathroomsCount !== null ? `${project.bathroomsCount} Baths` : null)
  const displayArea =
    project.area ||
    (project.areaNumeric !== null
      ? `${project.areaNumeric.toLocaleString()} ${project.areaUnit || 'sqft'}`
      : null)
  const locationText = [project.cityName, project.locationLine, project.country?.displayName]
    .filter(Boolean)
    .join(', ')

  function buildBuyerSummary(): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const lines = [
      `*${project.name}*`,
      project.tagline ? project.tagline : null,
      '',
      `Price: ${formattedPrice}`,
      displayBeds ? `Bedrooms: ${displayBeds}` : null,
      displayBaths ? `Bathrooms: ${displayBaths}` : null,
      displayArea ? `Area: ${displayArea}` : null,
      project.type ? `Type: ${project.type}` : null,
      locationText ? `Location: ${locationText}` : null,
      '',
      `View Details: ${origin}${publicPath}`,
    ].filter((line) => line !== null)

    return lines.join('\n')
  }

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(buildBuyerSummary())
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  function handleWhatsAppShare() {
    const url = `https://wa.me/?text=${encodeURIComponent(buildBuyerSummary())}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const activeImage = galleryImages[activeIndex] || null

  const mapHref =
    project.mapUrl ||
    (project.latitude !== null && project.longitude !== null
      ? `https://www.google.com/maps?q=${project.latitude},${project.longitude}`
      : null)

  function showPrev() {
    setActiveIndex((prev) => (prev === 0 ? galleryImages.length - 1 : prev - 1))
  }

  function showNext() {
    setActiveIndex((prev) => (prev === galleryImages.length - 1 ? 0 : prev + 1))
  }

  return (
    <AgentLayoutShell agent={agent}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#0B1320]/60">
          <Link
            href="/agent/projects"
            className="inline-flex items-center gap-1 hover:text-[#0B1320] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Projects
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#0B1320]/30" />
          {countrySlug ? (
            <Link
              href={`/agent/projects/${countrySlug}`}
              className="hover:text-[#0B1320] transition"
            >
              {countryName}
            </Link>
          ) : (
            <span>{countryName}</span>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-[#0B1320]/30" />
          <span className="text-[#0B1320] font-semibold truncate max-w-xs sm:max-w-md">
            {project.name}
          </span>
        </nav>

        {/* Top Header + Agent Quick Actions */}
        <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-6 shadow-sm flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {project.hasCompletedDeal ? (
                <span className="px-2.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-mono uppercase tracking-wider font-semibold">
                  Sold / Deal Closed
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-mono uppercase tracking-wider font-semibold">
                  Available
                </span>
              )}
              {project.isFeaturedLaunch && (
                <span className="px-2.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-mono uppercase tracking-wider font-semibold">
                  Featured Launch
                </span>
              )}
              {project.type && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#0B1320]/5 text-[#0B1320] border border-[#0B1320]/10 text-[10px] font-mono uppercase tracking-wider font-semibold">
                  {project.type}
                </span>
              )}
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0B1320] tracking-tight">
              {project.name}
            </h1>

            {project.tagline && (
              <p className="text-sm text-[#0B1320]/70 max-w-3xl">{project.tagline}</p>
            )}

            {locationText && (
              <p className="text-xs text-[#0B1320]/60 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {locationText}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:items-end gap-3 shrink-0">
            <div className="sm:text-right">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#0B1320]/50">
                Asking Price
              </div>
              <div className="text-2xl font-serif font-bold text-[#0B1320]">
                {formattedPrice}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    Copied Summary
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Buyer Summary
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition"
              >
                <Share2 className="w-3.5 h-3.5" />
                WhatsApp
              </button>

              <a
                href={publicPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Public Page
              </a>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Gallery, Video, Description */}
          <div className="lg:col-span-2 space-y-6">
            {/* Image Gallery */}
            <div className="bg-white rounded-2xl border border-[#0B1320]/10 overflow-hidden shadow-sm">
              <div className="relative h-80 sm:h-[420px] bg-[#0B1320]/5">
                {activeImage ? (
                  <img
                    src={activeImage.url}
                    alt={activeImage.alt}
                    onClick={() => setLightboxOpen(true)}
                    className="w-full h-full object-cover cursor-zoom-in"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#0B1320]/25">
                    <Building2 className="w-16 h-16" />
                  </div>
                )}

                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={showPrev}
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#0B1320] flex items-center justify-center shadow hover:bg-white transition"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={showNext}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#0B1320] flex items-center justify-center shadow hover:bg-white transition"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-[#0B1320]/75 text-white text-[11px] font-mono">
                      {activeIndex + 1} / {galleryImages.length}
                    </div>
                  </>
                )}
              </div>

              {activeImage?.description && (
                <div className="px-4 py-2.5 text-xs text-[#0B1320]/65 border-t border-[#0B1320]/10 bg-[#FBF9F6]">
                  {activeImage.description}
                </div>
              )}

              {galleryImages.length > 1 && (
                <div className="p-3 border-t border-[#0B1320]/10 flex gap-2 overflow-x-auto">
                  {galleryImages.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`shrink-0 w-20 h-14 rounded-lg overflow-hidden border-2 transition ${
                        idx === activeIndex
                          ? 'border-[#0B1320]'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.alt}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Project Video */}
            {project.mainVideoUrl && (
              <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-[#0B1320]/75 flex items-center gap-2">
                  <Play className="w-4 h-4" />
                  Project Video
                </h2>
                <video
                  src={project.mainVideoUrl}
                  poster={project.mainVideoThumb || undefined}
                  controls
                  preload="metadata"
                  className="w-full rounded-xl bg-black max-h-[420px]"
                />
              </div>
            )}

            {/* Description */}
            {(project.description || project.shortDescription) && (
              <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-6 shadow-sm space-y-3">
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-[#0B1320]/75">
                  Project Overview
                </h2>
                <p className="text-sm leading-relaxed text-[#0B1320]/80 whitespace-pre-line">
                  {project.description || project.shortDescription}
                </p>
              </div>
            )}

            {/* Key Highlights */}
            {project.highlights.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-6 shadow-sm space-y-3">
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-[#0B1320]/75">
                  Key Highlights
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {project.highlights.map((item, idx) => (
                    <li
                      key={`${item}-${idx}`}
                      className="flex items-start gap-2 text-sm text-[#0B1320]/80"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Right Column: Specs Table & Location */}
          <div className="space-y-6">
            {/* Key Specs Card */}
            <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-[#0B1320]/75">
                Specifications
              </h2>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 text-center">
                  <BedDouble className="w-4 h-4 mx-auto text-[#0B1320]/60 mb-1" />
                  <div className="text-xs font-bold text-[#0B1320]">
                    {project.beds || (project.bedroomsCount ?? '—')}
                  </div>
                  <div className="text-[10px] text-[#0B1320]/50 uppercase font-mono">
                    Beds
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 text-center">
                  <Bath className="w-4 h-4 mx-auto text-[#0B1320]/60 mb-1" />
                  <div className="text-xs font-bold text-[#0B1320]">
                    {project.baths || (project.bathroomsCount ?? '—')}
                  </div>
                  <div className="text-[10px] text-[#0B1320]/50 uppercase font-mono">
                    Baths
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#FBF9F6] border border-[#0B1320]/10 text-center">
                  <Maximize2 className="w-4 h-4 mx-auto text-[#0B1320]/60 mb-1" />
                  <div className="text-xs font-bold text-[#0B1320] truncate">
                    {displayArea || '—'}
                  </div>
                  <div className="text-[10px] text-[#0B1320]/50 uppercase font-mono">
                    Area
                  </div>
                </div>
              </div>

              <dl className="divide-y divide-[#0B1320]/10 text-xs">
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#0B1320]/55">Price</dt>
                  <dd className="font-semibold text-[#0B1320] text-right">
                    {formattedPrice}
                  </dd>
                </div>
                {project.type && (
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[#0B1320]/55">Property Type</dt>
                    <dd className="font-semibold text-[#0B1320] text-right">
                      {project.type}
                    </dd>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#0B1320]/55">Status</dt>
                  <dd className="font-semibold text-[#0B1320] text-right">
                    {project.hasCompletedDeal ? 'Sold / Closed' : 'Available'}
                  </dd>
                </div>
                {project.country?.displayName && (
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[#0B1320]/55">Country</dt>
                    <dd className="font-semibold text-[#0B1320] text-right">
                      {project.country.displayName}
                    </dd>
                  </div>
                )}
                {project.cityName && (
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[#0B1320]/55">City</dt>
                    <dd className="font-semibold text-[#0B1320] text-right">
                      {project.cityName}
                    </dd>
                  </div>
                )}
                {project.launchDate && (
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[#0B1320]/55">Launch Date</dt>
                    <dd className="font-semibold text-[#0B1320] text-right">
                      {new Date(project.launchDate).toLocaleDateString()}
                    </dd>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#0B1320]/55">Last Updated</dt>
                  <dd className="font-semibold text-[#0B1320] text-right">
                    {new Date(project.updatedAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Location Card */}
            <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-[#0B1320]/75 flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                Location
              </h2>
              <p className="text-sm text-[#0B1320]/80">
                {locationText || 'Location details not specified.'}
              </p>
              {project.latitude !== null && project.longitude !== null && (
                <p className="text-[11px] font-mono text-[#0B1320]/50">
                  {project.latitude.toFixed(5)}, {project.longitude.toFixed(5)}
                </p>
              )}
              {mapHref && (
                <a
                  href={mapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Open in Google Maps
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Linked Services / Categories */}
            {project.services.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-[#0B1320]/75">
                  Categories
                </h2>
                <div className="flex flex-wrap gap-2">
                  {project.services.map((svc) => (
                    <span
                      key={svc.id}
                      className="px-2.5 py-1 rounded-lg bg-[#FBF9F6] border border-[#0B1320]/10 text-xs font-medium text-[#0B1320]"
                    >
                      {svc.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && activeImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close lightbox"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition"
          >
            <X className="w-5 h-5" />
          </button>

          {galleryImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  showPrev()
                }}
                aria-label="Previous image"
                className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  showNext()
                }}
                aria-label="Next image"
                className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <img
            src={activeImage.url}
            alt={activeImage.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-[92vw] object-contain rounded-lg"
          />
        </div>
      )}
    </AgentLayoutShell>
  )
}

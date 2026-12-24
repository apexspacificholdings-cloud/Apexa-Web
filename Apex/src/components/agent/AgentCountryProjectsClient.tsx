'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  ChevronRight,
  Loader2,
  MapPin,
  Maximize2,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

export interface CountrySummary {
  id: string
  slug: string
  name: string
  displayName: string
  region: string
  cities: string
  tagline: string | null
  description: string | null
  cardImage: string | null
}

export interface CountryProjectItem {
  id: string
  slug: string
  name: string
  cardLabel: string | null
  tagline: string | null
  shortDescription: string | null
  type: string | null
  cityName: string | null
  locationLine: string | null
  price: string | null
  askingPriceNumeric: number | null
  askingCurrency: string | null
  isPOA: boolean
  beds: string | null
  baths: string | null
  area: string | null
  bedroomsCount: number | null
  bathroomsCount: number | null
  areaNumeric: number | null
  areaUnit: string | null
  coverImage: string | null
  imagesCount: number
  isFeaturedLaunch: boolean
  hasCompletedDeal: boolean
  updatedAt: string
}

interface AgentCountryProjectsClientProps {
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
  country: CountrySummary
  initialProjects: CountryProjectItem[]
  availableTypes: string[]
}

function formatPrice(project: CountryProjectItem): string {
  if (project.isPOA) return 'Price on Application'
  if (project.price) return project.price
  if (project.askingPriceNumeric !== null) {
    const currency = project.askingCurrency || ''
    return `${currency ? `${currency} ` : ''}${project.askingPriceNumeric.toLocaleString()}`
  }
  return 'Price on Application'
}

export default function AgentCountryProjectsClient({
  agent,
  country,
  initialProjects,
  availableTypes,
}: AgentCountryProjectsClientProps) {
  const [projects, setProjects] = useState<CountryProjectItem[]>(initialProjects)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [beds, setBeds] = useState('')
  const [status, setStatus] = useState('')
  const [poa, setPoa] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isFirstRender = useRef(true)

  const hasActiveFilters = Boolean(search.trim() || type || beds || status || poa)

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setIsLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams()
        if (search.trim()) params.set('search', search.trim())
        if (type) params.set('type', type)
        if (beds) params.set('beds', beds)
        if (status) params.set('status', status)
        if (poa) params.set('poa', poa)

        const qs = params.toString()
        const url = `/api/agent/projects/${encodeURIComponent(country.slug)}${qs ? `?${qs}` : ''}`
        const res = await fetch(url, { signal: controller.signal, cache: 'no-store' })
        const data = await res.json()

        if (!res.ok || !data.success) {
          setError(data.error || 'Failed to filter projects.')
        } else {
          setProjects(Array.isArray(data.projects) ? data.projects : [])
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setError('Unable to reach server. Please try again.')
        }
      } finally {
        setIsLoading(false)
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [country.slug, search, type, beds, status, poa])

  function resetFilters() {
    setSearch('')
    setType('')
    setBeds('')
    setStatus('')
    setPoa('')
  }

  return (
    <AgentLayoutShell agent={agent}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs font-mono text-[#0B1320]/60">
          <Link
            href="/agent/projects"
            className="inline-flex items-center gap-1 hover:text-[#0B1320] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Projects
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#0B1320]/30" />
          <span className="text-[#0B1320] font-semibold">{country.displayName}</span>
        </nav>

        {/* Country Header Banner */}
        <div className="relative rounded-2xl overflow-hidden bg-[#0B1320] text-white border border-[#0B1320]/10 shadow-sm">
          {country.cardImage && (
            <img
              src={country.cardImage}
              alt={country.displayName}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1320]/90 via-[#0B1320]/70 to-[#0B1320]/40" />
          <div className="relative p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-[11px] font-mono uppercase tracking-widest text-white/75">
                {country.region}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight mt-1">
                {country.displayName} Projects
              </h1>
              <p className="text-xs sm:text-sm text-white/80 flex items-center gap-1.5 mt-2">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {country.cities}
              </p>
              {country.tagline && (
                <p className="text-xs text-white/70 mt-2">{country.tagline}</p>
              )}
            </div>

            <div className="shrink-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 text-center">
              <div className="text-2xl font-serif font-bold leading-none">
                {projects.length}
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-white/75 mt-1">
                {hasActiveFilters ? 'Matching' : 'Live Projects'}
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#0B1320]/65 font-semibold">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filter Projects
            </div>
            <div className="flex items-center gap-3">
              {isLoading && (
                <span className="inline-flex items-center gap-1 text-xs text-[#0B1320]/60">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Updating...
                </span>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0B1320]/70 hover:text-[#0B1320] transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search */}
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-[#0B1320]/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by project name or city..."
                className="w-full pl-9 pr-3 py-2 bg-[#FBF9F6] border border-[#0B1320]/15 rounded-xl text-sm text-[#0B1320] placeholder:text-[#0B1320]/40 focus:outline-none focus:ring-2 focus:ring-[#0B1320]/15"
              />
            </div>

            {/* Type (dynamic from DB) */}
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 bg-[#FBF9F6] border border-[#0B1320]/15 rounded-xl text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/15"
            >
              <option value="">All Types</option>
              {availableTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* Min Bedrooms */}
            <select
              value={beds}
              onChange={(e) => setBeds(e.target.value)}
              className="w-full px-3 py-2 bg-[#FBF9F6] border border-[#0B1320]/15 rounded-xl text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/15"
            >
              <option value="">Any Bedrooms</option>
              <option value="1">1+ Bedrooms</option>
              <option value="2">2+ Bedrooms</option>
              <option value="3">3+ Bedrooms</option>
              <option value="4">4+ Bedrooms</option>
              <option value="5">5+ Bedrooms</option>
            </select>

            {/* Status & Pricing */}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-2.5 py-2 bg-[#FBF9F6] border border-[#0B1320]/15 rounded-xl text-xs sm:text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/15"
              >
                <option value="">All Status</option>
                <option value="available">Available</option>
                <option value="featured">Featured</option>
                <option value="sold">Sold</option>
              </select>

              <select
                value={poa}
                onChange={(e) => setPoa(e.target.value)}
                className="w-full px-2.5 py-2 bg-[#FBF9F6] border border-[#0B1320]/15 rounded-xl text-xs sm:text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/15"
              >
                <option value="">All Price</option>
                <option value="false">Priced</option>
                <option value="true">POA</option>
              </select>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Projects Grid */}
        {projects.length === 0 && !isLoading ? (
          <div className="p-12 rounded-2xl bg-white border border-[#0B1320]/10 text-center space-y-2">
            <Building2 className="w-10 h-10 text-[#0B1320]/25 mx-auto" />
            <p className="text-sm font-medium text-[#0B1320]">
              {hasActiveFilters
                ? 'No projects match your current filters.'
                : `No live projects published in ${country.displayName} yet.`}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 transition-opacity ${
              isLoading ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/agent/projects/${country.slug}/${project.slug}`}
                className="group bg-white rounded-2xl border border-[#0B1320]/10 overflow-hidden shadow-sm hover:shadow-lg hover:border-[#0B1320]/25 transition flex flex-col"
              >
                {/* Thumbnail */}
                <div className="relative h-52 bg-[#0B1320]/5 overflow-hidden">
                  {project.coverImage ? (
                    <img
                      src={project.coverImage}
                      alt={project.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#0B1320]/25">
                      <Building2 className="w-12 h-12" />
                    </div>
                  )}

                  {/* Status Badges */}
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {project.hasCompletedDeal ? (
                      <span className="px-2.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-mono uppercase tracking-wider font-semibold shadow-sm">
                        Sold / Closed
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-mono uppercase tracking-wider font-semibold shadow-sm">
                        Available
                      </span>
                    )}
                    {project.isFeaturedLaunch && (
                      <span className="px-2.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-mono uppercase tracking-wider font-semibold shadow-sm">
                        Featured Launch
                      </span>
                    )}
                  </div>

                  {project.type && (
                    <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-md bg-white/95 text-[#0B1320] text-[10px] font-mono uppercase tracking-wider font-semibold shadow-sm">
                      {project.type}
                    </span>
                  )}
                </div>

                {/* Body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="font-serif font-bold text-lg text-[#0B1320] group-hover:underline line-clamp-1">
                      {project.name}
                    </h3>
                    <p className="text-xs text-[#0B1320]/60 flex items-center gap-1 mt-1 line-clamp-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {[project.cityName, project.locationLine]
                        .filter(Boolean)
                        .join(' · ') || country.displayName}
                    </p>
                    {(project.tagline || project.shortDescription) && (
                      <p className="text-xs text-[#0B1320]/55 mt-2 line-clamp-2">
                        {project.tagline || project.shortDescription}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#0B1320]/70">
                      {(project.beds || project.bedroomsCount !== null) && (
                        <span className="inline-flex items-center gap-1">
                          <BedDouble className="w-3.5 h-3.5" />
                          {project.beds || project.bedroomsCount}
                        </span>
                      )}
                      {(project.baths || project.bathroomsCount !== null) && (
                        <span className="inline-flex items-center gap-1">
                          <Bath className="w-3.5 h-3.5" />
                          {project.baths || project.bathroomsCount}
                        </span>
                      )}
                      {(project.area || project.areaNumeric !== null) && (
                        <span className="inline-flex items-center gap-1">
                          <Maximize2 className="w-3.5 h-3.5" />
                          {project.area ||
                            `${project.areaNumeric} ${project.areaUnit || ''}`.trim()}
                        </span>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#0B1320]/10 flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0B1320] truncate">
                        {formatPrice(project)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1320] shrink-0">
                        View Details
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AgentLayoutShell>
  )
}

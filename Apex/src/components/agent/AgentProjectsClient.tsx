'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Globe,
  Search,
  MapPin,
  ArrowRight,
  Building2,
  X,
  Loader2,
  BedDouble,
  Bath,
  Maximize2,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

export interface AgentProjectCountry {
  id: string
  slug: string
  name: string
  displayName: string
  region: string
  cities: string
  tagline: string | null
  cardImage: string | null
  displayOrder: number
  projectCount: number
}

export interface AgentSearchProject {
  id: string
  slug: string
  name: string
  cardLabel: string | null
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
  isFeaturedLaunch: boolean
  hasCompletedDeal: boolean
  country: {
    slug: string
    name: string
    displayName: string
  } | null
}

interface AgentProjectsClientProps {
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
  initialCountries: AgentProjectCountry[]
  initialTotalProjects: number
}

function formatPrice(project: AgentSearchProject): string {
  if (project.isPOA) return 'Price on Application'
  if (project.price) return project.price
  if (project.askingPriceNumeric !== null) {
    const currency = project.askingCurrency || ''
    return `${currency ? `${currency} ` : ''}${project.askingPriceNumeric.toLocaleString()}`
  }
  return 'Price on Application'
}

export default function AgentProjectsClient({
  agent,
  initialCountries,
  initialTotalProjects,
}: AgentProjectsClientProps) {
  const [countries] = useState<AgentProjectCountry[]>(initialCountries)
  const [totalProjects] = useState<number>(initialTotalProjects)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<AgentSearchProject[] | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (!trimmed) {
      setSearchResults(null)
      setSearchError(null)
      setIsSearching(false)
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setIsSearching(true)
      setSearchError(null)
      try {
        const res = await fetch(
          `/api/agent/projects?search=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal, cache: 'no-store' }
        )
        const data = await res.json()
        if (!res.ok || !data.success) {
          setSearchError(data.error || 'Failed to search projects.')
          setSearchResults([])
        } else {
          setSearchResults(Array.isArray(data.searchResults) ? data.searchResults : [])
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setSearchError('Unable to reach server. Please try again.')
        }
      } finally {
        setIsSearching(false)
      }
    }, 300)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [searchQuery])

  return (
    <AgentLayoutShell agent={agent}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[#0B1320]/60 mb-2">
              <Globe className="w-3.5 h-3.5" />
              <span>Global Portfolio</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0B1320] tracking-tight">
              All Projects
            </h1>
            <p className="text-sm text-[#0B1320]/65 mt-1">
              Select a country to explore live published projects, or search across all{' '}
              <span className="font-semibold text-[#0B1320]">{totalProjects}</span> active
              listings.
            </p>
          </div>

          {/* Global Search Input */}
          <div className="w-full md:w-96 relative">
            <Search className="w-4 h-4 text-[#0B1320]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search project, city, or type..."
              className="w-full pl-10 pr-9 py-2.5 bg-white border border-[#0B1320]/15 rounded-xl text-sm text-[#0B1320] placeholder:text-[#0B1320]/40 focus:outline-none focus:ring-2 focus:ring-[#0B1320]/15 focus:border-[#0B1320]/30 shadow-sm transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0B1320]/40 hover:text-[#0B1320] transition"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Live Global Search Results */}
        {searchQuery.trim() && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#0B1320]/70 font-mono">
                Search Results
                {searchResults !== null && !isSearching && (
                  <span className="ml-2 text-[#0B1320]">({searchResults.length})</span>
                )}
              </h2>
              {isSearching && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#0B1320]/60">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Searching...
                </span>
              )}
            </div>

            {searchError && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {searchError}
              </div>
            )}

            {!isSearching && searchResults && searchResults.length === 0 && !searchError && (
              <div className="p-10 rounded-2xl bg-white border border-[#0B1320]/10 text-center">
                <Building2 className="w-8 h-8 text-[#0B1320]/30 mx-auto mb-2" />
                <p className="text-sm font-medium text-[#0B1320]">
                  No live projects match &ldquo;{searchQuery.trim()}&rdquo;.
                </p>
                <p className="text-xs text-[#0B1320]/50 mt-1">
                  Try searching by city, country name, or property type.
                </p>
              </div>
            )}

            {searchResults && searchResults.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {searchResults.map((project) => {
                  const href = project.country?.slug
                    ? `/agent/projects/${project.country.slug}/${project.slug}`
                    : '#'
                  return (
                    <Link
                      key={project.id}
                      href={href}
                      className="group bg-white rounded-2xl border border-[#0B1320]/10 overflow-hidden shadow-sm hover:shadow-md hover:border-[#0B1320]/25 transition flex flex-col"
                    >
                      <div className="relative h-44 bg-[#0B1320]/5 overflow-hidden">
                        {project.coverImage ? (
                          <img
                            src={project.coverImage}
                            alt={project.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#0B1320]/25">
                            <Building2 className="w-10 h-10" />
                          </div>
                        )}
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          {project.country?.displayName && (
                            <span className="px-2 py-0.5 rounded-md bg-white/95 text-[#0B1320] text-[10px] font-mono uppercase tracking-wider font-semibold shadow-sm">
                              {project.country.displayName}
                            </span>
                          )}
                          {project.hasCompletedDeal ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-mono uppercase tracking-wider font-semibold">
                              Sold
                            </span>
                          ) : project.isFeaturedLaunch ? (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-mono uppercase tracking-wider font-semibold">
                              Featured
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <h3 className="font-serif font-bold text-base text-[#0B1320] group-hover:underline line-clamp-1">
                            {project.name}
                          </h3>
                          <p className="text-xs text-[#0B1320]/60 flex items-center gap-1 mt-1 line-clamp-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {[project.cityName, project.locationLine]
                              .filter(Boolean)
                              .join(' · ') || project.country?.name || '—'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#0B1320]/65">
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

                        <div className="pt-3 border-t border-[#0B1320]/10 flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#0B1320]">
                            {formatPrice(project)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0B1320]/70 group-hover:text-[#0B1320]">
                            View Details
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* Countries Grid (5 Boxes pulled live from Country table) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#0B1320]/70 font-mono">
              Select Country ({countries.length})
            </h2>
          </div>

          {countries.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white border border-[#0B1320]/10 text-center">
              <Globe className="w-10 h-10 text-[#0B1320]/25 mx-auto mb-3" />
              <p className="text-sm font-medium text-[#0B1320]">
                No published countries found in the database.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {countries.map((country) => (
                <Link
                  key={country.id}
                  href={`/agent/projects/${country.slug}`}
                  className="group relative rounded-2xl bg-white border border-[#0B1320]/10 overflow-hidden shadow-sm hover:shadow-lg hover:border-[#0B1320]/25 transition flex flex-col"
                >
                  {/* Country Cover Image */}
                  <div className="relative h-52 bg-[#0B1320] overflow-hidden">
                    {country.cardImage ? (
                      <img
                        src={country.cardImage}
                        alt={country.displayName}
                        className="w-full h-full object-cover opacity-90 group-hover:scale-105 group-hover:opacity-100 transition duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0B1320] to-[#1E2B45] text-white/30">
                        <Globe className="w-14 h-14" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1320]/80 via-[#0B1320]/20 to-transparent" />

                    {/* Live Project Count Badge */}
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/95 text-[#0B1320] text-xs font-semibold shadow-sm flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>
                        {country.projectCount}{' '}
                        {country.projectCount === 1 ? 'Project' : 'Projects'}
                      </span>
                    </div>

                    {/* Country Name Overlay */}
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <p className="text-[10px] font-mono uppercase tracking-widest text-white/80">
                        {country.region}
                      </p>
                      <h3 className="font-serif text-2xl font-bold tracking-tight mt-0.5">
                        {country.displayName}
                      </h3>
                    </div>
                  </div>

                  {/* Country Details Footer */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#0B1320]/70 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0B1320]/45" />
                        <span>{country.cities}</span>
                      </p>
                      {country.tagline && (
                        <p className="text-xs text-[#0B1320]/55 mt-2 line-clamp-2">
                          {country.tagline}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#0B1320]/10 flex items-center justify-between text-xs font-semibold text-[#0B1320]">
                      <span>Explore Projects</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AgentLayoutShell>
  )
}

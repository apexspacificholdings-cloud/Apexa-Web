'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Save, Trash2, AlertCircle, CheckCircle2, X, Film, Sparkles, Layout, Loader2, RotateCcw } from 'lucide-react'
import MediaField from './MediaField'
import { useAdminToast } from './AdminToast'
import { useAiStatus } from '@/hooks/useAiStatus'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'

interface ServiceFormProps {
  initialService?: any
}

export default function ServiceForm({ initialService }: ServiceFormProps) {
  const router = useRouter()
  const isEditing = Boolean(initialService?.id)

  const [name, setName] = useState(initialService?.name || '')
  const [slug, setSlug] = useState(initialService?.slug || '')
  const [autoSlug, setAutoSlug] = useState(!isEditing)
  const [subtitle, setSubtitle] = useState(initialService?.subtitle || '')
  const [tagline, setTagline] = useState(initialService?.tagline || '')
  const [description, setDescription] = useState(initialService?.description || '')
  const [heroDescription, setHeroDescription] = useState(initialService?.heroDescription || '')
  const [metaTitle, setMetaTitle] = useState(initialService?.metaTitle || '')
  const [metaDescription, setMetaDescription] = useState(initialService?.metaDescription || '')
  const [image, setImage] = useState(initialService?.image || '')
  const [videoUrl, setVideoUrl] = useState(initialService?.videoUrl || '')
  const [deliverablesVideoUrl, setDeliverablesVideoUrl] = useState(
    initialService?.deliverablesVideoUrl || ''
  )
  const [deliverablesImageUrl, setDeliverablesImageUrl] = useState(
    initialService?.deliverablesImageUrl || ''
  )
  const [deliverablesSubtitle, setDeliverablesSubtitle] = useState(
    initialService?.deliverablesSubtitle || 'Four pillars. One uncompromising standard.'
  )
  const [deliverablesBannerEyebrow, setDeliverablesBannerEyebrow] = useState(
    initialService?.deliverablesBannerEyebrow || 'BEYOND THE ORDINARY'
  )
  const [deliverablesBannerHeading, setDeliverablesBannerHeading] = useState(
    initialService?.deliverablesBannerHeading || 'Architecture is only the beginning.'
  )
  const [deliverablesBannerSubtext, setDeliverablesBannerSubtext] = useState(
    initialService?.deliverablesBannerSubtext || 'Discover our approach to luxury residences.'
  )
  const [architecturalFocusText, setArchitecturalFocusText] = useState(
    Array.isArray(initialService?.architecturalFocus)
      ? initialService.architecturalFocus.join('\n')
      : ''
  )
  const [deliverables, setDeliverables] = useState<Array<{ title: string; description: string }>>(
    Array.isArray(initialService?.deliverables) ? initialService.deliverables : []
  )
  const [displayOrder, setDisplayOrder] = useState<number | string>(initialService?.displayOrder ?? 0)
  const [isPublished, setIsPublished] = useState(
    initialService?.isPublished !== undefined ? Boolean(initialService.isPublished) : true
  )

  const adminToast = useAdminToast()
  const aiStatus = useAiStatus()
  const [generatingAi, setGeneratingAi] = useState(false)
  const [confirmOverwrite, setConfirmOverwrite] = useState(false)
  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<{
    tagline: string
    description: string
    heroDescription: string
    metaTitle: string
    metaDescription: string
  } | null>(null)
  const [aiFeedback, setAiFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [toastState, setToastState] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const setToast = (t: { type: 'success' | 'error'; message: string } | null) => {
    setToastState(t)
    if (t) {
      if (t.type === 'success') adminToast.success(t.message)
      else adminToast.error(t.message)
    }
  }
  const toast = toastState

  const handleNameChange = (val: string) => {
    setName(val)
    if (autoSlug) {
      setSlug(
        val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)+/g, '')
      )
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setToast(null)

    const payload = {
      name,
      slug,
      subtitle,
      tagline,
      description,
      heroDescription,
      metaTitle,
      metaDescription,
      image,
      videoUrl,
      deliverablesVideoUrl,
      deliverablesImageUrl,
      deliverablesSubtitle,
      deliverablesBannerHeading,
      deliverablesBannerSubtext,
      deliverablesBannerEyebrow,
      architecturalFocus: architecturalFocusText
        .split('\n')
        .map((line: string) => line.trim())
        .filter(Boolean),
      deliverables: deliverables
        .map((d) => ({ title: d.title.trim(), description: d.description.trim() }))
        .filter((d) => d.title || d.description),
      displayOrder: Number(displayOrder),
      isPublished,
    }

    try {
      const endpoint = isEditing
        ? `/api/admin/services/${initialService.id}`
        : `/api/admin/services`
      const method = isEditing ? 'PATCH' : 'POST'

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()

      if (!res.ok) {
        setToast({ type: 'error', message: data.error || 'Failed to save service' })
        setSaving(false)
        return
      }

      setToast({ type: 'success', message: `Service ${isEditing ? 'updated' : 'created'} successfully!` })

      setTimeout(() => {
        router.push('/admin/services')
        router.refresh()
      }, 700)
    } catch {
      setToast({ type: 'error', message: 'Network error saving service' })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!isEditing) return
    setDeleting(true)

    try {
      const res = await fetch(`/api/admin/services/${initialService.id}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        router.push('/admin/services')
        router.refresh()
      } else {
        const data = await res.json()
        setToast({ type: 'error', message: data.error || 'Failed to delete service' })
        setShowDeleteConfirm(false)
        setDeleting(false)
      }
    } catch {
      setToast({ type: 'error', message: 'Network error deleting service' })
      setDeleting(false)
    }
  }

  const runGenerateServiceAi = async (confirmed = false) => {
    if (!name.trim()) {
      setAiFeedback({ type: 'error', message: 'Enter Service Name first.' })
      return
    }

    const hasExisting = Boolean(
      tagline.trim() ||
        description.trim() ||
        heroDescription.trim() ||
        metaTitle.trim() ||
        metaDescription.trim()
    )
    if (hasExisting && !confirmed) {
      setConfirmOverwrite(true)
      setAiFeedback(null)
      return
    }

    setConfirmOverwrite(false)
    setGeneratingAi(true)
    setAiFeedback(null)

    try {
      const res = await fetch('/api/ai/generate-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          entity: 'service',
          fields: ['tagline', 'description', 'heroDescription', 'meta'],
          context: {
            name: name.trim(),
            subtitle: subtitle.trim() || null,
            architecturalFocus: architecturalFocusText
              .split('\n')
              .map((line: string) => line.trim())
              .filter(Boolean),
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const retryMsg = data?.retryAfter ? ` (retry in ${data.retryAfter}s)` : ''
        setAiFeedback({
          type: 'error',
          message: `${data?.error || 'AI generation failed.'}${retryMsg}`,
        })
        return
      }

      setAiUndoSnapshot({
        tagline,
        description,
        heroDescription,
        metaTitle,
        metaDescription,
      })
      if (typeof data.tagline === 'string') setTagline(data.tagline)
      if (typeof data.description === 'string') setDescription(data.description)
      if (typeof data.heroDescription === 'string') setHeroDescription(data.heroDescription)
      if (typeof data.metaTitle === 'string') setMetaTitle(data.metaTitle)
      if (typeof data.metaDescription === 'string') setMetaDescription(data.metaDescription)
      setAiFeedback({
        type: 'success',
        message: 'Apex AI drafted Tagline, Descriptions, and SEO Meta fields (review before saving).',
      })
    } catch {
      setAiFeedback({ type: 'error', message: 'Network error calling Apex AI.' })
    } finally {
      setGeneratingAi(false)
    }
  }

  const handleUndoServiceAi = () => {
    if (!aiUndoSnapshot) return
    setTagline(aiUndoSnapshot.tagline)
    setDescription(aiUndoSnapshot.description)
    setHeroDescription(aiUndoSnapshot.heroDescription)
    setMetaTitle(aiUndoSnapshot.metaTitle)
    setMetaDescription(aiUndoSnapshot.metaDescription)
    setAiUndoSnapshot(null)
    setAiFeedback(null)
  }

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-lg shadow-xl border text-xs font-mono transition-all animate-in slide-in-from-bottom-2 ${
            toast.type === 'success'
              ? 'bg-[#0B1528] border-emerald-500/40 text-emerald-300'
              : 'bg-[#0B1528] border-rose-500/40 text-rose-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2 text-gray-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <Link
            href="/admin/services"
            className="text-gray-400 hover:text-white flex items-center gap-1.5 text-xs font-mono mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Services
          </Link>
          <h1 className="text-2xl font-display font-medium text-white tracking-wide">
            {isEditing ? `Edit: ${initialService.name}` : 'New Service Pillar'}
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Configure architectural sectors, editorial narratives, and associated video reels.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isEditing && (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="px-3.5 py-2 rounded-lg bg-rose-500/10 border border-rose-500/20 hover:border-rose-500/40 text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}

          <button
            onClick={handleSubmit}
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#CBD5E1] hover:bg-white text-[#040810] text-xs font-medium tracking-wide flex items-center gap-2 shadow-[0_0_15px_rgba(203,213,225,0.15)] disabled:opacity-50 transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Service'}</span>
          </button>
        </div>
      </div>

      {/* Form Fields */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
              Service Information
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {aiUndoSnapshot && (
                <button
                  type="button"
                  onClick={handleUndoServiceAi}
                  className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[10px] font-mono text-gray-300 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Undo Copy</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => runGenerateServiceAi()}
                disabled={!aiStatus.text || generatingAi || !name.trim()}
                title={
                  !aiStatus.text
                    ? "AI assistant isn't configured"
                    : !name.trim()
                      ? 'Enter Service Name first'
                      : 'Draft Tagline, Descriptions, and SEO Meta tags with Apex AI'
                }
                className={APEX_AI_BUTTON_CLASS}
                style={APEX_AI_BUTTON_STYLE}
              >
                {generatingAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#202124]" />
                ) : (
                  <ApexAiLogoIcon size={14} />
                )}
                <span>{generatingAi ? 'Drafting...' : 'Use Apex AI — Draft Copy & SEO'}</span>
              </button>
            </div>
          </div>

          {confirmOverwrite && (
            <div className="p-3 rounded-lg bg-[#0B1528] border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-amber-200 font-mono text-[11px]">
                Existing Tagline, Descriptions, or SEO text will be replaced. Continue?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmOverwrite(false)}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-gray-300 text-[11px] font-mono cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => runGenerateServiceAi(true)}
                  className="px-2.5 py-1 rounded bg-[#7DD3FC] text-[#040810] font-semibold text-[11px] font-mono cursor-pointer"
                >
                  Confirm Replace
                </button>
              </div>
            </div>
          )}

          {aiFeedback && (
            <div
              className={`px-3 py-2 rounded-lg border text-[11px] font-mono flex items-center justify-between gap-2 ${
                aiFeedback.type === 'success'
                  ? 'bg-[#F5EFE6] border-[#D6C7B2] text-[#0B1325]'
                  : 'bg-rose-950/70 border-rose-500/40 text-rose-300'
              }`}
            >
              <span>{aiFeedback.message}</span>
              <button
                type="button"
                onClick={() => setAiFeedback(null)}
                className={`${aiFeedback.type === 'success' ? 'text-[#0B1325]/60 hover:text-[#0B1325]' : 'text-gray-400 hover:text-white'} font-bold cursor-pointer`}
              >
                ×
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">Service Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Luxury Villas"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">Slug URL *</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value)
                  setAutoSlug(false)
                }}
                placeholder="e.g. luxury-villas"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-[#7DD3FC] font-mono placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">Subtitle</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Architectural Masterpieces"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="e.g. Bespoke sanctuary residences"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-mono text-gray-300 mb-1.5">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of service pillar..."
                className="w-full bg-[#040810] border border-white/10 rounded-lg p-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-mono text-gray-300 mb-1.5">Hero Editorial Description</label>
              <textarea
                rows={3}
                value={heroDescription}
                onChange={(e) => setHeroDescription(e.target.value)}
                placeholder="Full hero editorial displayed on /services/[slug]..."
                className="w-full bg-[#040810] border border-white/10 rounded-lg p-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div className="md:col-span-2 pt-2 border-t border-white/10 grid grid-cols-1 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-mono text-gray-300">Meta Title</label>
                  <span className="text-[11px] font-mono text-gray-400">
                    Ideal length: ~60 characters ({metaTitle.length}/60)
                  </span>
                </div>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="Optional SEO title (defaults to service name)"
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-mono text-gray-300">Meta Description</label>
                  <span className="text-[11px] font-mono text-gray-400">
                    Ideal length: ~155 characters ({metaDescription.length}/155)
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder="Optional SEO description (defaults to service description)"
                  className="w-full bg-[#040810] border border-white/10 rounded-lg p-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Media & Ordering */}
        <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-5">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
            Media & Presentation
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <MediaField
              label="Service Cover Image"
              value={image}
              onChange={setImage}
              folder="services"
              accept="image/*"
              placeholder="/images/services/luxury-villas.jpg"
            />

            <MediaField
              label="Service Video Reel URL"
              value={videoUrl}
              onChange={setVideoUrl}
              folder="services"
              accept="video/mp4"
              placeholder="/videos/services/villas.mp4"
            />

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">Display Order</label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                placeholder="1"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="rounded border-white/20 text-emerald-400 focus:ring-0"
                />
                <span className="text-xs font-medium text-white">Active in Services Pillar</span>
              </label>
            </div>
          </div>
        </div>

        {/* Architectural Focus & Deliverables */}
        <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC] flex items-center gap-2">
                <Layout className="w-4 h-4 text-[#7DD3FC]" />
                <span>Editorial Architecture & Structured Deliverables</span>
              </h2>
              <p className="text-[11px] text-gray-400 mt-1">
                Configure the dedicated Structured Deliverables visual box, architectural pillars, and closing banner shown on the service page.
              </p>
            </div>
            <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-[#0B1528] border border-white/10 text-gray-300">
              Interactive Section 3
            </span>
          </div>

          {/* Section 3 Media: Deliverables Visual / Video */}
          <div className="space-y-4">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-gray-300 flex items-center gap-2">
              <Film className="w-3.5 h-3.5 text-sky-400" />
              <span>Deliverables Section Media (Large Visual / Video Box)</span>
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <MediaField
                label="Deliverables Video (Looping Reel)"
                value={deliverablesVideoUrl}
                onChange={setDeliverablesVideoUrl}
                folder="services"
                accept="video/mp4"
                placeholder="https://.../video.mp4"
              />

              <MediaField
                label="Deliverables Poster / Fallback Image"
                value={deliverablesImageUrl}
                onChange={setDeliverablesImageUrl}
                folder="services"
                accept="image/*"
                placeholder="https://.../image.jpg"
              />
            </div>

            {/* Live Visual Preview Container matching Mockup */}
            <div className="bg-[#040810] border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-gray-400">
                  Visual Box Live Preview
                </span>
                <span className="text-[10px] font-mono text-[#7DD3FC]">
                  {deliverablesVideoUrl ? 'Video Stream Active' : deliverablesImageUrl ? 'Static Image Active' : 'Placeholder Mode'}
                </span>
              </div>
              <div className="relative w-full h-36 sm:h-44 rounded-lg overflow-hidden border border-white/10 bg-[#0B1528] flex items-center justify-center">
                {deliverablesVideoUrl ? (
                  <video
                    key={deliverablesVideoUrl}
                    src={deliverablesVideoUrl}
                    poster={deliverablesImageUrl || undefined}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : deliverablesImageUrl ? (
                  <img
                    src={deliverablesImageUrl}
                    alt="Deliverables preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-center p-4">
                    <Film className="w-7 h-7 text-sky-400/50" />
                    <span className="text-xs font-sans text-gray-400 uppercase tracking-wider">
                      Large architectural visual / video
                    </span>
                    <span className="text-[10px] font-mono text-gray-500">
                      Upload an MP4 video or high-res image above to replace this placeholder.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Deliverables Section Text & Banners */}
          <div className="space-y-4 pt-2 border-t border-white/10">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-gray-300 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Deliverables Section Copy & Banner</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-mono text-gray-300 mb-1.5">
                  Deliverables Subtitle
                </label>
                <input
                  type="text"
                  value={deliverablesSubtitle}
                  onChange={(e) => setDeliverablesSubtitle(e.target.value)}
                  placeholder="Four pillars. One uncompromising standard."
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1.5">
                  Bottom Banner Eyebrow Tag
                </label>
                <input
                  type="text"
                  value={deliverablesBannerEyebrow}
                  onChange={(e) => setDeliverablesBannerEyebrow(e.target.value)}
                  placeholder="BEYOND THE ORDINARY"
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1.5">
                  Bottom Banner Heading
                </label>
                <input
                  type="text"
                  value={deliverablesBannerHeading}
                  onChange={(e) => setDeliverablesBannerHeading(e.target.value)}
                  placeholder="Architecture is only the beginning."
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-mono text-gray-300 mb-1.5">
                  Bottom Banner Subtext
                </label>
                <input
                  type="text"
                  value={deliverablesBannerSubtext}
                  onChange={(e) => setDeliverablesBannerSubtext(e.target.value)}
                  placeholder="Discover our approach to luxury residences."
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
                />
              </div>
            </div>
          </div>

          {/* Architectural Focus Points */}
          <div className="pt-2 border-t border-white/10">
            <label className="block text-xs font-mono text-gray-300 mb-1.5">
              Architectural Focus Points (one per line)
            </label>
            <textarea
              rows={3}
              value={architecturalFocusText}
              onChange={(e) => setArchitecturalFocusText(e.target.value)}
              placeholder={'Bespoke Masterplanning\nInfinity Horizon Engineering\nPrivate Dock & Helipad Provision'}
              className="w-full bg-[#040810] border border-white/10 rounded-lg p-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#7DD3FC]"
            />
          </div>

          {/* Structured Deliverables 4 Pillars List */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-xs font-mono text-gray-300">
                  Four Delivery Framework Pillars
                </label>
                <p className="text-[10px] text-gray-400 font-mono">
                  Configures the 2x2 grid cards displayed under the visual box.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeliverables((prev) => [...prev, { title: '', description: '' }])}
                className="px-3 py-1 rounded bg-[#0B1528] border border-white/15 text-[11px] font-mono text-[#7DD3FC] hover:text-white cursor-pointer"
              >
                + Add Deliverable
              </button>
            </div>

            {deliverables.length === 0 ? (
              <p className="text-[11px] text-gray-500 font-mono">
                No deliverables configured yet. Click &ldquo;+ Add Deliverable&rdquo; to add structured items.
              </p>
            ) : (
              <div className="space-y-2.5">
                {deliverables.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-[#040810] p-3 rounded-lg border border-white/10 items-center">
                    <span className="md:col-span-1 text-[11px] font-mono text-[#7DD3FC] font-semibold text-center">
                      0{idx + 1}
                    </span>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        setDeliverables((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row))
                        )
                      }
                      placeholder="Pillar title (e.g. Architectural Curation)"
                      className="md:col-span-4 bg-[#070E1C] border border-white/10 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
                    />
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        setDeliverables((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                        )
                      }
                      placeholder="Framework detail (e.g. PILLAR / DELIVERY FRAMEWORK)"
                      className="md:col-span-6 bg-[#070E1C] border border-white/10 rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
                    />
                    <button
                      type="button"
                      onClick={() => setDeliverables((prev) => prev.filter((_, i) => i !== idx))}
                      className="md:col-span-1 px-2 py-2 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs flex items-center justify-center cursor-pointer"
                      aria-label="Remove deliverable"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <Link href="/admin/services" className="text-xs font-mono text-gray-400 hover:text-white">
            ← Cancel and return
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-[#CBD5E1] hover:bg-white text-[#040810] text-xs font-medium tracking-wide flex items-center gap-2 shadow-[0_0_20px_rgba(203,213,225,0.2)] disabled:opacity-50 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Service'}</span>
          </button>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#070E1C] border border-rose-500/30 rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-sm font-semibold text-white">Confirm Deletion</h3>
            </div>
            <p className="text-xs text-gray-300 leading-relaxed">
              Are you sure you want to delete <strong className="text-white">{initialService?.name}</strong>?
              This will remove this category and disassociate it from properties.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/5">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-lg bg-[#0B1528] text-xs text-gray-300 hover:text-white border border-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs text-white font-medium disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

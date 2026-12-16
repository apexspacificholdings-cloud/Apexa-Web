'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Save,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Plus,
  HelpCircle,
  X,
  Sparkles,
  RotateCcw,
  Eye,
  Pencil,
  Loader2,
} from 'lucide-react'
import { useAdminToast } from './AdminToast'
import { useAiStatus } from '@/hooks/useAiStatus'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'
import MediaField from './MediaField'

interface FAQ {
  question: string
  answer: string
}

interface InsightFormProps {
  initialArticle?: any
}

const CATEGORIES = [
  'Dubai Real Estate',
  'Thailand Properties',
  'Malaysia & MM2H',
  'Australia Trophy Assets',
  'Georgia Market',
  'Family Office Advisory',
  'Tax & Cross-Border Legal',
  'Market Analysis',
]

export default function InsightForm({ initialArticle }: InsightFormProps) {
  const router = useRouter()
  const isEditing = Boolean(initialArticle?.id)

  const [title, setTitle] = useState(initialArticle?.title || '')
  const [slug, setSlug] = useState(initialArticle?.slug || '')
  const [autoSlug, setAutoSlug] = useState(!isEditing)
  const [category, setCategory] = useState(initialArticle?.category || 'Dubai Real Estate')
  const [excerpt, setExcerpt] = useState(initialArticle?.excerpt || '')
  const [content, setContent] = useState(initialArticle?.content || '')
  const [coverImageUrl, setCoverImageUrl] = useState(initialArticle?.coverImageUrl || '')
  const [authorName, setAuthorName] = useState(
    initialArticle?.authorName || 'Apex Pacific Advisory'
  )
  const [authorRole, setAuthorRole] = useState(
    initialArticle?.authorRole || 'Senior Acquisition Partner'
  )
  const [readTime, setReadTime] = useState(initialArticle?.readTime || '6 min read')
  const [isPublished, setIsPublished] = useState(
    initialArticle?.isPublished !== undefined ? Boolean(initialArticle.isPublished) : true
  )
  const [isFeatured, setIsFeatured] = useState(Boolean(initialArticle?.isFeatured))
  const [publishedAt, setPublishedAt] = useState(
    initialArticle?.publishedAt
      ? new Date(initialArticle.publishedAt).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
  )
  const [faqs, setFaqs] = useState<FAQ[]>(
    Array.isArray(initialArticle?.faqs) ? initialArticle.faqs : []
  )

  const adminToast = useAdminToast()
  const aiStatus = useAiStatus()
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiTopic, setAiTopic] = useState('')
  const [aiAudience, setAiAudience] = useState('')
  const [aiKeyPoints, setAiKeyPoints] = useState('')
  const [aiWebSearch, setAiWebSearch] = useState(true)
  const [aiLoading, setAiLoading] = useState(false)
  const [confirmOverwrite, setConfirmOverwrite] = useState(false)
  const [previewMarkdown, setPreviewMarkdown] = useState(false)
  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<{
    title: string
    slug: string
    excerpt: string
    content: string
    readTime: string
    faqs: FAQ[]
  } | null>(null)
  const [toastState, setToastState] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const setToast = (t: { type: 'success' | 'error'; message: string } | null) => {
    setToastState(t)
    if (t) {
      if (t.type === 'success') adminToast.success(t.message)
      else adminToast.error(t.message)
    }
  }
  const toast = toastState

  const generateSlug = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')
  }

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setTitle(val)
    if (autoSlug) {
      setSlug(generateSlug(val))
    }
  }

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0
  const calculatedReadTime = `${Math.max(1, Math.ceil(wordCount / 200))} min read`

  const runAiDraftArticle = async (confirmed = false) => {
    const effectiveTopic = aiTopic.trim() || title.trim()
    if (effectiveTopic.length < 3) {
      setToast({ type: 'error', message: 'Enter an article topic or headline idea first.' })
      return
    }
    const hasExisting = Boolean(title.trim() || content.trim() || excerpt.trim())
    if (hasExisting && !confirmed) {
      setConfirmOverwrite(true)
      return
    }

    setConfirmOverwrite(false)
    setAiLoading(true)
    try {
      const res = await fetch('/api/ai/generate-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          topic: effectiveTopic,
          category,
          ...(aiAudience.trim() ? { audience: aiAudience.trim() } : {}),
          ...(aiKeyPoints.trim() ? { keyPoints: aiKeyPoints.trim() } : {}),
          useWebSearch: aiWebSearch,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || `Failed to draft article (${res.status})`)
      }

      setAiUndoSnapshot({
        title,
        slug,
        excerpt,
        content,
        readTime,
        faqs: [...faqs],
      })

      setTitle(data.title || '')
      if (autoSlug) {
        setSlug(data.slug || generateSlug(data.title || ''))
      }
      setExcerpt(data.excerpt || '')
      setContent(data.content || '')
      setReadTime(data.readTime || '6 min read')
      if (Array.isArray(data.faqs)) {
        setFaqs(data.faqs)
      }
      setToast({
        type: 'success',
        message: 'Apex AI drafted the article, FAQs, and reading time. Review before saving.',
      })
    } catch (err: any) {
      setToast({ type: 'error', message: err?.message || 'Unable to draft article.' })
    } finally {
      setAiLoading(false)
    }
  }

  const handleUndoAiDraft = () => {
    if (!aiUndoSnapshot) return
    setTitle(aiUndoSnapshot.title)
    setSlug(aiUndoSnapshot.slug)
    setExcerpt(aiUndoSnapshot.excerpt)
    setContent(aiUndoSnapshot.content)
    setReadTime(aiUndoSnapshot.readTime)
    setFaqs(aiUndoSnapshot.faqs)
    setAiUndoSnapshot(null)
    setToast({ type: 'success', message: 'Restored previous article fields.' })
  }

  const renderMarkdownPreview = (md: string) => {
    if (!md.trim()) {
      return <p className="text-xs text-gray-500 italic">Nothing to preview yet.</p>
    }
    const renderInline = (text: string) =>
      text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={idx} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        )
      )

    return md.split('\n').map((line, i) => {
      const trimmed = line.trim()
      if (!trimmed) return <div key={i} className="h-2" />
      if (trimmed.startsWith('### ')) {
        return (
          <h4 key={i} className="text-sm font-semibold text-[#7DD3FC] pt-2">
            {renderInline(trimmed.slice(4))}
          </h4>
        )
      }
      if (trimmed.startsWith('## ')) {
        return (
          <h3 key={i} className="text-base font-display font-medium text-white pt-3 border-b border-white/10 pb-1">
            {renderInline(trimmed.slice(3))}
          </h3>
        )
      }
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return (
          <div key={i} className="flex items-start gap-2 text-xs text-gray-300 pl-2">
            <span className="text-[#7DD3FC] mt-0.5">•</span>
            <span>{renderInline(trimmed.slice(2))}</span>
          </div>
        )
      }
      return (
        <p key={i} className="text-xs text-gray-300 leading-relaxed">
          {renderInline(trimmed)}
        </p>
      )
    })
  }

  const addFAQ = () => {
    setFaqs([...faqs, { question: '', answer: '' }])
  }

  const updateFAQ = (idx: number, field: 'question' | 'answer', value: string) => {
    const updated = [...faqs]
    updated[idx][field] = value
    setFaqs(updated)
  }

  const removeFAQ = (idx: number) => {
    setFaqs(faqs.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !slug.trim() || !excerpt.trim() || !content.trim()) {
      setToast({ type: 'error', message: 'Title, slug, excerpt, and content are required.' })
      return
    }

    setSaving(true)
    setToast(null)

    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim(),
        category,
        excerpt: excerpt.trim(),
        content: content.trim(),
        coverImageUrl: coverImageUrl.trim() || null,
        authorName: authorName.trim(),
        authorRole: authorRole.trim() || null,
        readTime: readTime.trim() || calculatedReadTime,
        isPublished,
        isFeatured,
        publishedAt: new Date(publishedAt).toISOString(),
        faqs: faqs.filter((f) => f.question.trim() && f.answer.trim()),
      }

      const url = isEditing
        ? `/api/admin/insights/${initialArticle.id}`
        : '/api/admin/insights'
      const method = isEditing ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to save article')
      }

      setToast({
        type: 'success',
        message: isEditing ? 'Article updated successfully' : 'Article created successfully',
      })

      setTimeout(() => {
        router.push('/admin/insights')
        router.refresh()
      }, 1000)
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Error saving article' })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!isEditing || !window.confirm('Are you sure you want to delete this article?')) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/insights/${initialArticle.id}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        router.push('/admin/insights')
        router.refresh()
      } else {
        const err = await res.json()
        alert(err.error || 'Delete failed')
      }
    } catch {
      alert('Network error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl pb-20">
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
          <button type="button" onClick={() => setToast(null)} className="ml-2 text-gray-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <Link
            href="/admin/insights"
            className="text-gray-400 hover:text-white flex items-center gap-1.5 text-xs font-mono mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Insights
          </Link>
          <h1 className="text-2xl font-display font-medium text-white tracking-wide">
            {isEditing ? `Edit: ${initialArticle.title}` : 'Draft New Insight Article'}
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Publish institutional market research, foreign buyer guides, and SEO-structured FAQs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {aiUndoSnapshot && (
            <button
              type="button"
              onClick={handleUndoAiDraft}
              className="px-3 py-2 rounded-lg bg-[#070E1C] border border-white/15 hover:border-[#7DD3FC]/50 text-xs text-gray-200 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span>Undo AI Draft</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAiOpen((prev) => !prev)}
            disabled={!aiStatus.loading && !aiStatus.text}
            className={APEX_AI_BUTTON_CLASS}
            style={APEX_AI_BUTTON_STYLE}
          >
            <ApexAiLogoIcon size={15} />
            <span>Draft Article</span>
          </button>
          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || saving}
              className="px-3.5 py-2 rounded-lg bg-rose-500/10 border border-rose-500/20 hover:border-rose-500/40 text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deleting ? 'Deleting...' : 'Delete'}</span>
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#CBD5E1] hover:bg-white text-[#040810] text-xs font-medium tracking-wide flex items-center gap-2 shadow-[0_0_15px_rgba(203,213,225,0.15)] disabled:opacity-50 transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Article'}</span>
          </button>
        </div>
      </div>

      {/* Apex AI Draft Article Drawer */}
      {aiOpen && (
        <div className="bg-[#070E1C] border border-[#7DD3FC]/30 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#7DD3FC]" />
              <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
                Apex AI — Draft Article &amp; SEO FAQs
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setAiOpen(false)}
              className="text-gray-400 hover:text-white cursor-pointer"
              aria-label="Close Draft Article panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-mono text-gray-300 mb-1">
                Topic / Research Angle *
              </label>
              <input
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g. Dubai Golden Visa & Freehold Luxury Property Rules for Foreign Buyers in 2026"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-gray-300 mb-1">
                Target Audience (optional)
              </label>
              <input
                type="text"
                value={aiAudience}
                onChange={(e) => setAiAudience(e.target.value)}
                placeholder="e.g. UHNW Family Offices & Cross-Border Buyers"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-gray-300 mb-1">
                Key Points to Cover (optional)
              </label>
              <input
                type="text"
                value={aiKeyPoints}
                onChange={(e) => setAiKeyPoints(e.target.value)}
                placeholder="e.g. Freehold zones, DLD fees, escrow protections, yields"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={aiWebSearch}
                onChange={(e) => setAiWebSearch(e.target.checked)}
                className="rounded border-white/20 bg-[#040810]"
              />
              <span>Ground with live Web Research (Tavily)</span>
            </label>

            <div className="flex items-center gap-2">
              {confirmOverwrite ? (
                <>
                  <span className="text-[11px] text-amber-300 font-mono">
                    Replace existing fields?
                  </span>
                  <button
                    type="button"
                    onClick={() => runAiDraftArticle(true)}
                    disabled={aiLoading}
                    className="px-3 py-1.5 rounded-lg bg-[#F5EFE6] text-[#0B1325] text-xs font-semibold cursor-pointer"
                  >
                    Confirm Overwrite
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmOverwrite(false)}
                    className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-gray-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => runAiDraftArticle(false)}
                  disabled={aiLoading}
                  className="px-4 py-2 rounded-lg bg-[#F5EFE6] hover:bg-[#EDE4D6] text-[#0B1325] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Drafting Article...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Draft Article</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Title, Excerpt, Content */}
        <div className="lg:col-span-8 space-y-6">
          {/* Article Title & Slug Card */}
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-5">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
              Headline &amp; Search Metadata
            </h2>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">
                Article Headline / Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={handleTitleChange}
                placeholder="e.g. The Complete Guide to Buying Ultra-Luxury Real Estate in Dubai as a Foreign Investor"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-mono text-gray-300">
                  URL Slug (Permalink) *
                </label>
                <button
                  type="button"
                  onClick={() => setAutoSlug(!autoSlug)}
                  className="text-[11px] font-mono text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  {autoSlug ? 'Lock Slug' : 'Auto-Generate from Title'}
                </button>
              </div>
              <div className="flex items-center rounded-lg bg-[#040810] border border-white/10 overflow-hidden px-3.5 py-2.5 text-xs font-mono">
                <span className="text-gray-400 select-none">/insights/</span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setAutoSlug(false)
                    setSlug(generateSlug(e.target.value))
                  }}
                  className="flex-1 bg-transparent text-[#7DD3FC] focus:outline-none ml-1 placeholder-gray-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">
                Executive Excerpt / Abstract (Google Meta Description) *
              </label>
              <textarea
                required
                rows={3}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="A concise 2-3 sentence institutional summary of the publication. Appears on card previews and search engine snippets."
                className="w-full bg-[#040810] border border-white/10 rounded-lg p-3 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC] leading-relaxed"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-gray-400 mt-1.5">
                <span>Optimal for Google: 140–160 characters</span>
                <span className={excerpt.length >= 130 && excerpt.length <= 165 ? 'text-emerald-400 font-semibold' : ''}>
                  {excerpt.length} characters
                </span>
              </div>
            </div>
          </div>

          {/* Full Article Content Card */}
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
                  Article Body (Full Publication) *
                </h2>
                <span className="text-[11px] text-gray-400">
                  Use <code className="text-[#7DD3FC] font-mono">## Header</code> for main topics and <code className="text-[#7DD3FC] font-mono">- bullet</code> for lists.
                </span>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <div className="flex items-center rounded-lg bg-[#040810] border border-white/10 p-0.5 text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => setPreviewMarkdown(false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer transition ${
                      !previewMarkdown ? 'bg-[#7DD3FC]/20 text-[#7DD3FC]' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMarkdown(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer transition ${
                      previewMarkdown ? 'bg-[#7DD3FC]/20 text-[#7DD3FC]' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Preview Markdown</span>
                  </button>
                </div>
                <div className="text-[11px] font-mono px-2.5 py-1 rounded bg-[#040810] border border-white/10 text-gray-300">
                  {wordCount} words · {calculatedReadTime}
                </div>
              </div>
            </div>

            {previewMarkdown ? (
              <div className="w-full bg-[#040810] border border-white/10 rounded-lg p-4 min-h-[420px] max-h-[560px] overflow-y-auto space-y-2">
                {renderMarkdownPreview(content)}
              </div>
            ) : (
              <textarea
                required
                rows={22}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`## 1. Executive Summary & Market Context\nProvide clear market context and asset classes.\n\n## 2. Key Foreign Investor Regulations\nExplain freehold zones, sovereign approvals, and tax treatments.\n\n## 3. Step-by-Step Acquisition Process\n1. Private Mandate & Title Verification\n2. Escrow Structuring\n3. Sovereign Registration`}
                className="w-full bg-[#040810] border border-white/10 rounded-lg p-3.5 text-xs font-mono text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC] leading-relaxed min-h-[420px]"
              />
            )}

            <div className="flex items-center justify-between pt-1 text-[11px] font-mono">
              <span className="text-gray-400">Target: 1,500+ words for top Google rankings</span>
              <span className={wordCount >= 1500 ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                {wordCount >= 1500 ? 'Depth Target Reached' : `${1500 - wordCount} words to target`}
              </span>
            </div>
          </div>

          {/* FAQs (Structured Data) */}
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC] flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Frequently Asked Questions (FAQ Schema)</span>
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Google displays these as expandable dropdown rich results directly in search snippets.
                </p>
              </div>
              <button
                type="button"
                onClick={addFAQ}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-[#040810] text-[11px] font-mono uppercase tracking-wider text-white hover:border-[#7DD3FC] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add FAQ</span>
              </button>
            </div>

            {faqs.length === 0 ? (
              <div className="p-6 rounded-lg border border-dashed border-white/10 text-center text-xs text-gray-400 bg-[#040810]/60">
                No FAQs added yet. Click &quot;+ Add FAQ&quot; to attach question/answer pairs for Google rich results.
              </div>
            ) : (
              <div className="space-y-4">
                {faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg border border-white/10 bg-[#040810] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-semibold text-[#7DD3FC]">
                        FAQ #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFAQ(idx)}
                        className="text-rose-400 hover:text-rose-300 text-[11px] font-mono cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-gray-400 mb-1">Question</label>
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => updateFAQ(idx, 'question', e.target.value)}
                        placeholder="e.g. Can foreigners own 100% freehold property in Dubai?"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#070E1C] border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-gray-400 mb-1">Answer</label>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => updateFAQ(idx, 'answer', e.target.value)}
                        placeholder="e.g. Yes, foreigners of any nationality can purchase 100% freehold property in designated investment zones..."
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#070E1C] border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Settings, Category, Author, Image */}
        <div className="lg:col-span-4 space-y-6">
          {/* Publishing Controls Card */}
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
              Publishing Controls
            </h2>

            <label className="flex items-center justify-between cursor-pointer p-3 rounded-lg bg-[#040810] border border-white/10">
              <div>
                <span className="text-xs font-medium text-white block">Published Status</span>
                <span className="text-[11px] text-gray-400 block">
                  {isPublished ? 'Visible on live website' : 'Saved as private draft'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="w-4 h-4 accent-[#0B1320] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer p-3 rounded-lg bg-[#040810] border border-white/10">
              <div>
                <span className="text-xs font-medium text-white block">Featured Publication</span>
                <span className="text-[11px] text-gray-400 block">
                  Pinned to top of insights journal
                </span>
              </div>
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#0B1320] rounded cursor-pointer"
              />
            </label>

            <div className="pt-2 border-t border-white/10">
              <label className="block text-xs font-mono text-gray-300 mb-1.5">
                Publication Date
              </label>
              <input
                type="date"
                value={publishedAt}
                onChange={(e) => setPublishedAt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-lg bg-[#040810] border border-white/10 text-white focus:outline-none focus:border-[#7DD3FC] font-mono"
              />
            </div>
          </div>

          {/* Classification Card */}
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
              Classification
            </h2>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">
                Editorial Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-lg bg-[#040810] border border-white/10 text-white focus:outline-none focus:border-[#7DD3FC]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">
                Reading Duration
              </label>
              <input
                type="text"
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder="e.g. 6 min read"
                className="w-full px-3.5 py-2.5 text-xs rounded-lg bg-[#040810] border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC] font-mono"
              />
            </div>
          </div>

          {/* Author Details (E-E-A-T) Card */}
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
              Author &amp; Expertise (E-E-A-T)
            </h2>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">
                Author Name
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Apex Pacific Advisory"
                className="w-full px-3.5 py-2.5 text-xs rounded-lg bg-[#040810] border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1.5">
                Author Role / Title
              </label>
              <input
                type="text"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="Senior Acquisition Partner"
                className="w-full px-3.5 py-2.5 text-xs rounded-lg bg-[#040810] border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>
          </div>

          {/* Cover Media Card */}
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
              Cover Image
            </h2>

            <MediaField
              label="Upload from Explorer, Pick from R2 Media Library, or Paste URL"
              value={coverImageUrl}
              onChange={setCoverImageUrl}
              accept="image/*"
              folder="general"
              mediaRole="OTHER"
              placeholder="https://... or /images/..."
            />
          </div>
        </div>
      </div>
    </form>
  )
}

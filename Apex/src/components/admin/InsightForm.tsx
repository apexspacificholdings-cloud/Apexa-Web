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
} from 'lucide-react'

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

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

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
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl mx-auto pb-20">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/insights"
            className="p-2.5 rounded-xl bg-white border-2 border-slate-300 text-slate-800 hover:text-black hover:bg-slate-100 transition-colors shadow-sm font-bold"
          >
            <ArrowLeft size={16} />
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-sky-400 font-bold">
                Website CMS
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-slate-200 font-semibold">
                {isEditing ? 'Edit Publication' : 'New Publication'}
              </span>
            </div>
            <h1 className="text-2xl font-bold font-serif text-white tracking-tight">
              {isEditing ? `Edit: ${initialArticle.title}` : 'Draft New Insight Article'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/20 text-red-100 text-xs font-mono uppercase tracking-wider hover:bg-red-500/30 transition-colors font-semibold"
            >
              <Trash2 size={13} />
              <span>{deleting ? 'Deleting...' : 'Delete'}</span>
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-sky-400 text-slate-950 text-xs font-mono uppercase tracking-wider font-bold hover:bg-sky-300 transition-all shadow-lg shadow-sky-500/30 active:scale-98"
          >
            <Save size={14} />
            <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Article'}</span>
          </button>
        </div>
      </div>

      {/* Toast Alert */}
      {toast && (
        <div
          className={`p-4 rounded-xl border-2 flex items-center gap-3 text-xs font-bold shadow-lg ${
            toast.type === 'success'
              ? 'border-emerald-500 bg-emerald-950 text-emerald-100'
              : 'border-red-500 bg-red-950 text-red-100'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Title, Excerpt, Content */}
        <div className="lg:col-span-8 space-y-6">
          {/* Article Title & Slug Card */}
          <div className="p-6 sm:p-7 rounded-2xl border border-slate-600/90 bg-[#131E32] shadow-xl space-y-5">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 mb-2 font-bold">
                Article Headline / Title <span className="text-sky-400">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={handleTitleChange}
                placeholder="e.g. The Complete Guide to Buying Ultra-Luxury Real Estate in Dubai as a Foreign Investor"
                className="w-full px-4 py-3 text-base rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-serif font-bold placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200 shadow-sm transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-mono uppercase tracking-wider text-slate-100 font-bold">
                  URL Slug (Permalink) <span className="text-sky-400">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setAutoSlug(!autoSlug)}
                  className="text-xs font-mono text-sky-400 hover:text-sky-300 hover:underline font-bold"
                >
                  {autoSlug ? 'Lock Slug' : 'Auto-Generate from Title'}
                </button>
              </div>
              <div className="flex items-center rounded-xl bg-white border-2 border-slate-300 overflow-hidden px-4 py-2.5 text-xs font-mono text-slate-900 shadow-sm">
                <span className="text-slate-600 font-bold select-none">/insights/</span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setAutoSlug(false)
                    setSlug(generateSlug(e.target.value))
                  }}
                  className="flex-1 bg-transparent text-sky-700 font-bold focus:outline-none ml-1 placeholder-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 mb-2 font-bold">
                Executive Excerpt / Abstract (Google Meta Description) <span className="text-sky-400">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="A concise 2-3 sentence institutional summary of the publication. Appears on card previews and search engine snippets."
                className="w-full px-4 py-3 text-sm rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-medium placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200 leading-relaxed font-sans shadow-sm transition-colors"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-200 mt-1.5 font-bold">
                <span>Optimal for Google: 140–160 characters</span>
                <span className={excerpt.length >= 130 && excerpt.length <= 165 ? 'text-emerald-400 font-bold' : 'text-slate-200'}>
                  {excerpt.length} characters
                </span>
              </div>
            </div>
          </div>

          {/* Full Article Content Card */}
          <div className="p-6 sm:p-7 rounded-2xl border border-slate-600/90 bg-[#131E32] shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-slate-700">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 font-bold">
                  Article Body (Full Publication) <span className="text-sky-400">*</span>
                </label>
                <span className="text-xs text-slate-200 font-sans">
                  Use <code className="text-sky-300 font-mono font-semibold">## Header</code> for main topics and <code className="text-sky-300 font-mono font-semibold">- bullet</code> for lists.
                </span>
              </div>
              <div className="text-xs font-mono px-3 py-1.5 rounded-lg bg-white border-2 border-slate-300 text-slate-950 font-bold self-start sm:self-auto shadow-sm">
                {wordCount} words · {calculatedReadTime}
              </div>
            </div>

            <textarea
              required
              rows={22}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`## 1. Executive Summary & Market Context\nProvide clear market context and asset classes.\n\n## 2. Key Foreign Investor Regulations\nExplain freehold zones, sovereign approvals, and tax treatments.\n\n## 3. Step-by-Step Acquisition Process\n1. Private Mandate & Title Verification\n2. Escrow Structuring\n3. Sovereign Registration`}
              className="w-full px-4 py-4 text-sm font-mono rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-medium placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200 leading-relaxed shadow-sm transition-colors min-h-[420px]"
            />

            <div className="flex items-center justify-between pt-2 text-xs font-mono">
              <span className="text-slate-200 font-medium">💡 Target: 1,500+ words for top Google rankings</span>
              <span className={wordCount >= 1500 ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                {wordCount >= 1500 ? '✓ Depth Target Reached' : `${1500 - wordCount} words to target`}
              </span>
            </div>
          </div>

          {/* FAQs (Structured Data) */}
          <div className="p-6 sm:p-7 rounded-2xl border border-slate-600/90 bg-[#131E32] shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-700">
              <div>
                <h3 className="text-sm font-serif font-bold text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-sky-400" />
                  <span>Frequently Asked Questions (FAQ Schema)</span>
                </h3>
                <p className="text-xs text-slate-200 font-sans mt-0.5">
                  Google displays these as expandable dropdown rich results directly in search snippets.
                </p>
              </div>
              <button
                type="button"
                onClick={addFAQ}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-slate-300 bg-white text-xs font-mono uppercase tracking-wider text-slate-900 hover:bg-slate-100 transition-colors font-bold shadow-sm"
              >
                <Plus size={12} />
                <span>Add FAQ</span>
              </button>
            </div>

            {faqs.length === 0 ? (
              <div className="p-6 rounded-xl border-2 border-dashed border-slate-600 text-center text-xs text-slate-200 bg-[#1A263D]">
                No FAQs added yet. Click &quot;+ Add FAQ&quot; to attach question/answer pairs for Google rich results.
              </div>
            ) : (
              <div className="space-y-4">
                {faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-600 bg-[#182740] space-y-3 shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-sky-300">FAQ #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeFAQ(idx)}
                        className="text-red-300 hover:text-red-200 text-xs font-bold transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-slate-200 font-bold mb-1">Question</label>
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => updateFAQ(idx, 'question', e.target.value)}
                        placeholder="e.g. Can foreigners own 100% freehold property in Dubai?"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white border-2 border-slate-300 text-slate-900 font-semibold placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-slate-200 font-bold mb-1">Answer</label>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => updateFAQ(idx, 'answer', e.target.value)}
                        placeholder="e.g. Yes, foreigners of any nationality can purchase 100% freehold property in designated investment zones..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg bg-white border-2 border-slate-300 text-slate-900 font-semibold placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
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
          <div className="p-6 rounded-2xl border border-slate-600/90 bg-[#131E32] shadow-xl space-y-5">
            <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400 font-bold pb-2 border-b border-slate-700">
              Publishing Controls
            </h3>

            <div>
              <label className="flex items-center justify-between cursor-pointer p-3 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-50 transition-colors shadow-sm">
                <div>
                  <span className="text-xs font-bold text-slate-950 block">Published Status</span>
                  <span className="text-[11px] text-slate-600 font-medium block">
                    {isPublished ? 'Visible on live website' : 'Saved as private draft'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-5 h-5 accent-sky-500 rounded cursor-pointer"
                />
              </label>
            </div>

            <div>
              <label className="flex items-center justify-between cursor-pointer p-3 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-50 transition-colors shadow-sm">
                <div>
                  <span className="text-xs font-bold text-slate-950 block">Featured Publication</span>
                  <span className="text-[11px] text-slate-600 font-medium block">
                    Pinned to the top of the insights journal
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-5 h-5 accent-sky-500 rounded cursor-pointer"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-slate-700">
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 mb-1.5 font-bold">
                Publication Date
              </label>
              <input
                type="date"
                value={publishedAt}
                onChange={(e) => setPublishedAt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-bold focus:outline-none focus:border-sky-500 font-mono shadow-sm"
              />
            </div>
          </div>

          {/* Classification Card */}
          <div className="p-6 rounded-2xl border border-slate-600/90 bg-[#131E32] shadow-xl space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400 font-bold pb-2 border-b border-slate-700">
              Classification
            </h3>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 mb-1.5 font-bold">
                Editorial Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-bold focus:outline-none focus:border-sky-500 font-sans shadow-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-white text-slate-950">
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 mb-1.5 font-bold">
                Reading Duration
              </label>
              <input
                type="text"
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder="e.g. 6 min read"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-bold placeholder-slate-400 focus:outline-none focus:border-sky-500 font-mono shadow-sm"
              />
            </div>
          </div>

          {/* Author Details (E-E-A-T) Card */}
          <div className="p-6 rounded-2xl border border-slate-600/90 bg-[#131E32] shadow-xl space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400 font-bold pb-2 border-b border-slate-700">
              Author &amp; Expertise (E-E-A-T)
            </h3>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 mb-1.5 font-bold">
                Author Name
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Apex Pacific Advisory"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-bold placeholder-slate-400 focus:outline-none focus:border-sky-500 shadow-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-100 mb-1.5 font-bold">
                Author Role / Title
              </label>
              <input
                type="text"
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="Senior Acquisition Partner"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-bold placeholder-slate-400 focus:outline-none focus:border-sky-500 shadow-sm"
              />
            </div>
          </div>

          {/* Cover Media Card */}
          <div className="p-6 rounded-2xl border border-slate-600/90 bg-[#131E32] shadow-xl space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400 font-bold pb-2 border-b border-slate-700">
              Cover Image URL
            </h3>

            <div>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="https://... or /images/..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border-2 border-slate-300 text-slate-950 font-bold placeholder-slate-400 focus:outline-none focus:border-sky-500 font-mono shadow-sm"
              />
              <span className="text-xs text-slate-200 block mt-1.5 font-sans">
                Paste URL from Media Library or image link.
              </span>
            </div>

            {coverImageUrl && (
              <div className="rounded-xl overflow-hidden border-2 border-slate-300 aspect-video bg-slate-900 relative shadow-md">
                <img src={coverImageUrl} alt="Preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  )
}

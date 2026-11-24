'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Clock,
  Search,
} from 'lucide-react'

export interface InsightItem {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string
  coverImageUrl: string | null
  category: string
  authorName: string
  authorRole: string | null
  readTime: string | null
  isPublished: boolean
  isFeatured: boolean
  displayOrder: number
  publishedAt: string
  createdAt: string
  updatedAt: string
}

export default function InsightsListClient({
  initialArticles,
}: {
  initialArticles: InsightItem[]
}) {
  const [articles, setArticles] = useState<InsightItem[]>(initialArticles)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [itemToDelete, setItemToDelete] = useState<InsightItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const categories = Array.from(new Set(articles.map((a) => a.category).filter(Boolean)))

  const filteredArticles = articles.filter((a) => {
    if (statusFilter === 'PUBLISHED' && !a.isPublished) return false
    if (statusFilter === 'DRAFT' && a.isPublished) return false
    if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return (
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q)
      )
    }
    return true
  })

  const handleDelete = async () => {
    if (!itemToDelete) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/insights/${itemToDelete.id}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setArticles((prev) => prev.filter((a) => a.id !== itemToDelete.id))
        setItemToDelete(null)
      } else {
        const err = await res.json()
        alert(err.error || 'Failed to delete article')
      }
    } catch (err) {
      console.error('Delete error:', err)
      alert('Network error while deleting article')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-700">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-sky-400 font-bold">
              Website CMS
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-slate-200 font-semibold">
              Editorial &amp; Insights
            </span>
          </div>
          <h1 className="text-2xl font-bold font-serif text-white tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-sky-400" />
            <span>Insights &amp; Market Research</span>
          </h1>
          <p className="text-xs text-slate-200 mt-1 max-w-xl font-sans leading-relaxed">
            Manage high-authority editorial articles, foreign investment guides, and advisory publications. Content is stored in the database and powers Google rankings and AI citations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/insights"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-600 bg-[#131E32] text-xs font-mono uppercase tracking-wider text-slate-100 hover:text-white hover:bg-[#1E2E48] transition-colors shadow-sm font-semibold"
          >
            <span>Live Journal</span>
            <ExternalLink size={13} />
          </Link>
          <Link
            href="/admin/insights/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 text-xs font-mono uppercase tracking-wider font-bold hover:bg-sky-300 transition-all shadow-lg shadow-sky-500/25 active:scale-98"
          >
            <Plus size={14} />
            <span>New Article</span>
          </Link>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between p-4 rounded-2xl bg-[#131E32] border border-slate-600/90 shadow-xl">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, keyword, or slug..."
            className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl bg-[#1E2E48] border border-slate-500 text-white placeholder-slate-300 focus:outline-none focus:border-sky-400 focus:bg-[#25395A] font-sans shadow-inner"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex rounded-xl border border-slate-500 bg-[#1E2E48] p-1 shadow-inner">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors ${
                statusFilter === 'ALL'
                  ? 'bg-slate-700 text-white font-bold shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              All ({articles.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('PUBLISHED')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors ${
                statusFilter === 'PUBLISHED'
                  ? 'bg-emerald-500/30 text-emerald-200 font-bold border border-emerald-400/50'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Published
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('DRAFT')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors ${
                statusFilter === 'DRAFT'
                  ? 'bg-amber-500/30 text-amber-200 font-bold border border-amber-400/50'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Drafts
            </button>
          </div>

          {categories.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3.5 py-2.5 text-xs rounded-xl bg-[#1E2E48] border border-slate-500 text-slate-100 focus:outline-none focus:border-sky-400 font-mono shadow-inner font-medium"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c} className="bg-[#1E2E48] text-white">
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Articles Table */}
      {filteredArticles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-600 p-12 text-center bg-[#131E32] shadow-xl">
          <BookOpen className="w-12 h-12 text-sky-400 mx-auto mb-3 opacity-75" />
          <h3 className="text-base font-serif font-bold text-white mb-1.5">
            {articles.length === 0 ? 'No Articles in Database Yet' : 'No Matching Articles Found'}
          </h3>
          <p className="text-xs text-slate-200 max-w-md mx-auto mb-6 font-sans leading-relaxed">
            {articles.length === 0
              ? 'Click "New Article" to write your first keyword-targeted publication. It will be stored in PostgreSQL and live on the public website.'
              : 'Try clearing your search query or changing your filters.'}
          </p>
          {articles.length === 0 && (
            <Link
              href="/admin/insights/new"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-sky-400 text-slate-950 text-xs font-mono uppercase tracking-wider font-bold hover:bg-sky-300 transition-colors shadow-lg shadow-sky-500/25"
            >
              <Plus size={14} />
              <span>Create First Article</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="border border-slate-600/90 rounded-2xl overflow-hidden bg-[#131E32] shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-600 bg-[#182740] text-xs font-mono uppercase tracking-wider text-slate-100">
                  <th className="py-3.5 px-4 font-bold">Article</th>
                  <th className="py-3.5 px-4 font-bold">Category</th>
                  <th className="py-3.5 px-4 font-bold">Author / Read</th>
                  <th className="py-3.5 px-4 font-bold">Published</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/70 text-xs font-sans">
                {filteredArticles.map((article) => (
                  <tr key={article.id} className="hover:bg-[#1C2C47] transition-colors group">
                    <td className="py-4 px-4 max-w-sm">
                      <div className="flex items-start gap-3">
                        {article.coverImageUrl ? (
                          <img
                            src={article.coverImageUrl}
                            alt=""
                            className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-600 bg-slate-900 shadow-sm"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl shrink-0 border border-slate-600 bg-[#1E2E48] flex items-center justify-center text-sky-400">
                            <BookOpen size={18} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <Link
                            href={`/admin/insights/${article.id}`}
                            className="font-semibold text-white group-hover:text-sky-300 transition-colors line-clamp-1 block text-sm"
                          >
                            {article.title}
                          </Link>
                          <span className="text-xs font-mono text-sky-400 block truncate mt-0.5">
                            /insights/{article.slug}
                          </span>
                          <p className="text-xs text-slate-200 line-clamp-1 mt-0.5 font-light">
                            {article.excerpt}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className="inline-block px-3 py-1 rounded-lg text-xs font-mono uppercase tracking-wider bg-sky-500/20 text-sky-200 border border-sky-400/40 font-bold">
                        {article.category}
                      </span>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap text-slate-100">
                      <div className="text-xs font-semibold">{article.authorName}</div>
                      <div className="text-xs text-slate-300 font-mono mt-0.5 flex items-center gap-1">
                        <Clock size={12} />
                        <span>{article.readTime || '5 min read'}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap text-slate-200 font-mono text-xs font-medium">
                      {new Date(article.publishedAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      {article.isPublished ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-wider bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 font-bold">
                          <CheckCircle2 size={12} />
                          <span>Published</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-wider bg-amber-500/20 text-amber-200 border border-amber-400/40 font-bold">
                          <Clock size={12} />
                          <span>Draft</span>
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {article.isPublished && (
                          <Link
                            href={`/insights/${article.slug}`}
                            target="_blank"
                            className="p-2 rounded-xl border border-slate-600 bg-[#1E2E48] text-slate-200 hover:text-white hover:bg-slate-700 transition-colors shadow-sm"
                            title="View Public Page"
                          >
                            <ExternalLink size={14} />
                          </Link>
                        )}
                        <Link
                          href={`/admin/insights/${article.id}`}
                          className="p-2 rounded-xl border border-slate-600 bg-[#1E2E48] text-slate-200 hover:text-sky-300 hover:bg-slate-700 transition-colors shadow-sm"
                          title="Edit Article"
                        >
                          <Edit2 size={14} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setItemToDelete(article)}
                          className="p-2 rounded-xl border border-red-500/40 bg-red-500/15 text-red-200 hover:bg-red-500/30 transition-colors shadow-sm"
                          title="Delete Article"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#131E32] p-6 shadow-2xl text-white">
            <div className="flex items-center gap-3 mb-4 text-red-400">
              <Trash2 className="w-6 h-6" />
              <h3 className="font-serif text-lg font-bold">Delete Article</h3>
            </div>
            <p className="text-xs text-slate-100 leading-relaxed mb-4">
              Are you sure you want to permanently delete:
              <br />
              <strong className="text-white mt-1 block font-bold text-sm">
                &quot;{itemToDelete.title}&quot;
              </strong>
            </p>
            <p className="text-xs text-slate-300 mb-6 font-mono">
              This will remove the publication from the database and 404 the public URL.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl border border-slate-600 bg-[#1E2E48] text-xs font-mono uppercase tracking-wider text-slate-200 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-mono uppercase tracking-wider font-bold hover:bg-red-600 transition-colors shadow-lg shadow-red-500/25"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

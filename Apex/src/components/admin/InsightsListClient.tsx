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
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#7DD3FC]">
              Editorial &amp; Insights
            </span>
          </div>
          <h1 className="text-2xl font-display font-medium text-white tracking-wide">
            Insights &amp; Market Research
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Manage high-authority editorial articles, foreign investment guides, and advisory publications.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Link
            href="/insights"
            target="_blank"
            className="px-3.5 py-2.5 rounded-lg bg-[#070E1C] border border-white/10 text-xs font-mono text-gray-300 hover:text-white flex items-center gap-1.5 transition-colors"
          >
            <span>Live Journal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/admin/insights/new"
            className="px-4 py-2.5 rounded-lg bg-[#CBD5E1] hover:bg-white text-[#040810] text-xs font-medium tracking-wide flex items-center gap-2 shadow-[0_0_15px_rgba(203,213,225,0.15)] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Article</span>
          </Link>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between p-4 rounded-xl bg-[#070E1C] border border-white/10">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, keyword, or slug..."
            className="w-full pl-10 pr-4 py-2 text-xs rounded-lg bg-[#040810] border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
          />
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex rounded-lg border border-white/10 bg-[#040810] p-1">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-md text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-[#070E1C] text-white font-semibold shadow-sm'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              All ({articles.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('PUBLISHED')}
              className={`px-3 py-1.5 rounded-md text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                statusFilter === 'PUBLISHED'
                  ? 'bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/30'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Published
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('DRAFT')}
              className={`px-3 py-1.5 rounded-md text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                statusFilter === 'DRAFT'
                  ? 'bg-amber-500/15 text-amber-300 font-semibold border border-amber-500/30'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Drafts
            </button>
          </div>

          {categories.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg bg-[#040810] border border-white/10 text-white focus:outline-none focus:border-[#7DD3FC] font-mono"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Articles Table */}
      <div className="bg-[#070E1C] border border-white/10 rounded-xl overflow-hidden">
        {filteredArticles.length === 0 ? (
          <div className="p-12 text-center">
            <BookOpen className="w-10 h-10 text-gray-400 mx-auto mb-3 opacity-60" />
            <h3 className="text-sm font-medium text-white mb-1">
              {articles.length === 0 ? 'No Articles in Database Yet' : 'No Matching Articles Found'}
            </h3>
            <p className="text-xs text-gray-400 max-w-md mx-auto mb-5">
              {articles.length === 0
                ? 'Click "New Article" to write your first keyword-targeted publication.'
                : 'Try clearing your search query or changing your filters.'}
            </p>
            {articles.length === 0 && (
              <Link
                href="/admin/insights/new"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#CBD5E1] hover:bg-white text-[#040810] text-xs font-medium tracking-wide transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Article</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#040810]/70 text-gray-400 font-mono uppercase text-[10px] tracking-wider border-b border-white/5">
                <tr>
                  <th className="py-3 px-5">Article</th>
                  <th className="py-3 px-5">Category</th>
                  <th className="py-3 px-5">Author / Read</th>
                  <th className="py-3 px-5">Published</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredArticles.map((article) => (
                  <tr key={article.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-4 px-5 max-w-sm">
                      <div className="flex items-start gap-3">
                        {article.coverImageUrl ? (
                          <img
                            src={article.coverImageUrl}
                            alt=""
                            className="w-11 h-11 rounded-lg object-cover shrink-0 border border-white/10 bg-[#040810]"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg shrink-0 border border-white/10 bg-[#040810] flex items-center justify-center text-gray-400">
                            <BookOpen className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <Link
                            href={`/admin/insights/${article.id}`}
                            className="font-medium text-white hover:text-[#7DD3FC] transition-colors line-clamp-1 block text-sm"
                          >
                            {article.title}
                          </Link>
                          <span className="text-[11px] font-mono text-[#7DD3FC] block truncate mt-0.5">
                            /insights/{article.slug}
                          </span>
                          <p className="text-[11px] text-gray-400 line-clamp-1 mt-0.5">
                            {article.excerpt}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded bg-[#040810] border border-white/10 font-mono text-[11px] text-gray-300">
                        {article.category}
                      </span>
                    </td>

                    <td className="py-4 px-5 whitespace-nowrap">
                      <div className="text-white font-medium">{article.authorName}</div>
                      <div className="text-[11px] text-gray-400 font-mono mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{article.readTime || '5 min read'}</span>
                      </div>
                    </td>

                    <td className="py-4 px-5 whitespace-nowrap text-gray-400 font-mono">
                      {new Date(article.publishedAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>

                    <td className="py-4 px-5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase border ${
                          article.isPublished
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {article.isPublished ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span>{article.isPublished ? 'Published' : 'Draft'}</span>
                      </span>
                    </td>

                    <td className="py-4 px-5 text-right space-x-1 whitespace-nowrap">
                      {article.isPublished && (
                        <Link
                          href={`/insights/${article.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-white/[0.04] inline-flex items-center"
                          title="View Public Page"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                      )}
                      <Link
                        href={`/admin/insights/${article.id}`}
                        className="p-1.5 rounded-md text-gray-400 hover:text-[#7DD3FC] hover:bg-white/[0.04] inline-flex items-center"
                        title="Edit Article"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setItemToDelete(article)}
                        className="p-1.5 rounded-md text-gray-400 hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center cursor-pointer"
                        title="Delete Article"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#070E1C] p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-3 text-rose-400">
              <Trash2 className="w-5 h-5" />
              <h3 className="font-display text-lg font-medium text-white">Delete Article</h3>
            </div>
            <p className="text-xs text-gray-300 leading-relaxed mb-4">
              Are you sure you want to permanently delete:
              <br />
              <strong className="text-white mt-1 block font-medium text-sm">
                &quot;{itemToDelete.title}&quot;
              </strong>
            </p>
            <p className="text-[11px] text-gray-400 mb-6 font-mono">
              This will remove the publication from the database and 404 the public URL.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-lg border border-white/10 bg-[#040810] text-xs font-mono text-gray-300 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-mono font-medium hover:bg-rose-700 transition-colors cursor-pointer"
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

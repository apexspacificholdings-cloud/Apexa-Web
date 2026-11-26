'use client'

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastItem {
  id: string
  type: ToastType
  message: string
}

interface ToastContextType {
  toast: (type: ToastType, message: string) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export function useAdminToast() {
  const context = useContext(ToastContext)
  if (!context) {
    // Fallback if rendered outside provider
    return {
      toast: (type: ToastType, message: string) => {
        window.dispatchEvent(
          new CustomEvent('admin-toast', { detail: { type, message } })
        )
      },
      success: (message: string) => {
        window.dispatchEvent(
          new CustomEvent('admin-toast', { detail: { type: 'success', message } })
        )
      },
      error: (message: string) => {
        window.dispatchEvent(
          new CustomEvent('admin-toast', { detail: { type: 'error', message } })
        )
      },
      info: (message: string) => {
        window.dispatchEvent(
          new CustomEvent('admin-toast', { detail: { type: 'info', message } })
        )
      },
    }
  }
  return context
}

export function AdminToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const addToast = useCallback((type: ToastType, message: string) => {
    const id = Math.random().toString(36).substring(2, 9)
    const newToast: ToastItem = { id, type, message }

    setToasts((prev) => [...prev.slice(-3), newToast]) // Keep last 4 max

    // Auto-dismiss after 5 seconds
    setTimeout(() => {
      removeToast(id)
    }, 5000)
  }, [removeToast])

  // Listen to custom window events so any component can trigger toasts without prop-drilling
  useEffect(() => {
    const handleEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ type?: ToastType; message?: string }>
      if (customEvent.detail?.message) {
        addToast(customEvent.detail.type || 'info', customEvent.detail.message)
      }
    }

    window.addEventListener('admin-toast', handleEvent)
    return () => window.removeEventListener('admin-toast', handleEvent)
  }, [addToast])

  const success = useCallback((message: string) => addToast('success', message), [addToast])
  const error = useCallback((message: string) => addToast('error', message), [addToast])
  const info = useCallback((message: string) => addToast('info', message), [addToast])

  return (
    <ToastContext.Provider value={{ toast: addToast, success, error, info }}>
      {children}

      {/* Floating Viewport Toast Container (Fixed top-center / top-right, always visible without scrolling) */}
      <aside aria-label="Notifications" className="fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-md w-[calc(100vw-2.5rem)] pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl shadow-2xl border backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${
              t.type === 'success'
                ? 'bg-[#0B1E19]/95 border-emerald-500/50 text-emerald-100 shadow-[0_10px_30px_rgba(16,185,129,0.2)]'
                : t.type === 'error'
                ? 'bg-[#2A0E13]/95 border-rose-500/60 text-rose-100 shadow-[0_10px_30px_rgba(244,63,94,0.25)]'
                : 'bg-[#0B1528]/95 border-[#7DD3FC]/50 text-sky-100 shadow-[0_10px_30px_rgba(125,211,252,0.2)]'
            }`}
          >
            {t.type === 'success' && (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            {t.type === 'error' && (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            )}
            {t.type === 'info' && (
              <Info className="w-5 h-5 text-[#7DD3FC] shrink-0 mt-0.5" />
            )}

            <div className="flex-1 text-xs leading-relaxed font-medium">
              {t.message}
            </div>

            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="text-gray-400 hover:text-white p-1 -mr-1 -mt-1 rounded-md transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </aside>
    </ToastContext.Provider>
  )
}

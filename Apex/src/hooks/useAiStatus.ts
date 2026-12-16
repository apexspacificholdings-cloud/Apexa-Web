'use client'

import { useEffect, useState } from 'react'

export interface AiStatus {
  text: boolean
  vision: boolean
  loading: boolean
}

/**
 * Queries GET /api/ai/status once on mount so admin/agent forms
 * can enable or disable AI buttons gracefully without exposing keys.
 */
export function useAiStatus(): AiStatus {
  const [status, setStatus] = useState<AiStatus>({
    text: false,
    vision: false,
    loading: true,
  })

  useEffect(() => {
    let active = true

    fetch('/api/ai/status', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : { text: false, vision: false }))
      .then((data) => {
        if (!active) return
        setStatus({
          text: Boolean(data?.text),
          vision: Boolean(data?.vision),
          loading: false,
        })
      })
      .catch(() => {
        if (!active) return
        setStatus({ text: false, vision: false, loading: false })
      })

    return () => {
      active = false
    }
  }, [])

  return status
}

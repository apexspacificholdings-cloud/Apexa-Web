'use client'

import React, { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    const msg = error?.message || ''
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      msg.includes('Loading chunk') ||
      msg.includes('ChunkLoadError') ||
      msg.includes('Failed to fetch dynamically imported module')

    if (isChunkError && typeof window !== 'undefined') {
      const reloadKey = 'apex_chunk_reload_at'
      const lastReload = Number(sessionStorage.getItem(reloadKey) || 0)
      if (Date.now() - lastReload > 10000) {
        sessionStorage.setItem(reloadKey, String(Date.now()))
        window.location.reload()
      }
    }
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#040A1C',
          color: '#FFFFFF',
          fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif',
          padding: '24px',
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            textAlign: 'center',
            padding: '40px 28px',
            borderRadius: '20px',
            border: '1px solid rgba(184,199,230,0.22)',
            backgroundColor: '#071230',
          }}
        >
          <p
            style={{
              fontSize: '10px',
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color: '#B8C7E6',
              marginBottom: '12px',
            }}
          >
            Apex Pacific Holdings · System Notice
          </p>
          <h1 style={{ fontSize: '24px', fontWeight: 600, margin: '0 0 12px 0' }}>
            Platform Under Brief Maintenance
          </h1>
          <p style={{ fontSize: '14px', color: '#A8B8DA', lineHeight: 1.6, margin: '0 0 24px 0' }}>
            We are currently performing a brief update to enhance your browsing experience. Please refresh the page or return to our homepage.
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                reset()
                window.location.reload()
              }}
              style={{
                padding: '12px 24px',
                borderRadius: '999px',
                border: 'none',
                backgroundColor: '#0B1838',
                color: '#040A1C',
                fontSize: '12px',
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                cursor: 'pointer',
              }}
            >
              Refresh Page
            </button>
            <a
              href="/"
              style={{
                padding: '12px 24px',
                borderRadius: '999px',
                border: '1px solid rgba(184,199,230,0.22)',
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                textDecoration: 'none',
              }}
            >
              Return Home
            </a>
          </div>
          <p style={{ fontSize: '11px', color: '#8A9BBE', marginTop: '24px' }}>
            Assistance:{' '}
            <a href="mailto:contact@apexpacificholdings.com" style={{ color: '#B8C7E6' }}>
              contact@apexpacificholdings.com
            </a>
          </p>
        </div>
      </body>
    </html>
  )
}

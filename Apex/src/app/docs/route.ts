import { ApiReference } from '@scalar/nextjs-api-reference'
import { NextRequest, NextResponse } from 'next/server'
import { getAdminFromRequest } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const renderScalar = ApiReference({
  url: '/api/openapi',
  pageTitle: 'Apex Pacific Holdings — API Reference',
  theme: 'deepSpace',
  layout: 'modern',
  hideDownloadButton: false,
})

/**
 * GET /docs
 * Scalar API Reference documentation portal.
 * - In development: Directly accessible for interactive API exploration.
 * - In production: Protected behind Admin session authentication to prevent unauthorized internal endpoint inspection.
 */
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    const adminSession = await getAdminFromRequest(request)
    if (!adminSession) {
      const loginUrl = new URL('/admin/login', request.url)
      loginUrl.searchParams.set('redirect', '/docs')
      return NextResponse.redirect(loginUrl)
    }
  }

  const response: Response = (renderScalar as any)()
  
  // Set explicit Content-Security-Policy permitting Scalar scripts and fonts from jsdelivr
  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
      "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net data:",
      "img-src 'self' data: blob: https://*.cloudflare.com https://*.r2.cloudflarestorage.com https://*.r2.dev https://cdn.jsdelivr.net",
      "connect-src 'self' https://cdn.jsdelivr.net https://*.r2.cloudflarestorage.com https://*.r2.dev",
      "worker-src 'self' blob:",
      "frame-src 'self' data: blob: about:",
    ].join('; ')
  )

  return response
}

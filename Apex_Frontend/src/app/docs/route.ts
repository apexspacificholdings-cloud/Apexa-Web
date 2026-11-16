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

  return (renderScalar as any)()
}

import { NextRequest, NextResponse } from 'next/server'
import { generateOpenApiSpec } from '@/lib/openapi'
import { getAdminFromRequest } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/openapi
 * Returns OpenAPI 3.1.0 specification dynamically.
 * In development: includes all endpoints (Admin + Public).
 * In production: includes Admin endpoints only if caller presents a valid Admin session.
 */
export async function GET(request: NextRequest) {
  try {
    const origin = request.nextUrl.origin || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
    const adminSession = await getAdminFromRequest(request)
    const isDev = process.env.NODE_ENV !== 'production'
    const includeAdmin = isDev || Boolean(adminSession)

    const spec = generateOpenApiSpec({
      baseUrl: origin,
      includeAdminEndpoints: includeAdmin,
    })

    return NextResponse.json(spec, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': isDev ? 'no-cache, no-store' : 'public, s-maxage=300, stale-while-revalidate=600',
      },
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to generate OpenAPI specification', details: error?.message },
      { status: 500 }
    )
  }
}

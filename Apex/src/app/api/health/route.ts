import { NextResponse } from 'next/server'
import { checkSystemConnectivity } from '@/lib/connectivity'

export const dynamic = 'force-dynamic'

/**
 * GET /api/health
 * Infrastructure health and uptime probe.
 * Verifies Node.js runtime, PostgreSQL database, and Cloudflare R2 bucket connectivity.
 */
export async function GET() {
  try {
    const connectivity = await checkSystemConnectivity()
    const isHealthy = connectivity.database.status === 'CONNECTED'

    return NextResponse.json(
      {
        status: isHealthy ? 'healthy' : 'unhealthy',
        timestamp: connectivity.timestamp,
        uptimeSeconds: Math.floor(process.uptime()),
        checks: {
          database: {
            status: connectivity.database.status,
            latencyMs: connectivity.database.latencyMs,
          },
          r2Storage: {
            status: connectivity.r2Storage.status,
            latencyMs: connectivity.r2Storage.latencyMs,
          },
        },
      },
      { status: isHealthy ? 200 : 503 }
    )
  } catch (error: any) {
    console.error('[HEALTH_CHECK_FAILURE]', error)
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: 'System diagnostic probe failure',
      },
      { status: 503 }
    )
  }
}

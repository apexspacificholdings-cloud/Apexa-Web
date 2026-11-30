import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/live-check
 * Polling endpoint for real-time admin audio/visual alerts.
 * Returns current counts for pending agent submissions and unread client enquiries.
 */
export async function GET(request: NextRequest) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const [pendingSubmissions, newEnquiries] = await Promise.all([
      db.property.count({
        where: {
          submissionStatus: 'PENDING_REVIEW',
          isArchived: false,
        },
      }),
      db.enquiry.count({
        where: {
          status: 'NEW',
        },
      }),
    ])

    return NextResponse.json({
      success: true,
      pendingSubmissions,
      newEnquiries,
      totalAlerts: pendingSubmissions + newEnquiries,
    })
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Live check failed' }, { status: 500 })
  }
}

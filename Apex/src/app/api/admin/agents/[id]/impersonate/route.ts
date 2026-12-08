import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { signAgentToken, setAgentSessionCookie } from '@/lib/agent/agentAuth'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/agents/[id]/impersonate
 * Allows an authenticated Admin to open an Agent Portal session without entering
 * the agent's password. Leaves the Admin session cookie untouched.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const { id } = await params
    const agent = await db.agent.findUnique({
      where: { id },
      select: {
        id: true,
        agentCode: true,
        email: true,
        name: true,
        verificationStatus: true,
      },
    })

    if (!agent) {
      return NextResponse.json(
        { success: false, error: 'Agent not found.' },
        { status: 404 }
      )
    }

    if (agent.verificationStatus === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, error: 'Cannot log in as a suspended agent.' },
        { status: 403 }
      )
    }

    const token = await signAgentToken({
      id: agent.id,
      agentCode: agent.agentCode,
      email: agent.email,
      name: agent.name,
      verificationStatus: agent.verificationStatus,
      impersonatedByAdminEmail: adminOrRes.email,
    })

    await logAdminActivity({
      adminId: adminOrRes.id,
      adminEmail: adminOrRes.email,
      action: 'ADMIN_IMPERSONATED_AGENT',
      entityType: 'Agent',
      entityId: agent.id,
      summary: `Admin ${adminOrRes.email} logged into Agent Portal as ${agent.name} (${agent.agentCode})`,
    })

    const response = NextResponse.json({
      success: true,
      redirectUrl: '/agent/dashboard',
      agent: {
        id: agent.id,
        agentCode: agent.agentCode,
        name: agent.name,
        email: agent.email,
      },
    })

    setAgentSessionCookie(response, token)
    return response
  } catch (error) {
    console.error('Error impersonating agent:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to initialize agent session.' },
      { status: 500 }
    )
  }
}

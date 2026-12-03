import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export interface VerifiedAgentContext {
  id: string
  agentCode: string
  name: string
  email: string
  verificationStatus: string
}

/**
 * Verifies an authenticated AND VERIFIED agent session from the request.
 */
export async function requireVerifiedAgent(
  request: NextRequest
): Promise<VerifiedAgentContext | NextResponse> {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes as NextResponse

  const agentId = (agentOrRes as any).id
  const agent = await db.agent.findUnique({
    where: { id: agentId },
    select: {
      id: true,
      agentCode: true,
      name: true,
      email: true,
      verificationStatus: true,
    },
  })

  if (!agent) {
    return NextResponse.json({ success: false, error: 'Agent profile not found.' }, { status: 404 })
  }

  if (agent.verificationStatus !== 'VERIFIED') {
    return NextResponse.json(
      { success: false, error: 'Only verified agents can access Assigned Leads.' },
      { status: 403 }
    )
  }

  return agent
}

/**
 * Verifies a VERIFIED agent session and enforces strict lead ownership (assignedAgentId === agent.id).
 */
export async function requireVerifiedAgentLead(request: NextRequest, leadId: string) {
  const agentOrRes = await requireVerifiedAgent(request)
  if (agentOrRes instanceof NextResponse) return agentOrRes

  const lead = await db.lead.findUnique({
    where: { id: leadId },
  })

  if (!lead) {
    return NextResponse.json({ success: false, error: 'Lead not found.' }, { status: 404 })
  }

  if (lead.assignedAgentId !== agentOrRes.id) {
    return NextResponse.json(
      { success: false, error: 'Forbidden: You can only access leads assigned to your account.' },
      { status: 403 }
    )
  }

  return { agent: agentOrRes, lead }
}

import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export async function GET(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  try {
    const agent = await db.agent.findUnique({
      where: { id: (agentOrRes as any).id },
      select: {
        id: true,
        agentCode: true,
        name: true,
        email: true,
        phone: true,
        verificationStatus: true,
        locationCity: true,
        agencyName: true,
        defaultCommissionPct: true,
        govtIdUrl: true,
        licenseUrl: true,
        photoUrl: true,
        createdAt: true,
      },
    })

    if (!agent) {
      return NextResponse.json(
        { success: false, error: 'Agent profile not found.' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      agent: {
        ...agent,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
        createdAt: agent.createdAt.toISOString(),
      },
    })
  } catch (err: any) {
    console.error('Error fetching agent profile:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error fetching agent profile.' },
      { status: 500 }
    )
  }
}

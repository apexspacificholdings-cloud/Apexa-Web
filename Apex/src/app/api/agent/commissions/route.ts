import { NextRequest, NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { getAgentCommissionLedger } from '@/lib/agent/commissionLedger'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const period = searchParams.get('period') || 'all'

    const agent = await db.agent.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        verificationStatus: true,
        defaultCommissionPct: true,
      },
    })

    if (!agent) {
      return NextResponse.json({ error: 'Agent record not found' }, { status: 404 })
    }

    if (agent.verificationStatus !== 'VERIFIED') {
      return NextResponse.json(
        { error: 'Agent verification required to access commission ledger' },
        { status: 403 }
      )
    }

    const ledger = await getAgentCommissionLedger(
      agent.id,
      agent.defaultCommissionPct,
      period
    )

    return NextResponse.json(ledger)
  } catch (error) {
    console.error('Error fetching agent commissions:', error)
    return NextResponse.json(
      { error: 'Internal server error fetching commissions' },
      { status: 500 }
    )
  }
}

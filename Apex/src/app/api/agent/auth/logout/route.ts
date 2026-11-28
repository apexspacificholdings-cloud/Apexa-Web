import { NextResponse } from 'next/server'
import { clearAgentSessionCookie } from '@/lib/agent/agentAuth'

export async function POST() {
  const response = NextResponse.json({ success: true, message: 'Successfully logged out.' })
  clearAgentSessionCookie(response)
  return response
}

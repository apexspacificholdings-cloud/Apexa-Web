import { SignJWT, jwtVerify } from 'jose'
import { NextResponse } from 'next/server'
import { getSecretKey } from '@/lib/auth'
import { db } from '@/lib/db'

export const AGENT_SESSION_COOKIE_NAME = 'apex_agent_session'
export const DEFAULT_AGENT_SESSION_MAX_AGE = 7 * 86400 // 7 days

export interface AgentSession {
  id: string
  agentCode: string
  email: string
  name: string
  verificationStatus: 'UNVERIFIED' | 'PENDING_REVIEW' | 'VERIFIED' | 'SUSPENDED' | string
  [key: string]: any
}

function getMaxAge(): number {
  return parseInt(
    process.env.AGENT_SESSION_MAX_AGE || `${DEFAULT_AGENT_SESSION_MAX_AGE}`,
    10
  )
}

/**
 * Signs an Agent JWT token using the system secret key.
 */
export async function signAgentToken(payload: AgentSession): Promise<string> {
  const maxAge = getMaxAge()
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(getSecretKey())
}

/**
 * Verifies an Agent JWT token.
 */
export async function verifyAgentToken(token: string): Promise<AgentSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey())
    return payload as unknown as AgentSession
  } catch {
    return null
  }
}

function shouldSecureAgentCookie(): boolean {
  if (process.env.COOKIE_SECURE === 'false') return false
  if (process.env.COOKIE_SECURE === 'true') return true
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.FRONTEND_URI || ''
  if (siteUrl.startsWith('http://')) return false
  return process.env.NODE_ENV === 'production'
}

/**
 * Sets the HTTP-only cookie for the agent session.
 */
export function setAgentSessionCookie(response: NextResponse, token: string, isSecure?: boolean): void {
  const maxAge = getMaxAge()
  const secure = isSecure !== undefined ? isSecure : shouldSecureAgentCookie()
  response.cookies.set({
    name: AGENT_SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge,
  })
}

/**
 * Clears the agent session cookie.
 */
export function clearAgentSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: AGENT_SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: shouldSecureAgentCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}

/**
 * Extracts and decodes the Agent session from an incoming Request.
 */
export async function getAgentFromRequest(request: Request): Promise<AgentSession | null> {
  let token: string | undefined

  if ('cookies' in request && typeof (request as any).cookies?.get === 'function') {
    token = (request as any).cookies.get(AGENT_SESSION_COOKIE_NAME)?.value
  } else {
    const cookieHeader = request.headers.get('cookie') || ''
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${AGENT_SESSION_COOKIE_NAME}=([^;]*)`))
    if (match) {
      token = decodeURIComponent(match[1])
    }
  }

  // Fallback to Bearer token header if present
  if (!token) {
    const authHeader = request.headers.get('authorization')
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim()
    }
  }

  if (!token) return null
  return await verifyAgentToken(token)
}

/**
 * Guard requiring an active authenticated Agent session.
 * Re-validates against live PostgreSQL database to guarantee agent is not suspended.
 */
export async function requireAgent(request: Request): Promise<AgentSession | Response> {
  const session = await getAgentFromRequest(request)
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Agent login required.' }, { status: 401 })
  }

  try {
    const liveAgent = await db.agent.findUnique({
      where: { id: session.id },
      select: { id: true, agentCode: true, email: true, name: true, verificationStatus: true },
    })

    if (!liveAgent) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Agent record not found.' }, { status: 401 })
    }

    if (liveAgent.verificationStatus === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, error: 'Access denied: Your agent account has been suspended.' },
        { status: 403 }
      )
    }

    return {
      ...session,
      verificationStatus: liveAgent.verificationStatus,
    }
  } catch (err: any) {
    console.error('Error in requireAgent guard:', err)
    return NextResponse.json({ success: false, error: 'Internal server error verifying agent.' }, { status: 500 })
  }
}

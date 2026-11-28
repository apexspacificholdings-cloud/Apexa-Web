import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { signAgentToken, setAgentSessionCookie } from '@/lib/agent/agentAuth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { login, password } = body

    if (!login || typeof login !== 'string' || !login.trim()) {
      return NextResponse.json(
        { success: false, error: 'Agent ID or email address is required.' },
        { status: 400 }
      )
    }

    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Password is required.' },
        { status: 400 }
      )
    }

    const trimmedLogin = login.trim()
    const isCode = trimmedLogin.toUpperCase().startsWith('APX-AGT-')

    // Find agent by code or email
    const agent = await db.agent.findFirst({
      where: isCode
        ? { agentCode: trimmedLogin.toUpperCase() }
        : { email: trimmedLogin.toLowerCase() },
    })

    if (!agent) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials. Please verify your Agent ID or email.' },
        { status: 401 }
      )
    }

    // Verify account status
    if (agent.verificationStatus === 'SUSPENDED') {
      return NextResponse.json(
        { success: false, error: 'Access denied: Your agent account has been suspended. Please contact Apex administration.' },
        { status: 403 }
      )
    }

    // Verify password hash
    const isValid = await bcrypt.compare(password, agent.passwordHash)
    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials. Please verify your password.' },
        { status: 401 }
      )
    }

    // Generate JWT and session cookie
    const token = await signAgentToken({
      id: agent.id,
      agentCode: agent.agentCode,
      email: agent.email,
      name: agent.name,
      verificationStatus: agent.verificationStatus,
    })

    const response = NextResponse.json({
      success: true,
      agent: {
        id: agent.id,
        agentCode: agent.agentCode,
        name: agent.name,
        email: agent.email,
        phone: agent.phone,
        verificationStatus: agent.verificationStatus,
        locationCity: agent.locationCity,
        agencyName: agent.agencyName,
      },
    })

    const isHttps =
      request.nextUrl.protocol === 'https:' ||
      request.headers.get('x-forwarded-proto') === 'https'
    setAgentSessionCookie(response, token, isHttps)
    return response
  } catch (err: any) {
    console.error('Error in agent login:', err)
    return NextResponse.json(
      { success: false, error: 'An unexpected internal error occurred during authentication.' },
      { status: 500 }
    )
  }
}

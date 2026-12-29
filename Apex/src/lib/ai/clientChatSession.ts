import { SignJWT, jwtVerify } from 'jose'
import { NextResponse } from 'next/server'

export const CLIENT_CHAT_COOKIE = 'apex_client_chat_sid'
const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 14 // 14 days

function getChatCookieSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || 'apex_dev_client_chat_secret_min_32_chars_long'
  return new TextEncoder().encode(secret)
}

export async function signClientSessionCookie(sessionId: string): Promise<string> {
  return new SignJWT({ sid: sessionId, scope: 'CLIENT' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${COOKIE_MAX_AGE_SEC}s`)
    .sign(getChatCookieSecret())
}

export async function verifyClientSessionCookie(
  token: string | undefined
): Promise<string | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, getChatCookieSecret())
    if (payload.scope !== 'CLIENT' || typeof payload.sid !== 'string') {
      return null
    }
    return payload.sid
  } catch {
    return null
  }
}

export function readCookieFromRequest(req: Request, name: string): string | undefined {
  const cookieHeader = req.headers.get('cookie') || ''
  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim())
    }
  }
  return undefined
}

export async function getClientChatSessionIdFromRequest(
  req: Request
): Promise<string | null> {
  const token = readCookieFromRequest(req, CLIENT_CHAT_COOKIE)
  return verifyClientSessionCookie(token)
}

export async function attachClientSessionCookie(
  res: NextResponse,
  sessionId: string
): Promise<NextResponse> {
  const token = await signClientSessionCookie(sessionId)
  res.cookies.set(CLIENT_CHAT_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE_SEC,
  })
  return res
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim()
  return req.headers.get('x-real-ip')?.trim() || 'unknown'
}

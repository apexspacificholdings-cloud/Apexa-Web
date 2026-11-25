import { SignJWT, jwtVerify } from 'jose'

function getConsentSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'apex_dev_consent_fallback_secret_min_32_chars_long'
  return new TextEncoder().encode(secret)
}

export interface ConsentTokenPayload {
  email: string
  enquiryRef?: string
  purpose: 'WITHDRAW_CONSENT'
}

export async function createConsentToken(
  payload: { email: string; enquiryRef?: string },
  expiresIn: string = '30d'
): Promise<string> {
  return new SignJWT({
    email: payload.email.trim().toLowerCase(),
    enquiryRef: payload.enquiryRef || undefined,
    purpose: 'WITHDRAW_CONSENT',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getConsentSecret())
}

export async function verifyConsentToken(token: string): Promise<ConsentTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getConsentSecret())
    if (payload.purpose !== 'WITHDRAW_CONSENT' || typeof payload.email !== 'string') {
      return null
    }
    return {
      email: payload.email,
      enquiryRef: typeof payload.enquiryRef === 'string' ? payload.enquiryRef : undefined,
      purpose: 'WITHDRAW_CONSENT',
    }
  } catch {
    return null
  }
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return '***'
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`
  return `${local[0]}***${local[local.length - 1]}@${domain}`
}

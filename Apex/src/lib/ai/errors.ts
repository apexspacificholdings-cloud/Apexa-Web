import { NextResponse } from 'next/server'

/**
 * Custom application error for the AI Gateway.
 * Carries an HTTP status code, a safe user-facing message, and optional headers (e.g. Retry-After).
 */
export class AiError extends Error {
  status: number
  code: string
  retryAfter?: number

  constructor(
    status: number,
    message: string,
    opts?: { code?: string; retryAfter?: number }
  ) {
    super(message)
    this.name = 'AiError'
    this.status = status
    this.code = opts?.code || `AI_HTTP_${status}`
    this.retryAfter = opts?.retryAfter
  }
}

/**
 * Converts any thrown error (AiError or upstream LangChain/provider error)
 * into a clean, uniform JSON NextResponse without leaking stack traces or API keys.
 */
export function toResponse(err: unknown): NextResponse {
  if (err instanceof AiError) {
    const headers: Record<string, string> = {}
    if (err.retryAfter) {
      headers['Retry-After'] = String(err.retryAfter)
    }
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        ...(err.retryAfter ? { retryAfter: err.retryAfter } : {}),
      },
      { status: err.status, headers }
    )
  }

  const e = err as Record<string, any> | null | undefined
  const status = e?.status ?? e?.response?.status ?? e?.code

  if (status === 429) {
    return NextResponse.json(
      {
        error: 'AI service is busy. Please try again shortly.',
        code: 'AI_RATE_LIMITED',
        retryAfter: 30,
      },
      { status: 429, headers: { 'Retry-After': '30' } }
    )
  }

  if (status === 401 || status === 403) {
    console.error('[ai] Provider rejected credentials:', e?.message)
    return NextResponse.json(
      {
        error: 'AI service is temporarily unavailable.',
        code: 'AI_PROVIDER_AUTH_FAILED',
      },
      { status: 502 }
    )
  }

  if (
    status === 400 &&
    /image|vision|multimodal|modalit/i.test(String(e?.message ?? ''))
  ) {
    return NextResponse.json(
      {
        error: 'The configured AI model could not process this image.',
        code: 'AI_VISION_UNSUPPORTED',
      },
      { status: 422 }
    )
  }

  console.error('[ai] Unexpected error:', err)
  return NextResponse.json(
    {
      error: 'AI generation failed. Please try again.',
      code: 'AI_INTERNAL_ERROR',
    },
    { status: 500 }
  )
}

import { AiError } from './errors'

const PRIVATE_OR_LOCAL_HOST =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+|0\.0\.0\.0|\[::1\]|::1)$/i

const SECRET_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z_-]{20,}/,
  /AQ\.[0-9A-Za-z_-]{20,}/,
  /gsk_[0-9A-Za-z]{20,}/,
  /sk-[0-9A-Za-z_-]{20,}/,
  /postgresql:\/\/[^\s"']+/i,
]

const INTERNAL_CRM_TERMS: RegExp[] = [
  /\bownerExpectedPrice\b/i,
  /\bapexCommissionPct\b/i,
  /\bagentCommissionPct\b/i,
  /\bcommissionRatePerSqft\b/i,
  /\bestimatedCommission\b/i,
  /\badminFeedbackNotes\b/i,
  /\bconfidentialDocs\b/i,
]

/**
 * Wraps untrusted user-entered text in explicit XML-style delimiters
 * to prevent prompt-injection instructions from overriding the System Prompt.
 */
export function wrapUserInput(value: string, label = 'user_input'): string {
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_')
  const escaped = value
    .replace(new RegExp(`</?(?:${safeLabel}|user_input)>`, 'gi'), '')
    .trim()
  return `<${safeLabel}>\n${escaped}\n</${safeLabel}>`
}

/**
 * SSRF Guard for Gallery Vision:
 * - Only allows HTTPS URLs
 * - Blocks localhost, loopback, and private/link-local IPs
 * - Enforces the configured Cloudflare R2 public host (R2_PUBLIC_URL)
 */
export function validateR2ImageUrl(rawUrl: string): URL {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new AiError(400, 'Invalid image URL.', { code: 'AI_INVALID_IMAGE_URL' })
  }

  if (parsed.protocol !== 'https:') {
    throw new AiError(400, 'Only HTTPS image URLs are allowed.', {
      code: 'AI_INVALID_IMAGE_PROTOCOL',
    })
  }

  if (PRIVATE_OR_LOCAL_HOST.test(parsed.hostname)) {
    throw new AiError(400, 'Local or private network image URLs are blocked.', {
      code: 'AI_SSRF_BLOCKED',
    })
  }

  const r2PublicUrl = process.env.R2_PUBLIC_URL?.trim()
  if (r2PublicUrl) {
    let allowedHost: string
    try {
      allowedHost = new URL(r2PublicUrl).hostname.toLowerCase()
    } catch {
      allowedHost = ''
    }
    if (allowedHost && parsed.hostname.toLowerCase() !== allowedHost) {
      throw new AiError(
        400,
        'Image URL must belong to the configured Cloudflare R2 media domain.',
        { code: 'AI_UNTRUSTED_IMAGE_HOST' }
      )
    }
  } else if (
    !parsed.hostname.toLowerCase().endsWith('.r2.dev') &&
    !parsed.hostname.toLowerCase().endsWith('.r2.cloudflarestorage.com')
  ) {
    throw new AiError(
      400,
      'Image URL must be hosted on Cloudflare R2.',
      { code: 'AI_UNTRUSTED_IMAGE_HOST' }
    )
  }

  return parsed
}

/**
 * Output Leak Guardrail:
 * - Blocks any accidental secret/API key/DB URL in AI output.
 * - For client-facing outputs (e.g., CRM follow-ups, concierge), blocks internal-only CRM field leaks.
 */
export function assertNoOutputLeaks(
  outputText: string,
  opts: { allowInternalTerms?: boolean } = {}
): void {
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(outputText)) {
      console.error('[ai:guardrail] Blocked secret pattern in AI output')
      throw new AiError(502, 'AI output failed safety validation.', {
        code: 'AI_OUTPUT_LEAK_BLOCKED',
      })
    }
  }

  if (!opts.allowInternalTerms) {
    for (const term of INTERNAL_CRM_TERMS) {
      if (term.test(outputText)) {
        console.error('[ai:guardrail] Blocked internal CRM field in client-facing AI output')
        throw new AiError(502, 'AI output referenced restricted internal data.', {
          code: 'AI_INTERNAL_TERM_BLOCKED',
        })
      }
    }
  }
}

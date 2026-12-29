import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { AiError, toResponse } from '@/lib/ai/errors'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { sendClientHandoffEmail } from '@/lib/email'
import {
  getClientChatSessionIdFromRequest,
  getClientIp,
} from '@/lib/ai/clientChatSession'

export const dynamic = 'force-dynamic'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '')
}

/**
 * POST /api/public/ai/lead
 * Body: { name: string, phone: string, email?: string, website?: string (honeypot) }
 * Saves visitor contact details directly into the chat session & sends an SMTP email
 * to ADMIN_EMAIL. Does NOT automatically pollute the CRM Lead table — Admin verifies
 * the caller first and clicks "Add as Lead" inside /admin/apex-ai/chat.
 */
export async function POST(req: Request) {
  try {
    const ip = getClientIp(req)
    checkRateLimit(`public-client-lead:${ip}`, { limitPerMin: 6 })

    const body = await req.json().catch(() => ({}))

    // Silent honeypot drop for spam bots
    if (typeof body?.website === 'string' && body.website.trim().length > 0) {
      return NextResponse.json({ success: true })
    }

    const name = String(body?.name || '').trim()
    const rawPhone = String(body?.phone || '').trim()
    const email = String(body?.email || '').trim().toLowerCase() || null

    if (name.length < 2 || name.length > 120) {
      throw new AiError(400, 'Please enter your full name.', { code: 'INVALID_NAME' })
    }

    const phoneDigits = normalizePhoneDigits(rawPhone)
    if (phoneDigits.length < 7 || phoneDigits.length > 18) {
      throw new AiError(
        400,
        'Please enter a valid mobile number (including country code).',
        { code: 'INVALID_PHONE' }
      )
    }

    if (email && (!EMAIL_REGEX.test(email) || email.length > 180)) {
      throw new AiError(400, 'Please enter a valid email address.', {
        code: 'INVALID_EMAIL',
      })
    }

    const cleanPhone = rawPhone.replace(/[^\d+\s()-]/g, '').trim()

    const sessionId = await getClientChatSessionIdFromRequest(req)
    if (sessionId) {
      const session = await db.aiChatSession.findFirst({
        where: { id: sessionId, botScope: 'CLIENT' },
        select: {
          id: true,
          messages: {
            where: { role: 'system' },
            select: { metadata: true },
          },
        },
      })

      if (session) {
        const alreadySubmitted = session.messages.some(
          (m) =>
            (m.metadata as Record<string, unknown> | null)?.advisorFormState ===
            'SUBMITTED'
        )

        const contactSummary = email
          ? `${name} · ${cleanPhone} · ${email}`
          : `${name} · ${cleanPhone}`

        await db.aiChatSession.update({
          where: { id: session.id },
          data: {
            title: contactSummary,
          },
        })

        if (!alreadySubmitted) {
          await db.aiChatMessage.create({
            data: {
              sessionId: session.id,
              role: 'system',
              content: `Client shared contact details — Name: ${name} | Mobile: ${cleanPhone}${email ? ` | Email: ${email}` : ''}`,
              metadata: {
                advisorFormState: 'SUBMITTED',
                contactName: name,
                contactPhone: cleanPhone,
                contactEmail: email,
              },
            },
          })

          // Notify Admin via SMTP (once per session — no duplicates)
          void sendClientHandoffEmail({
            sessionId: session.id,
            visitorMessage:
              'Client provided their contact details via the website concierge. Review and click "Add as Lead" in Admin Chat if verified.',
            visitorName: name,
            visitorPhone: cleanPhone,
            visitorEmail: email,
            reason: 'CONTACT_PROVIDED',
          })
        }
      }
    }

    return NextResponse.json({
      success: true,
    })
  } catch (err) {
    return toResponse(err)
  }
}

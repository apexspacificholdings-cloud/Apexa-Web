import nodemailer from 'nodemailer'
import { createConsentToken } from '@/lib/consent-dpdp'

export interface EnquiryEmailData {
  enquiryRef: string
  name: string
  email: string
  phone: string
  serviceInterest?: string | null
  message?: string | null
  propertyId?: string | null
  propertyName?: string | null
  submittedAt?: Date | string
  ipAddress?: string | null
}

export function escapeHtml(str: string | null | undefined): string {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export function isSmtpConfigured(): boolean {
  const host = (process.env.SMTP_HOST || '').trim()
  const user = (process.env.SMTP_USER || '').trim()
  const pass = (process.env.SMTP_PASS || '').trim()
  return Boolean(host && user && pass)
}

function getTransporter() {
  const host = (process.env.SMTP_HOST || '').trim()
  const port = parseInt((process.env.SMTP_PORT || '587').trim(), 10)
  const user = (process.env.SMTP_USER || '').trim()
  const pass = (process.env.SMTP_PASS || '').trim()

  if (!host || !user || !pass) {
    return null
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  })
}

/**
 * Sends notification email to internal administrator
 */
export async function sendEnquiryNotification(enquiry: EnquiryEmailData): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.INITIAL_ADMIN_EMAIL || 'admin@apexpacificholdings.com'
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP credentials not configured. Enquiry [${enquiry.enquiryRef}] recorded in database for manual follow-up.`);
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const safeRef = escapeHtml(enquiry.enquiryRef)
    const safeName = escapeHtml(enquiry.name)
    const safeEmail = escapeHtml(enquiry.email)
    const safePhone = escapeHtml(enquiry.phone)
    const safeService = escapeHtml(enquiry.serviceInterest || 'General Advisory')
    const safeProperty = enquiry.propertyName ? escapeHtml(enquiry.propertyName) : null
    const safeMessage = enquiry.message ? escapeHtml(enquiry.message) : 'No additional message provided.'
    const safeIp = escapeHtml(enquiry.ipAddress || 'Not recorded')

    const subject = `New Enquiry [${safeRef}] — ${safeName} — ${safeService}`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 32px 20px; max-width: 640px; margin: 0 auto; border-radius: 8px;">
        <div style="border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 20px; margin-bottom: 24px;">
          <h2 style="margin: 0 0 6px 0; color: #7DD3FC; font-size: 20px; letter-spacing: 0.1em; text-transform: uppercase;">Apex Pacific Holdings</h2>
          <p style="margin: 0; color: #94A3B8; font-size: 13px;">New Investor & Client Inquiry Received</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px;">
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; color: #94A3B8; width: 140px; font-weight: 500;">Reference #</td>
            <td style="padding: 10px 0; color: #7DD3FC; font-family: monospace; font-size: 14px; font-weight: bold;">${safeRef}</td>
          </tr>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; color: #94A3B8;">Client Name</td>
            <td style="padding: 10px 0; color: #FFFFFF; font-weight: 600;">${safeName}</td>
          </tr>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; color: #94A3B8;">Email Address</td>
            <td style="padding: 10px 0;"><a href="mailto:${safeEmail}" style="color: #7DD3FC; text-decoration: none;">${safeEmail}</a></td>
          </tr>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; color: #94A3B8;">Phone / WhatsApp</td>
            <td style="padding: 10px 0; color: #FFFFFF;">${safePhone}</td>
          </tr>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; color: #94A3B8;">Service / Interest</td>
            <td style="padding: 10px 0; color: #FFFFFF;">${safeService}</td>
          </tr>
          ${safeProperty ? `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; color: #94A3B8;">Target Property</td>
            <td style="padding: 10px 0; color: #7DD3FC; font-weight: 600;">${safeProperty}</td>
          </tr>
          ` : ''}
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; color: #94A3B8;">Submitted At</td>
            <td style="padding: 10px 0; color: #94A3B8;">${new Date(enquiry.submittedAt || Date.now()).toUTCString()}</td>
          </tr>
        </table>

        <div style="background: rgba(255,255,255,0.04); border-left: 3px solid #7DD3FC; padding: 14px 18px; margin-bottom: 24px; border-radius: 4px;">
          <div style="font-size: 11px; text-transform: uppercase; color: #7DD3FC; letter-spacing: 0.1em; margin-bottom: 6px;">Client Message:</div>
          <div style="font-size: 13px; line-height: 1.6; color: #E2E8F0; white-space: pre-wrap;">${safeMessage}</div>
        </div>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 16px; font-size: 11px; color: #64748B; text-align: center;">
          Apex Pacific Holdings Administrative System • IP: ${safeIp}
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: adminEmail,
      subject,
      html: htmlBody,
    })
  } catch (error) {
    console.error(`[EMAIL_FAILED] Failed sending admin notification for [${enquiry.enquiryRef}]:`, error)
  }
}

/**
 * Sends confirmation receipt email to the inquiring visitor (with 1-click DPDP consent withdrawal link)
 */
export async function sendEnquiryConfirmation(
  to: string,
  enquiryRef: string,
  name?: string,
  baseUrl?: string
): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP credentials not configured. Confirmation for [${enquiryRef}] skipped.`);
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const siteOrigin = (baseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://www.apexpacificholdings.com').replace(/\/+$/, '')
    const withdrawToken = await createConsentToken({ email: to, enquiryRef }, '30d')
    const withdrawUrl = `${siteOrigin}/withdraw-consent?token=${encodeURIComponent(withdrawToken)}`

    const clientName = escapeHtml(name ? name.trim() : 'Valued Client')
    const safeRef = escapeHtml(enquiryRef)
    const subject = 'Your enquiry has been received — Apex Pacific Holdings'

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 36px 24px; max-width: 600px; margin: 0 auto; border-radius: 8px;">
        <div style="text-align: center; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 24px; margin-bottom: 28px;">
          <h1 style="margin: 0 0 6px 0; color: #7DD3FC; font-size: 22px; letter-spacing: 0.15em; text-transform: uppercase;">Apex Pacific Holdings</h1>
          <p style="margin: 0; color: #94A3B8; font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase;">Elevated Living, Globally</p>
        </div>

        <div style="font-size: 14px; line-height: 1.7; color: #E2E8F0; margin-bottom: 28px;">
          <p style="margin-top: 0;">Dear ${clientName},</p>
          <p>Thank you for reaching out to Apex Pacific Holdings. We have received your inquiry regarding our international portfolio of ultra-prime residences and advisory services.</p>
          <p>Your unique inquiry reference is:</p>
          <div style="background: rgba(125,211,252,0.1); border: 1px solid rgba(125,211,252,0.3); padding: 14px; text-align: center; font-family: monospace; font-size: 18px; font-weight: bold; color: #7DD3FC; letter-spacing: 0.15em; border-radius: 6px; margin: 20px 0;">
            ${safeRef}
          </div>
          <p>A member of our private client advisory team will review your requirements and be in touch within <strong>24–48 hours</strong>.</p>
          <div style="margin-top: 22px; padding: 14px 16px; border-radius: 6px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); font-size: 12px; color: #94A3B8;">
            <strong style="color: #E2E8F0;">Your Data &amp; Consent Rights (DPDP Act, 2023):</strong><br />
            You consented to allow Apex Pacific Holdings to process this enquiry. If you change your mind at any time, you can immediately withdraw your consent and erase your personal details:<br />
            <a href="${withdrawUrl}" style="display: inline-block; margin-top: 10px; padding: 8px 16px; border-radius: 5px; background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.4); color: #FDA4AF; font-weight: 600; text-decoration: none;">Withdraw Consent &amp; Erase Data &rarr;</a>
          </div>
        </div>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          <strong>Apex Pacific Holdings</strong> · Private Client Advisory.<br />
          This is an automated transactional confirmation for your private enquiry. We respect your statutory privacy rights.<br />
          Review our <a href="${siteOrigin}/privacy-policy" style="color: #7DD3FC; text-decoration: underline;">Privacy Policy</a> · <a href="${withdrawUrl}" style="color: #FDA4AF; text-decoration: underline;">Withdraw Consent</a>.<br />
          © ${new Date().getFullYear()} Apex Pacific Holdings. All rights reserved.
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to,
      subject,
      html: htmlBody,
    })
  } catch (error) {
    console.error(`[EMAIL_CONFIRM_FAILED] Failed sending confirmation email to [${to}] for [${enquiryRef}]:`, error)
  }
}

export interface SendEnquiryReplyOptions {
  to: string
  subject: string
  message: string
  enquiryRef: string
  adminName?: string
  adminEmail?: string
}

export interface SendEmailResult {
  success: boolean
  messageId?: string
  error?: string
  notConfigured?: boolean
}

/**
 * Sends an administrative reply to a client enquiry.
 * Handles SMTP failures gracefully without throwing so callers can record delivery status.
 */
export async function sendEnquiryReply(options: SendEnquiryReplyOptions): Promise<SendEmailResult> {
  const { to, subject, message, enquiryRef, adminName } = options
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP credentials not configured. Reply for [${enquiryRef}] simulated without live dispatch.`);
    return {
      success: true,
      notConfigured: true,
      messageId: `sim_smtp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    }
  }

  try {
    const transporter = getTransporter()
    if (!transporter) {
      return {
        success: false,
        error: 'Failed to initialize SMTP transporter.',
      }
    }

    const safeRef = escapeHtml(enquiryRef)
    const safeAdminName = escapeHtml(adminName || 'Private Client Advisory')
    const safeSubject = escapeHtml(subject)
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br />')

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 36px 24px; max-width: 640px; margin: 0 auto; border-radius: 8px;">
        <div style="border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 20px; margin-bottom: 24px;">
          <h1 style="margin: 0 0 6px 0; color: #7DD3FC; font-size: 20px; letter-spacing: 0.12em; text-transform: uppercase;">Apex Pacific Holdings</h1>
          <p style="margin: 0; color: #94A3B8; font-size: 12px; letter-spacing: 0.15em; text-transform: uppercase;">Private Client Advisory & Portfolio Operations</p>
        </div>

        <div style="background: rgba(125,211,252,0.06); border: 1px solid rgba(125,211,252,0.2); padding: 12px 16px; border-radius: 6px; margin-bottom: 24px; font-size: 13px;">
          <span style="color: #94A3B8;">Regarding Enquiry Reference:</span>
          <strong style="color: #7DD3FC; font-family: monospace; margin-left: 8px;">${safeRef}</strong>
        </div>

        <div style="font-size: 14px; line-height: 1.8; color: #E2E8F0; margin-bottom: 28px; white-space: normal;">
          ${safeMessage}
        </div>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; margin-top: 32px; font-size: 12px; color: #94A3B8;">
          <p style="margin: 0 0 4px 0; color: #FFFFFF; font-weight: 600;">${safeAdminName}</p>
          <p style="margin: 0; color: #64748B;">Apex Pacific Holdings — Private Client Advisory Services</p>
        </div>

        <div style="border-top: 1px solid rgba(255,255,255,0.06); margin-top: 24px; padding-top: 16px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          <strong>Apex Pacific Holdings</strong> · Level 24, Marina Plaza, Dubai Marina, Dubai, UAE.<br />
          Confidential Client Communication · This advisory message is intended solely for the designated recipient.<br />
          To update communication preferences or request erasure under DPDP / GDPR, reply to this email or contact <a href="mailto:privacy@apexpacificholdings.com" style="color: #7DD3FC; text-decoration: underline;">privacy@apexpacificholdings.com</a>.
        </div>
      </div>
    `

    const info = await transporter.sendMail({
      from,
      to,
      subject: safeSubject,
      html: htmlBody,
    })

    return {
      success: true,
      messageId: info.messageId || `msg_${Date.now()}`,
    }
  } catch (error: any) {
    console.error(`[EMAIL_REPLY_FAILED] Failed sending reply to [${to}] for [${enquiryRef}]:`, error)
    return {
      success: false,
      error: error?.message || 'SMTP transmission failure',
    }
  }
}

/**
 * Sends a verification link to a user who requested DPDP consent withdrawal from /withdraw-consent
 */
export async function sendConsentWithdrawalVerification(to: string, baseUrl?: string): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'
  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP not configured. Consent withdrawal verification for [${to}] skipped.`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const siteOrigin = (baseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://www.apexpacificholdings.com').replace(/\/+$/, '')
    const token = await createConsentToken({ email: to }, '24h')
    const withdrawUrl = `${siteOrigin}/withdraw-consent?token=${encodeURIComponent(token)}`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 36px 24px; max-width: 600px; margin: 0 auto; border-radius: 8px;">
        <div style="text-align: center; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 20px; margin-bottom: 24px;">
          <h1 style="margin: 0 0 6px 0; color: #7DD3FC; font-size: 20px; letter-spacing: 0.15em; text-transform: uppercase;">Apex Pacific Holdings</h1>
          <p style="margin: 0; color: #94A3B8; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase;">DPDP Consent Verification</p>
        </div>
        <div style="font-size: 14px; line-height: 1.7; color: #E2E8F0;">
          <p>We received a request to withdraw your consent and erase your personal enquiry data under the <strong>Digital Personal Data Protection Act, 2023</strong>.</p>
          <p>To confirm your identity and permanently erase your details from our database, click the button below:</p>
          <div style="text-align: center; margin: 26px 0;">
            <a href="${withdrawUrl}" style="display: inline-block; padding: 12px 24px; border-radius: 6px; background: #E11D48; color: #FFFFFF; font-weight: 600; text-decoration: none; font-size: 13px; letter-spacing: 0.05em;">Verify &amp; Withdraw Consent</a>
          </div>
          <p style="font-size: 12px; color: #94A3B8;">If you did not request this, you can safely ignore this email — your data will remain unchanged. This link expires in 24 hours.</p>
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to,
      subject: 'Confirm Consent Withdrawal & Data Erasure — Apex Pacific Holdings',
      html: htmlBody,
    })
  } catch (error) {
    console.error(`[EMAIL_CONSENT_VERIFY_FAILED] Failed sending verification to [${to}]:`, error)
  }
}

/**
 * Sends final confirmation email to the user AFTER consent is withdrawn and PII is erased from DB
 */
export async function sendConsentWithdrawalConfirmation(
  to: string,
  enquiryRefs: string[],
  withdrawnAt: Date
): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'
  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP not configured. Consent withdrawal confirmation for [${to}] skipped.`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const refsText = enquiryRefs.length > 0 ? enquiryRefs.map(escapeHtml).join(', ') : 'All matching records'
    const timestamp = withdrawnAt.toUTCString()

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 36px 24px; max-width: 600px; margin: 0 auto; border-radius: 8px;">
        <div style="text-align: center; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 20px; margin-bottom: 24px;">
          <h1 style="margin: 0 0 6px 0; color: #34D399; font-size: 20px; letter-spacing: 0.12em; text-transform: uppercase;">Consent Withdrawn &amp; Data Erased</h1>
          <p style="margin: 0; color: #94A3B8; font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase;">DPDP Act, 2023 Compliance Confirmation</p>
        </div>
        <div style="font-size: 14px; line-height: 1.7; color: #E2E8F0;">
          <p>This email confirms that your consent has been <strong>withdrawn</strong> and your personal details have been <strong>permanently removed / anonymized</strong> from the Apex Pacific Holdings database.</p>
          <div style="background: rgba(52,211,153,0.08); border: 1px solid rgba(52,211,153,0.3); padding: 16px; border-radius: 6px; margin: 20px 0; font-size: 13px;">
            <strong>Erased Enquiry Reference(s):</strong> <span style="font-family: monospace; color: #34D399;">${refsText}</span><br />
            <strong>Details Removed:</strong> Full Name, Email Address, Telephone Number, Message, Country, IP Address<br />
            <strong>Completed At:</strong> ${escapeHtml(timestamp)}
          </div>
          <p>We have halted all processing of your personal data and locked your enquiry records so no further advisory communications will be sent.</p>
          <p style="font-size: 12px; color: #94A3B8;">Per statutory requirements under the DPDP Act, 2023, only an anonymized reference log of this withdrawal is retained for compliance verification.</p>
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to,
      subject: 'Your consent has been withdrawn & your data removed — Apex Pacific Holdings',
      html: htmlBody,
    })
  } catch (error) {
    console.error(`[EMAIL_CONSENT_CONFIRM_FAILED] Failed sending withdrawal confirmation to [${to}]:`, error)
  }
}

/**
 * Alerts the Admin via email when a user withdraws consent (includes client name, mobile, and reference IDs)
 */
export async function sendAdminConsentWithdrawalNotice(
  withdrawnDetails: { enquiryRef: string; name: string; phone: string }[],
  withdrawnAt: Date
): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim()
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured() || !adminEmail) return

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const refsText =
      withdrawnDetails.length > 0
        ? withdrawnDetails.map((d) => escapeHtml(d.enquiryRef)).join(', ')
        : 'N/A'

    const detailsRows = withdrawnDetails
      .map(
        (d) => `
          <div style="padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.08);">
            <strong>Ref:</strong> <span style="font-family: monospace; color: #FDA4AF;">${escapeHtml(d.enquiryRef)}</span><br />
            <strong>Client Name:</strong> ${escapeHtml(d.name || 'N/A')}<br />
            <strong>Mobile Number:</strong> <span style="font-family: monospace;">${escapeHtml(d.phone || 'N/A')}</span>
          </div>
        `
      )
      .join('')

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 28px 24px; max-width: 600px; margin: 0 auto; border-radius: 8px;">
        <h2 style="margin: 0 0 12px 0; color: #FB7185; font-size: 18px;">[DPDP] Client Consent Withdrawn</h2>
        <p style="font-size: 13px; color: #CBD5E1; line-height: 1.6;">
          A client has exercised their statutory right under the <strong>DPDP Act, 2023</strong> to withdraw consent and erase their personal data.
        </p>
        <div style="background: rgba(244,63,94,0.1); border: 1px solid rgba(244,63,94,0.3); padding: 14px; border-radius: 6px; margin: 16px 0; font-size: 13px;">
          ${detailsRows}
          <div style="padding-top: 8px;">
            <strong>Status Updated To:</strong> CONSENT_WITHDRAWN<br />
            <strong>Database PII Status:</strong> Permanently erased from database<br />
            <strong>Timestamp:</strong> ${escapeHtml(withdrawnAt.toUTCString())}
          </div>
        </div>
        <p style="font-size: 12px; color: #94A3B8;">
          These enquiries are now locked in your Admin Panel. Do not attempt to contact this individual.
        </p>
      </div>
    `

    await transporter.sendMail({
      from,
      to: adminEmail,
      subject: `[DPDP Alert] Consent Withdrawn — ${refsText}`,
      html: htmlBody,
    })
  } catch (error) {
    console.error('[EMAIL_ADMIN_CONSENT_FAILED] Failed notifying admin of consent withdrawal:', error)
  }
}

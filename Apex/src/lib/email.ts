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
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #F4F4F5; padding: 36px 16px; margin: 0; min-height: 100%;">
        <div style="background: #FFFFFF; max-width: 580px; margin: 0 auto; border-radius: 8px; border: 1px solid #E4E4E7; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04); overflow: hidden;">
          
          <!-- Header -->
          <div style="text-align: center; padding: 36px 28px 24px 28px; border-bottom: 1px solid #F1F1F4;">
            <h1 style="margin: 0 0 6px 0; color: #0B1325; font-family: 'Times New Roman', Georgia, serif; font-size: 21px; font-weight: normal; letter-spacing: 0.18em; text-transform: uppercase;">Apex Pacific Holdings</h1>
            <p style="margin: 0; color: #71717A; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase;">Private Client Advisory &amp; Global Residences</p>
            <div style="width: 40px; height: 1.5px; background: #C5A880; margin: 16px auto 0 auto;"></div>
          </div>

          <!-- Content Body -->
          <div style="padding: 28px 28px 24px 28px; font-size: 14px; line-height: 1.7; color: #27272A;">
            <p style="margin-top: 0; color: #18181B; font-weight: 500;">Dear ${clientName},</p>
            <p style="color: #3F3F46;">Thank you for your inquiry with Apex Pacific Holdings. We have securely received your mandate regarding our international portfolio of ultra-prime residences and advisory services.</p>
            
            <!-- Reference Box -->
            <div style="background: #FAFAFA; border: 1px solid #E4E4E7; border-left: 3px solid #0B1325; padding: 14px 18px; border-radius: 4px; margin: 22px 0;">
              <div style="font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.14em; color: #71717A; margin-bottom: 4px;">Inquiry Reference Identifier</div>
              <div style="font-family: 'Courier New', Courier, monospace; font-size: 17px; font-weight: bold; color: #0B1325; letter-spacing: 0.1em;">${safeRef}</div>
            </div>

            <p style="color: #3F3F46;">A Senior Client Advisor from our Private Advisory Desk has been assigned to your request and will contact you directly within <strong>24 business hours</strong> to assist with detailed portfolio dossiers, floor plans, or asset representation.</p>
            
            <!-- Privacy Rights / DPDP Notice -->
            <div style="margin-top: 26px; padding: 14px 16px; border-radius: 6px; background: #F8FAFC; border: 1px solid #E2E8F0; font-size: 11.5px; color: #64748B; line-height: 1.6;">
              <strong style="color: #1E293B;">Statutory Privacy &amp; Consent Notice:</strong><br />
              You authorized Apex Pacific Holdings to process your contact details solely for this advisory inquiry. If you wish to withdraw consent and erase your record at any time, you can do so immediately:<br />
              <a href="${withdrawUrl}" style="display: inline-block; margin-top: 8px; color: #0B1325; font-weight: 600; text-decoration: underline;">Withdraw Consent &amp; Erase Details &rarr;</a>
            </div>
          </div>

          <!-- Footer -->
          <div style="background: #FAFAFA; border-top: 1px solid #F1F1F4; padding: 22px 28px; font-size: 11px; color: #71717A; text-align: center; line-height: 1.7;">
            <strong style="color: #18181B; letter-spacing: 0.05em;">Apex Pacific Holdings</strong> · Private Client Advisory Desk<br />
            Level 24, Marina Plaza, Dubai Marina · Dubai · London · Sydney · Bangkok · Tbilisi<br />
            Confidential &amp; Privileged Client Communication.<br />
            <a href="${siteOrigin}/privacy-policy" style="color: #71717A; text-decoration: underline;">Privacy Policy</a> · <a href="${withdrawUrl}" style="color: #71717A; text-decoration: underline;">Manage Consent</a><br />
            © ${new Date().getFullYear()} Apex Pacific Holdings. All rights reserved.
          </div>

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
    const safeMessage = escapeHtml(message)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br />')

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #F4F4F5; padding: 36px 16px; margin: 0; min-height: 100%;">
        <div style="background: #FFFFFF; max-width: 580px; margin: 0 auto; border-radius: 8px; border: 1px solid #E4E4E7; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04); overflow: hidden;">
          
          <!-- Header -->
          <div style="padding: 32px 28px 20px 28px; border-bottom: 1px solid #F1F1F4;">
            <h1 style="margin: 0 0 6px 0; color: #0B1325; font-family: 'Times New Roman', Georgia, serif; font-size: 20px; font-weight: normal; letter-spacing: 0.16em; text-transform: uppercase;">Apex Pacific Holdings</h1>
            <p style="margin: 0; color: #71717A; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase;">Private Client Advisory &amp; Portfolio Operations</p>
          </div>

          <!-- Reference bar -->
          <div style="background: #FAFAFA; border-bottom: 1px solid #F1F1F4; padding: 10px 28px; font-size: 11.5px; color: #71717A;">
            Regarding Enquiry Reference: <strong style="color: #0B1325; font-family: 'Courier New', monospace; letter-spacing: 0.05em;">${safeRef}</strong>
          </div>

          <!-- Message Body -->
          <div style="padding: 28px 28px 24px 28px; font-size: 14px; line-height: 1.8; color: #27272A;">
            ${safeMessage}
          </div>

          <!-- Sign-off -->
          <div style="padding: 0 28px 28px 28px; font-size: 13px; color: #71717A;">
            <div style="border-top: 1px solid #F1F1F4; padding-top: 20px;">
              <p style="margin: 0 0 4px 0; color: #18181B; font-weight: 600;">${safeAdminName}</p>
              <p style="margin: 0; color: #71717A; font-size: 12px;">Apex Pacific Holdings — Private Client Advisory Services</p>
            </div>
          </div>

          <!-- Footer -->
          <div style="background: #FAFAFA; border-top: 1px solid #F1F1F4; padding: 20px 28px; font-size: 11px; color: #71717A; text-align: center; line-height: 1.7;">
            <strong style="color: #18181B;">Apex Pacific Holdings</strong> · Level 24, Marina Plaza, Dubai Marina, UAE<br />
            Confidential Client Communication · This message is intended solely for the designated recipient.<br />
            To update communication preferences or request erasure under DPDP / GDPR, reply directly or contact <a href="mailto:privacy@apexpacificholdings.com" style="color: #0B1325; text-decoration: underline;">privacy@apexpacificholdings.com</a>.<br />
            © ${new Date().getFullYear()} Apex Pacific Holdings. All rights reserved.
          </div>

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

export interface AgentWelcomeEmailData {
  agentCode: string
  name: string
  email: string
  temporaryPassword: string
  defaultCommissionPct?: number | string
  loginUrl?: string
}

/**
 * Sends luxury appointment & welcome email with onboarding credentials to newly converted Agent.
 */
export async function sendAgentWelcomeEmail(data: AgentWelcomeEmailData): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://191.96.25.68:3005').replace(/\/$/, '')
  const loginUrl = data.loginUrl || `${siteUrl}/agent/login`

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP credentials not configured. Agent [${data.agentCode}] credentials recorded in system.`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const safeName = escapeHtml(data.name)
    const safeCode = escapeHtml(data.agentCode)
    const safeEmail = escapeHtml(data.email)
    const safePassword = escapeHtml(data.temporaryPassword)
    const safeCommission = data.defaultCommissionPct
      ? `${Number(data.defaultCommissionPct).toFixed(2)}%`
      : '2.00%'

    const subject = `Welcome to Apex Pacific Holdings Broker Network [Agent ID: ${safeCode}]`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 40px 24px; max-width: 640px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
        <div style="text-align: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 24px; margin-bottom: 28px;">
          <h1 style="margin: 0 0 6px 0; font-family: 'Playfair Display', Georgia, serif; color: #D4AF37; font-size: 24px; letter-spacing: 0.12em; text-transform: uppercase;">
            Apex Pacific Holdings
          </h1>
          <p style="margin: 0; color: #94A3B8; font-size: 11px; font-family: monospace; letter-spacing: 0.25em; text-transform: uppercase;">
            Private Client & Broker Network
          </p>
        </div>

        <p style="font-size: 15px; line-height: 1.6; color: #F8FAFC; margin-bottom: 16px;">
          Dear <strong>${safeName}</strong>,
        </p>

        <p style="font-size: 14px; line-height: 1.6; color: #CBD5E1; margin-bottom: 24px;">
          We are pleased to welcome you into the private brokerage and real estate mandate network of <strong>Apex Pacific Holdings</strong>. Your authorized partner credentials have been provisioned under our global compliance protocol.
        </p>

        <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(212,175,55,0.35); border-radius: 8px; padding: 22px 24px; margin-bottom: 28px;">
          <div style="font-size: 11px; text-transform: uppercase; color: #D4AF37; font-family: monospace; letter-spacing: 0.15em; margin-bottom: 16px; font-weight: bold;">
            Authorized Access Credentials
          </div>
          
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
              <td style="padding: 10px 0; color: #94A3B8; width: 160px;">Agent Code ID:</td>
              <td style="padding: 10px 0; color: #D4AF37; font-family: monospace; font-size: 15px; font-weight: bold;">${safeCode}</td>
            </tr>
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
              <td style="padding: 10px 0; color: #94A3B8;">Registered Email:</td>
              <td style="padding: 10px 0; color: #FFFFFF; font-weight: 500;">${safeEmail}</td>
            </tr>
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
              <td style="padding: 10px 0; color: #94A3B8;">Temporary Password:</td>
              <td style="padding: 10px 0; color: #38BDF8; font-family: monospace; font-size: 15px; font-weight: bold;">${safePassword}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #94A3B8;">Default Commission:</td>
              <td style="padding: 10px 0; color: #10B981; font-family: monospace; font-weight: bold;">${safeCommission}</td>
            </tr>
          </table>
        </div>

        <div style="text-align: center; margin-bottom: 32px;">
          <a href="${loginUrl}" style="display: inline-block; background: #D4AF37; color: #070E1C; font-weight: bold; font-size: 13px; text-transform: uppercase; letter-spacing: 0.12em; padding: 14px 34px; border-radius: 6px; text-decoration: none; box-shadow: 0 4px 15px rgba(212,175,55,0.25);">
            Access Agent Portal &rarr;
          </a>
          <p style="font-size: 11px; color: #64748B; margin-top: 12px; font-family: monospace;">
            Direct Login: <a href="${loginUrl}" style="color: #7DD3FC; text-decoration: none;">${loginUrl}</a>
          </p>
        </div>

        <div style="background: rgba(255,255,255,0.02); border-left: 3px solid #38BDF8; padding: 14px 18px; margin-bottom: 24px; border-radius: 4px;">
          <div style="font-size: 11px; text-transform: uppercase; color: #38BDF8; font-family: monospace; letter-spacing: 0.1em; margin-bottom: 6px; font-weight: bold;">
            Mandatory Verification Required:
          </div>
          <div style="font-size: 12px; line-height: 1.6; color: #CBD5E1;">
            To maintain regulatory compliance across our global markets, please sign in and upload your Government ID and Broker Regulatory License (e.g. RERA Certificate). Property listing features unlock automatically once verified.
          </div>
        </div>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          Apex Pacific Holdings Private Broker Advisory Desk<br />
          Dubai &bull; London &bull; Singapore<br />
          This email contains confidential proprietary partnership information intended solely for the designated recipient.
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: data.email,
      subject,
      html: htmlBody,
    })
    console.info(`[AGENT_EMAIL_SENT] Welcome email sent to ${data.email} for agent ${data.agentCode}`)
  } catch (err) {
    console.error(`[AGENT_EMAIL_FAILED] Failed to send agent welcome email to ${data.email}:`, err)
  }
}

export interface AgentDealClosedEmailData {
  agentName: string
  agentEmail: string
  agentCode: string
  propertyName: string
  city?: string | null
  salePrice: number
  currency: string
  agentCommissionPct: number
  commissionAmount: number
  dealRef?: string | null
}

/**
 * Sends a luxury deal completion & commission entitlement notification email
 * to an agent when their submitted property is marked sold / deal closed.
 */
export async function sendAgentDealClosedEmail(data: AgentDealClosedEmailData & { baseUrl?: string }): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'
  const siteUrl = (data.baseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://apexpacificholdings.com').replace(/\/$/, '')
  const dashboardUrl = `${siteUrl}/agent/properties?status=SOLD`

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP credentials not configured. Deal closed email for property "${data.propertyName}" logged for agent [${data.agentCode}].`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const safeName = escapeHtml(data.agentName)
    const safeCode = escapeHtml(data.agentCode)
    const safeProperty = escapeHtml(data.propertyName)
    const safeCity = escapeHtml(data.city || 'Global Portfolio')
    const safeCurrency = escapeHtml(data.currency || 'AED')
    const safeDealRef = escapeHtml(data.dealRef || 'APX-DEAL-SETTLED')
    const formattedSalePrice = `${safeCurrency} ${data.salePrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
    const formattedCommission = `${safeCurrency} ${data.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
    const commissionPctFormatted = `${Number(data.agentCommissionPct).toFixed(2)}%`

    const subject = `Deal Closed: Congratulations on the Sale of ${safeProperty} [Ref: ${safeDealRef}]`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 40px 24px; max-width: 640px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
        <div style="text-align: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 24px; margin-bottom: 28px;">
          <h1 style="margin: 0 0 6px 0; font-family: 'Playfair Display', Georgia, serif; color: #D4AF37; font-size: 24px; letter-spacing: 0.12em; text-transform: uppercase;">
            Apex Pacific Holdings
          </h1>
          <p style="margin: 0; color: #94A3B8; font-size: 11px; font-family: monospace; letter-spacing: 0.25em; text-transform: uppercase;">
            Private Client & Broker Settlement Desk
          </p>
        </div>

        <p style="font-size: 15px; line-height: 1.6; color: #F8FAFC; margin-bottom: 16px;">
          Dear <strong>${safeName}</strong>,
        </p>

        <p style="font-size: 14px; line-height: 1.6; color: #CBD5E1; margin-bottom: 24px;">
          Congratulations! Your listed project <strong>${safeProperty}</strong> has been marked as <strong>SOLD</strong>. You will receive a confirmation call soon from our settlement team to discuss your commission payout and remittance details.
        </p>

        <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(212,175,55,0.35); border-radius: 8px; padding: 22px 24px; margin-bottom: 28px;">
          <div style="font-size: 11px; text-transform: uppercase; color: #D4AF37; font-family: monospace; letter-spacing: 0.15em; margin-bottom: 16px; font-weight: bold;">
            Transaction & Commission Settlement Statement
          </div>
          
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
              <td style="padding: 10px 0; color: #94A3B8; width: 170px;">Property Mandate:</td>
              <td style="padding: 10px 0; color: #FFFFFF; font-weight: 600;">${safeProperty} (${safeCity})</td>
            </tr>
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
              <td style="padding: 10px 0; color: #94A3B8;">Deal Reference:</td>
              <td style="padding: 10px 0; color: #7DD3FC; font-family: monospace; font-size: 13px; font-weight: bold;">${safeDealRef}</td>
            </tr>
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
              <td style="padding: 10px 0; color: #94A3B8;">Final Sale Price:</td>
              <td style="padding: 10px 0; color: #FFFFFF; font-family: monospace; font-size: 14px; font-weight: bold;">${formattedSalePrice}</td>
            </tr>
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
              <td style="padding: 10px 0; color: #94A3B8;">Agreed Commission Rate:</td>
              <td style="padding: 10px 0; color: #CBD5E1; font-family: monospace;">${commissionPctFormatted}</td>
            </tr>
            <tr>
              <td style="padding: 12px 0 6px 0; color: #D4AF37; font-weight: 600;">Total Commission Earned:</td>
              <td style="padding: 12px 0 6px 0; color: #10B981; font-family: monospace; font-size: 17px; font-weight: bold;">${formattedCommission}</td>
            </tr>
          </table>
        </div>

        <div style="background: rgba(16,185,129,0.08); border-left: 3px solid #10B981; padding: 16px 20px; margin-bottom: 28px; border-radius: 4px;">
          <div style="font-size: 12px; font-weight: bold; color: #10B981; font-family: monospace; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px;">
            Remittance & Treasury Coordination
          </div>
          <div style="font-size: 13px; line-height: 1.6; color: #F1F5F9;">
            Our treasury and advisory settlement desk will contact you soon to coordinate your commission remittance and verify disbursement banking details.
          </div>
        </div>

        <div style="text-align: center; margin-bottom: 32px;">
          <a href="${dashboardUrl}" style="display: inline-block; background: #D4AF37; color: #070E1C; font-weight: bold; font-size: 13px; text-transform: uppercase; letter-spacing: 0.12em; padding: 14px 34px; border-radius: 6px; text-decoration: none; box-shadow: 0 4px 15px rgba(212,175,55,0.25);">
            View Sold Listing & Commission Status &rarr;
          </a>
        </div>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          Apex Pacific Holdings Private Advisory & Treasury Desk<br />
          Dubai &bull; London &bull; Singapore<br />
          CONFIDENTIAL SETTLEMENT ADVISORY
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: data.agentEmail,
      subject,
      html: htmlBody,
    })
    console.info(`[DEAL_EMAIL_SENT] Sale celebration and commission notification sent to agent ${data.agentCode} (${data.agentEmail})`)
  } catch (err) {
    console.error(`[DEAL_EMAIL_FAILED] Failed to send deal closed email to agent ${data.agentEmail}:`, err)
  }
}

export interface AgentPasswordResetEmailData {
  agentName: string
  agentEmail: string
  agentCode: string
  resetToken: string
  resetUrl?: string
}

/**
 * Sends a password reset email to an agent with their secure token link.
 */
export async function sendAgentPasswordResetEmail(data: AgentPasswordResetEmailData): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://191.96.25.68:3005').replace(/\/$/, '')
  const resetUrl = data.resetUrl || `${siteUrl}/agent/reset-password?token=${data.resetToken}`

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP credentials not configured. Password reset link for agent [${data.agentCode}]: ${resetUrl}`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const safeName = escapeHtml(data.agentName)
    const safeCode = escapeHtml(data.agentCode)

    const subject = `Password Reset Request — Apex Pacific Agent Portal [Agent ID: ${safeCode}]`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 40px 24px; max-width: 640px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
        <div style="text-align: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 24px; margin-bottom: 28px;">
          <h1 style="margin: 0 0 6px 0; font-family: 'Playfair Display', Georgia, serif; color: #D4AF37; font-size: 24px; letter-spacing: 0.12em; text-transform: uppercase;">
            Apex Pacific Holdings
          </h1>
          <p style="margin: 0; color: #94A3B8; font-size: 11px; font-family: monospace; letter-spacing: 0.25em; text-transform: uppercase;">
            Agent Security & Authentication Desk
          </p>
        </div>

        <p style="font-size: 15px; line-height: 1.6; color: #F8FAFC; margin-bottom: 16px;">
          Dear <strong>${safeName}</strong> (Agent ID: <span style="font-family: monospace; color: #D4AF37;">${safeCode}</span>),
        </p>

        <p style="font-size: 14px; line-height: 1.6; color: #CBD5E1; margin-bottom: 24px;">
          We received an authorized request to reset the password for your Apex Pacific Agent CRM account. Click the button below to establish a new password for your portal access.
        </p>

        <div style="text-align: center; margin: 32px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: #D4AF37; color: #070E1C; font-weight: bold; font-size: 13px; text-transform: uppercase; letter-spacing: 0.12em; padding: 14px 34px; border-radius: 6px; text-decoration: none; box-shadow: 0 4px 15px rgba(212,175,55,0.25);">
            Reset Portal Password &rarr;
          </a>
          <p style="font-size: 11px; color: #64748B; margin-top: 14px; font-family: monospace;">
            Link expires in 60 minutes. If the button does not work, visit: <br />
            <a href="${resetUrl}" style="color: #7DD3FC; text-decoration: none; word-break: break-all;">${resetUrl}</a>
          </p>
        </div>

        <p style="font-size: 12px; line-height: 1.6; color: #94A3B8; margin-bottom: 24px;">
          If you did not request this password reset, please disregard this communication or alert the Apex Pacific advisory compliance desk immediately.
        </p>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          Apex Pacific Holdings Security & Broker Network Desk<br />
          Dubai &bull; London &bull; Singapore<br />
          CONFIDENTIAL SECURITY NOTICE
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: data.agentEmail,
      subject,
      html: htmlBody,
    })
    console.info(`[RESET_EMAIL_SENT] Password reset email sent to ${data.agentEmail} for agent ${data.agentCode}`)
  } catch (err) {
    console.error(`[RESET_EMAIL_FAILED] Failed to send password reset email to ${data.agentEmail}:`, err)
  }
}

export interface AgentAttachRequestEmailData {
  agentName: string
  agentEmail: string
  agentCode: string
  propertyName: string
  propertyId: string
  missingDocs: string[]
  instructions?: string
  editUrl: string
}

/**
 * Sends a formal compliance notification email to an agent requesting missing legal documents
 * (Title Deed, Owner ID, Marketing Authorisation, POA) with direct link to the upload edit portal.
 */
export async function sendAgentAttachRequestEmail(data: AgentAttachRequestEmailData): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Compliance <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured()) {
    console.info(
      `[EMAIL_NOTICE] SMTP not configured. Missing document attach request logged for agent [${data.agentCode}] on property [${data.propertyName}]. Edit link: ${data.editUrl}`
    )
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const safeName = escapeHtml(data.agentName)
    const safeCode = escapeHtml(data.agentCode)
    const safePropName = escapeHtml(data.propertyName)
    const safeInstructions = data.instructions ? escapeHtml(data.instructions) : null
    const editUrl = data.editUrl

    const subject = `Action Required: Verification Documents Requested — ${safePropName} [${safeCode}]`

    const docItemsHtml = data.missingDocs
      .map(
        (doc) => `
        <li style="margin-bottom: 8px; color: #F8FAFC; font-size: 13px;">
          <strong style="color: #FBBF24;">[Pending]</strong> ${escapeHtml(doc)}
        </li>
      `
      )
      .join('')

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #070E1C; color: #F8FAFC; padding: 40px 24px; max-width: 640px; margin: 0 auto; border-radius: 8px; border: 1px solid rgba(255,255,255,0.08);">
        <div style="border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 24px; margin-bottom: 28px;">
          <h2 style="margin: 0 0 6px 0; color: #D4AF37; font-size: 20px; letter-spacing: 0.14em; text-transform: uppercase;">Apex Pacific Holdings</h2>
          <p style="margin: 0; color: #94A3B8; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em;">Compliance & Legal Mandate Verification</p>
        </div>

        <p style="font-size: 15px; line-height: 1.6; color: #F8FAFC; margin-bottom: 16px;">
          Dear <strong>${safeName}</strong> (Agent ID: <span style="font-family: monospace; color: #D4AF37;">${safeCode}</span>),
        </p>

        <p style="font-size: 14px; line-height: 1.6; color: #CBD5E1; margin-bottom: 20px;">
          Our compliance audit desk has reviewed your property submission for <strong>${safePropName}</strong>. To proceed with live public listing and institutional buyer syndication, the following documentation is required:
        </p>

        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; padding: 18px 22px; margin-bottom: 24px;">
          <h4 style="margin: 0 0 12px 0; color: #D4AF37; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; font-family: monospace;">Requested Documents Checklist</h4>
          <ul style="margin: 0; padding-left: 20px;">
            ${docItemsHtml}
          </ul>
        </div>

        ${
          safeInstructions
            ? `
          <div style="background: rgba(212,175,55,0.06); border-left: 3px solid #D4AF37; padding: 14px 18px; margin-bottom: 24px;">
            <p style="margin: 0; font-size: 12px; color: #E2E8F0; line-height: 1.6;">
              <strong style="color: #D4AF37;">Compliance Note:</strong> ${safeInstructions}
            </p>
          </div>
        `
            : ''
        }

        <p style="font-size: 13px; line-height: 1.6; color: #CBD5E1; margin-bottom: 28px;">
          You can securely upload the requested files (PDF, JPG, or PNG up to 25MB) directly through your Agent Portal by clicking the button below:
        </p>

        <div style="text-align: center; margin: 32px 0;">
          <a href="${editUrl}" style="display: inline-block; background: #D4AF37; color: #070E1C; font-weight: bold; font-size: 13px; text-transform: uppercase; letter-spacing: 0.12em; padding: 14px 34px; border-radius: 6px; text-decoration: none; box-shadow: 0 4px 15px rgba(212,175,55,0.25);">
            Upload Requested Documents &rarr;
          </a>
          <p style="font-size: 11px; color: #64748B; margin-top: 14px; font-family: monospace;">
            Direct URL: <a href="${editUrl}" style="color: #7DD3FC; text-decoration: none;">${editUrl}</a>
          </p>
        </div>

        <p style="font-size: 12px; line-height: 1.6; color: #94A3B8; margin-bottom: 24px;">
          Once the documents are attached, your listing will be queued immediately for final editorial and public approval.
        </p>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          Apex Pacific Holdings Legal & Compliance Desk<br />
          Dubai &bull; London &bull; Singapore<br />
          CONFIDENTIAL REGULATORY NOTICE
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: data.agentEmail,
      subject,
      html: htmlBody,
    })
    console.info(
      `[ATTACH_REQUEST_EMAIL_SENT] Attach request email sent to ${data.agentEmail} for property ${data.propertyName}`
    )
  } catch (err) {
    console.error(
      `[ATTACH_REQUEST_EMAIL_FAILED] Failed to send attach request email to ${data.agentEmail}:`,
      err
    )
  }
}

export interface AdminAgentKycEmailData {
  agentId: string
  agentCode: string
  name: string
  email: string
  locationCity?: string | null
  agencyName?: string | null
  baseUrl?: string
}

/**
 * Notifies internal admin when an agent submits initial KYC verification documents.
 */
export async function sendAdminAgentKycSubmittedEmail(data: AdminAgentKycEmailData): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.INITIAL_ADMIN_EMAIL || 'admin@apexpacificholdings.com'
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP not configured. Agent KYC submission [${data.agentCode}] logged without email.`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const siteUrl = (data.baseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://apexpacificholdings.com').replace(/\/$/, '')
    const inspectUrl = `${siteUrl}/admin/agents?id=${encodeURIComponent(data.agentId)}`
    const safeName = escapeHtml(data.name)
    const safeCode = escapeHtml(data.agentCode)
    const safeEmail = escapeHtml(data.email)
    const safeCity = escapeHtml(data.locationCity || 'Not specified')
    const safeAgency = escapeHtml(data.agencyName || 'Independent / NA')

    const subject = `Agent Verification Submitted: ${safeName} (${safeCode})`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 32px 24px; max-width: 600px; margin: 0 auto; border-radius: 8px;">
        <div style="border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 18px; margin-bottom: 22px;">
          <h2 style="margin: 0 0 6px 0; color: #7DD3FC; font-size: 18px; letter-spacing: 0.12em; text-transform: uppercase;">Apex Pacific Holdings</h2>
          <p style="margin: 0; color: #94A3B8; font-size: 12px;">Agent Network · Initial Document Verification Submitted</p>
        </div>
        <p style="font-size: 14px; line-height: 1.7; color: #E2E8F0; margin: 0 0 18px 0;">
          <strong>${safeName}</strong> (<code style="color: #7DD3FC;">${safeCode}</code>) has submitted their initial KYC verification documents (Government ID &amp; Regulatory License) for compliance review.
        </p>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px;">
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 8px 0; color: #94A3B8; width: 130px;">Agent Code</td>
            <td style="padding: 8px 0; color: #7DD3FC; font-family: monospace; font-weight: bold;">${safeCode}</td>
          </tr>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 8px 0; color: #94A3B8;">Email</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${safeEmail}</td>
          </tr>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 8px 0; color: #94A3B8;">Location</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${safeCity}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94A3B8;">Agency</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${safeAgency}</td>
          </tr>
        </table>
        <div style="text-align: center; margin: 24px 0;">
          <a href="${inspectUrl}" style="display: inline-block; background: #7DD3FC; color: #040810; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px;">
            Inspect Agent Dossier &rarr;
          </a>
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: adminEmail,
      subject,
      html: htmlBody,
    })
  } catch (err) {
    console.error(`[AGENT_KYC_ADMIN_EMAIL_FAILED] ${data.agentCode}:`, err)
  }
}

export interface AgentVerificationApprovedEmailData {
  agentCode: string
  name: string
  email: string
  baseUrl?: string
}

/**
 * Notifies an agent when their KYC verification has been approved by Apex Admin.
 */
export async function sendAgentVerificationApprovedEmail(data: AgentVerificationApprovedEmailData): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP not configured. Agent approval email for [${data.agentCode}] skipped.`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const siteUrl = (data.baseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://apexpacificholdings.com').replace(/\/$/, '')
    const portalUrl = `${siteUrl}/agent/dashboard`
    const safeName = escapeHtml(data.name)
    const safeCode = escapeHtml(data.agentCode)

    const subject = `Verification Approved — Welcome to Apex Pacific Holdings (${safeCode})`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040810; color: #F8FAFC; padding: 36px 24px; max-width: 600px; margin: 0 auto; border-radius: 8px;">
        <div style="border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 20px; margin-bottom: 24px; text-align: center;">
          <h2 style="margin: 0 0 6px 0; color: #7DD3FC; font-size: 20px; letter-spacing: 0.14em; text-transform: uppercase;">Apex Pacific Holdings</h2>
          <p style="margin: 0; color: #34D399; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; font-weight: bold;">Verification Approved · Full Portal Access Granted</p>
        </div>
        <p style="font-size: 15px; line-height: 1.7; color: #FFFFFF; margin: 0 0 16px 0;">
          Dear ${safeName},
        </p>
        <p style="font-size: 14px; line-height: 1.7; color: #CBD5E1; margin: 0 0 20px 0;">
          Congratulations! Your compliance documents and broker credentials (<strong style="color: #7DD3FC;">${safeCode}</strong>) have been reviewed and <strong>approved</strong> by Apex Pacific Holdings.
        </p>
        <p style="font-size: 14px; line-height: 1.7; color: #CBD5E1; margin: 0 0 28px 0;">
          Your Agent Portal is now unlocked. You can submit luxury property mandates, manage multi-currency listings, and track your commission pipeline directly.
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${portalUrl}" style="display: inline-block; background: #7DD3FC; color: #040810; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase;">
            Welcome to Apex · Access Agent Portal &rarr;
          </a>
        </div>
        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 18px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          Apex Pacific Holdings Private Partner Desk<br />
          Dubai &bull; London &bull; Singapore &bull; India &bull; Georgia
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: data.email,
      subject,
      html: htmlBody,
    })
  } catch (err) {
    console.error(`[AGENT_APPROVED_EMAIL_FAILED] ${data.agentCode}:`, err)
  }
}

export interface AgentPropertyPublishedEmailData {
  agentName: string
  agentEmail: string
  agentCode: string
  propertyName: string
  city?: string | null
  propertySlug?: string | null
  countrySlug?: string | null
  baseUrl?: string
}

/**
 * Notifies an agent via email when their submitted property/project is approved and published live.
 */
export async function sendAgentPropertyPublishedEmail(data: AgentPropertyPublishedEmailData): Promise<void> {
  const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  if (!isSmtpConfigured()) {
    console.info(`[EMAIL_NOTICE] SMTP not configured. Property published email for "${data.propertyName}" skipped for [${data.agentCode}].`)
    return
  }

  try {
    const transporter = getTransporter()
    if (!transporter) return

    const siteUrl = (data.baseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://apexpacificholdings.com').replace(/\/$/, '')
    const portalUrl = `${siteUrl}/agent/properties`
    const publicUrl =
      data.countrySlug && data.propertySlug
        ? `${siteUrl}/collection/${encodeURIComponent(data.countrySlug)}/${encodeURIComponent(data.propertySlug)}`
        : null

    const safeName = escapeHtml(data.agentName)
    const safeCode = escapeHtml(data.agentCode)
    const safeProperty = escapeHtml(data.propertyName)
    const safeCity = escapeHtml(data.city || 'Global Portfolio')

    const subject = `Project Published Live: ${safeProperty} [Agent: ${safeCode}]`

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 36px 24px; max-width: 620px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
        <div style="text-align: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 20px; margin-bottom: 24px;">
          <h1 style="margin: 0 0 6px 0; font-family: Georgia, serif; color: #7DD3FC; font-size: 20px; letter-spacing: 0.14em; text-transform: uppercase;">
            Apex Pacific Holdings
          </h1>
          <p style="margin: 0; color: #34D399; font-size: 11px; font-family: monospace; letter-spacing: 0.2em; text-transform: uppercase; font-weight: bold;">
            Listing Approved &amp; Published Live
          </p>
        </div>

        <p style="font-size: 15px; line-height: 1.6; color: #F8FAFC; margin-bottom: 14px;">
          Dear <strong>${safeName}</strong>,
        </p>

        <p style="font-size: 14px; line-height: 1.7; color: #CBD5E1; margin-bottom: 22px;">
          Great news! Your submitted property <strong>${safeProperty}</strong> (${safeCity}) has passed compliance and editorial review and is now <strong>published live</strong> on Apex Pacific Holdings.
        </p>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${portalUrl}" style="display: inline-block; background: #7DD3FC; color: #040810; padding: 12px 26px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; margin: 4px;">
            View in Agent CRM &rarr;
          </a>
          ${
            publicUrl
              ? `<a href="${publicUrl}" style="display: inline-block; background: transparent; color: #7DD3FC; border: 1px solid rgba(125,211,252,0.5); padding: 11px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; margin: 4px;">
                  View Live Listing &rarr;
                </a>`
              : ''
          }
        </div>

        <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 18px; font-size: 11px; color: #64748B; text-align: center; line-height: 1.6;">
          Apex Pacific Holdings · Private Partner &amp; Portfolio Desk
        </div>
      </div>
    `

    await transporter.sendMail({
      from,
      to: data.agentEmail,
      subject,
      html: htmlBody,
    })
  } catch (err) {
    console.error(`[AGENT_PROPERTY_PUBLISHED_EMAIL_FAILED] ${data.agentCode}:`, err)
  }
}

export async function sendClientDealSubmittedEmail(data: {
  clientName: string
  clientEmail: string
  propertyName: string
  dealRef: string
  salePrice: number
  currency: string
  agentName: string
}): Promise<void> {
  try {
    const transporter = getTransporter()
    if (!transporter) return
    const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

    const safeName = escapeHtml(data.clientName)
    const safeProp = escapeHtml(data.propertyName)
    const safeRef = escapeHtml(data.dealRef)
    const safeCurrency = escapeHtml(data.currency)
    const safeAgent = escapeHtml(data.agentName)
    const safePrice = data.salePrice.toLocaleString()

    await transporter.sendMail({
      from,
      to: data.clientEmail,
      subject: `Property Verification at Final Stage — ${safeProp} (${safeRef})`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 36px 24px; max-width: 620px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
          <h1 style="margin: 0 0 8px 0; font-family: Georgia, serif; color: #7DD3FC; font-size: 20px; letter-spacing: 0.12em; text-transform: uppercase;">Apex Pacific Holdings</h1>
          <p style="margin: 0 0 20px 0; color: #34D399; font-size: 11px; font-family: monospace; letter-spacing: 0.16em; text-transform: uppercase;">Final Verification In Progress</p>
          <p style="font-size: 15px; line-height: 1.6; color: #F8FAFC;">Dear <strong>${safeName}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.7; color: #CBD5E1;">
            Your property verification for <strong>${safeProp}</strong> (${safeCurrency} ${safePrice}, Ref: <strong>${safeRef}</strong>) is now at the <strong>final stage</strong>.
            Your advisor <strong>${safeAgent}</strong> has submitted your documents to the <strong>Apex Pacific Administrator</strong> for final verification and closure.
          </p>
          <p style="font-size: 13px; color: #94A3B8; margin-top: 20px;">You will receive a final confirmation email as soon as the administrator completes verification.</p>
        </div>
      `,
    })
  } catch (err) {
    console.error(`[CLIENT_DEAL_SUBMITTED_EMAIL_FAILED] ${data.dealRef}:`, err)
  }
}

export async function sendClientDealClosedEmail(data: {
  clientName: string
  clientEmail: string
  propertyName: string
  dealRef: string
  salePrice: number
  currency: string
  agentName?: string | null
}): Promise<void> {
  try {
    const transporter = getTransporter()
    if (!transporter) return
    const from = process.env.EMAIL_FROM || 'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

    const safeName = escapeHtml(data.clientName)
    const safeProp = escapeHtml(data.propertyName)
    const safeRef = escapeHtml(data.dealRef)
    const safeCurrency = escapeHtml(data.currency)
    const safeAgent = escapeHtml(data.agentName || 'Apex Advisory Desk')
    const safePrice = data.salePrice.toLocaleString()

    await transporter.sendMail({
      from,
      to: data.clientEmail,
      subject: `Congratulations — Property Deal Verified & Closed (${safeProp} · ${safeRef})`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 36px 24px; max-width: 620px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
          <h1 style="margin: 0 0 8px 0; font-family: Georgia, serif; color: #7DD3FC; font-size: 20px; letter-spacing: 0.12em; text-transform: uppercase;">Apex Pacific Holdings</h1>
          <p style="margin: 0 0 20px 0; color: #34D399; font-size: 11px; font-family: monospace; letter-spacing: 0.16em; text-transform: uppercase;">Transaction Verified &amp; Completed</p>
          <p style="font-size: 15px; line-height: 1.6; color: #F8FAFC;">Dear <strong>${safeName}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.7; color: #CBD5E1;">
            Congratulations! Your transaction for <strong>${safeProp}</strong> at <strong>${safeCurrency} ${safePrice}</strong> (Deal Ref: <strong>${safeRef}</strong>) has been verified by the Apex Pacific Administrator and is now <strong>officially closed</strong>.
          </p>
          <p style="font-size: 13px; color: #94A3B8; margin-top: 16px;">Handled by: ${safeAgent}. Thank you for choosing Apex Pacific Holdings.</p>
        </div>
      `,
    })
  } catch (err) {
    console.error(`[CLIENT_DEAL_CLOSED_EMAIL_FAILED] ${data.dealRef}:`, err)
  }
}

/**
 * Alerts the Admin (via SMTP ADMIN_EMAIL) when a public website visitor's
 * Client AI chat requires human support or takeover.
 */
export async function sendClientHandoffEmail(data: {
  sessionId: string
  visitorMessage: string
  visitorName?: string | null
  visitorPhone?: string | null
  visitorEmail?: string | null
  reason?: string | null
}): Promise<void> {
  try {
    const transporter = getTransporter()
    if (!transporter) {
      console.warn('[CLIENT_HANDOFF_EMAIL] SMTP not configured; skipping email.')
      return
    }

    const adminEmail =
      process.env.ADMIN_EMAIL ||
      process.env.INITIAL_ADMIN_EMAIL ||
      'admin@apexpacificholdings.com'
    const from =
      process.env.EMAIL_FROM ||
      'Apex Pacific Holdings <noreply@apexpacificholdings.com>'
    const baseUrl = (
      process.env.NODE_ENV !== 'production'
        ? process.env.FRONTEND_URI || 'http://localhost:3000'
        : process.env.NEXT_PUBLIC_SITE_URL ||
          process.env.FRONTEND_URI ||
          'https://www.apexpacificholdings.com'
    ).replace(/\/$/, '')
    const chatUrl = `${baseUrl}/admin/apex-ai/chat?scope=CLIENT&sessionId=${encodeURIComponent(data.sessionId)}`

    const safeMsg = escapeHtml(data.visitorMessage)
    const safeName = escapeHtml(data.visitorName || 'Anonymous Visitor')
    const safePhone = escapeHtml(data.visitorPhone || 'Not provided yet')
    const safeEmail = escapeHtml(data.visitorEmail || 'Not provided yet')
    const safeReason = escapeHtml(data.reason || 'AI_HANDOFF')

    await transporter.sendMail({
      from,
      to: adminEmail,
      subject:
        data.reason === 'CONTACT_PROVIDED'
          ? `New Client Contact Details — Apex AI (${safeName})`
          : `Client Needs Human Support — Apex AI (${safeName})`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 32px 24px; max-width: 620px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
          <h1 style="margin: 0 0 6px 0; font-family: Georgia, serif; color: #7DD3FC; font-size: 20px; letter-spacing: 0.1em; text-transform: uppercase;">Apex Pacific Holdings</h1>
          <p style="margin: 0 0 20px 0; color: #FBBF24; font-size: 11px; font-family: monospace; letter-spacing: 0.14em; text-transform: uppercase;">${safeReason === 'CONTACT_PROVIDED' ? 'Client Contact Submitted' : `Human Support Requested · ${safeReason}`}</p>
          <p style="font-size: 14px; line-height: 1.6; color: #E2E8F0; margin: 0 0 14px 0;">
            ${safeReason === 'CONTACT_PROVIDED'
              ? 'A website visitor shared their contact details inside the Client AI chat. Review the conversation and add them as a Lead in CRM if qualified.'
              : 'A website visitor needs human support inside the Client AI chat. The AI assistant has been paused until you reply and click <strong>Return to AI</strong>.'}
          </p>
          <div style="background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); border-radius: 8px; padding: 14px 16px; margin-bottom: 18px;">
            <p style="margin: 0 0 6px 0; font-size: 13px; color: #CBD5E1;"><strong>Name:</strong> ${safeName}</p>
            <p style="margin: 0 0 6px 0; font-size: 13px; color: #CBD5E1;"><strong>Mobile / WhatsApp:</strong> ${safePhone}</p>
            <p style="margin: 0 0 10px 0; font-size: 13px; color: #CBD5E1;"><strong>Email:</strong> ${safeEmail}</p>
            <p style="margin: 0; font-size: 13px; color: #F8FAFC; white-space: pre-wrap;"><strong>Message:</strong><br/>${safeMsg}</p>
          </div>
          <a href="${chatUrl}" style="display: inline-block; background: #0284C7; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 18px; border-radius: 8px;">Open Live Chat in Admin Panel</a>
        </div>
      `,
    })
  } catch (err) {
    console.error(`[CLIENT_HANDOFF_EMAIL_FAILED] ${data.sessionId}:`, err)
  }
}

/**
 * Emails a formatted copy of a public visitor's Client AI chat transcript
 * to their requested email address.
 */
export async function sendChatTranscriptEmail(data: {
  toEmail: string
  messages: Array<{ sender: string; content: string; createdAt: Date | string }>
}): Promise<boolean> {
  const transporter = getTransporter()
  if (!transporter) return false
  const from =
    process.env.EMAIL_FROM ||
    'Apex Pacific Holdings <noreply@apexpacificholdings.com>'

  const rowsHtml = data.messages
    .map((m) => {
      const label =
        m.sender === 'USER'
          ? 'You'
          : m.sender === 'HUMAN_ADMIN'
            ? 'Apex Advisor'
            : 'Apex AI'
      const time = new Date(m.createdAt).toLocaleString()
      return `
        <div style="margin-bottom: 12px; padding: 10px 12px; border-radius: 8px; background: ${m.sender === 'USER' ? '#0F172A' : '#1E293B'}; border: 1px solid rgba(255,255,255,0.08);">
          <div style="font-size: 11px; color: #7DD3FC; margin-bottom: 4px;"><strong>${escapeHtml(label)}</strong> · <span style="color: #94A3B8;">${escapeHtml(time)}</span></div>
          <div style="font-size: 13px; color: #F8FAFC; white-space: pre-wrap; line-height: 1.5;">${escapeHtml(m.content)}</div>
        </div>
      `
    })
    .join('')

  await transporter.sendMail({
    from,
    to: data.toEmail,
    subject: 'Your Apex Pacific Holdings Conversation Transcript',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070E1C; color: #F8FAFC; padding: 32px 24px; max-width: 640px; margin: 0 auto; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12);">
        <h1 style="margin: 0 0 6px 0; font-family: Georgia, serif; color: #7DD3FC; font-size: 20px; letter-spacing: 0.1em; text-transform: uppercase;">Apex Pacific Holdings</h1>
        <p style="margin: 0 0 20px 0; color: #94A3B8; font-size: 12px;">Here is a copy of your conversation with our Private Concierge.</p>
        ${rowsHtml || '<p style="font-size: 13px; color: #CBD5E1;">No messages recorded yet.</p>'}
      </div>
    `,
  })
  return true
}

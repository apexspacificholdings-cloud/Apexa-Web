import { customAlphabet } from 'nanoid'
import { Lead, LeadSource, LeadStatus, MessageWorkflowStatus, Prisma } from '@prisma/client'

const generateRefSuffix = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 8)

/**
 * Generates a unique, human-readable Lead reference code (e.g. "LEAD-A1B2C3D4").
 */
export function generateLeadRef(): string {
  return `LEAD-${generateRefSuffix()}`
}

/**
 * Normalizes an email address for reliable deduplication and lookup.
 */
export function normalizeLeadEmail(email?: string | null): string | null {
  if (!email || typeof email !== 'string') return null
  const trimmed = email.trim().toLowerCase()
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Normalizes a phone number by stripping spaces, dashes, and parentheses while preserving leading '+'.
 */
export function normalizeLeadPhone(phone?: string | null): string | null {
  if (!phone || typeof phone !== 'string') return null
  const trimmed = phone.trim()
  if (!trimmed) return null
  const hasPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return null
  return hasPlus ? `+${digits}` : digits
}

/**
 * Maps an incoming Enquiry source + optional propertyId to a canonical LeadSource.
 */
export function mapEnquirySourceToLeadSource(
  source?: string | null,
  propertyId?: string | null
): LeadSource {
  if (propertyId) return LeadSource.PROPERTY_INTEREST
  const normalized = (source || '').trim().toUpperCase()
  switch (normalized) {
    case 'PROJECT_SHOWCASE':
    case 'PROPERTY_INTEREST':
      return LeadSource.PROPERTY_INTEREST
    case 'PHONE_INQUIRY':
      return LeadSource.PHONE_INQUIRY
    case 'DIRECT_EMAIL':
      return LeadSource.DIRECT_EMAIL
    case 'REFERRAL':
      return LeadSource.REFERRAL
    case 'MANUAL':
      return LeadSource.MANUAL
    default:
      return LeadSource.WEBSITE_CONTACT
  }
}

export const LEAD_STATUS_ORDER: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.IN_PROGRESS,
  LeadStatus.QUALIFIED,
  LeadStatus.CONVERTED,
  LeadStatus.LOST,
]

export const MESSAGE_WORKFLOW_STATUSES: MessageWorkflowStatus[] = [
  MessageWorkflowStatus.NEW_INTEREST,
  MessageWorkflowStatus.IN_PROGRESS,
  MessageWorkflowStatus.ALREADY_CONTACTED,
  MessageWorkflowStatus.AWAITING_RESPONSE,
  MessageWorkflowStatus.RESOLVED,
]

const AGENT_MANDATE_SOURCES = new Set([
  'AGENT_MANDATE',
  'AGENT_SUBMISSION',
  'PROPERTY_LISTING_MANDATE',
  'LISTING_MANDATE',
])

/**
 * Returns true if an incoming enquiry is an owner/agent property-listing mandate
 * rather than a buyer/investor lead enquiry.
 */
export function isAgentMandateEnquiry(input: {
  source?: string | null
  subject?: string | null
  message?: string | null
}): boolean {
  const normalizedSource = (input.source || '').trim().toUpperCase()
  if (AGENT_MANDATE_SOURCES.has(normalizedSource)) {
    return true
  }

  const haystack = `${input.subject || ''} ${input.message || ''}`.toLowerCase()
  return (
    haystack.includes('list property with apex') ||
    haystack.includes('private property listing mandate') ||
    haystack.includes('property listing mandate') ||
    haystack.includes('wishes to list/market')
  )
}

export interface UpsertLeadFromEnquiryInput {
  name: string
  email?: string | null
  phone?: string | null
  country?: string | null
  source?: string | null
  propertyId?: string | null
}

/**
 * Matches an existing buyer Lead by normalized email or phone, or creates a NEW Lead,
 * and links any interested property via LeadPropertyInterest inside the caller's transaction.
 */
export async function upsertLeadFromEnquiry(
  tx: Prisma.TransactionClient,
  input: UpsertLeadFromEnquiryInput
): Promise<{ lead: Lead; created: boolean }> {
  const email = normalizeLeadEmail(input.email)
  const phone = normalizeLeadPhone(input.phone)
  const country = input.country?.trim() || null
  const name = input.name.trim()

  let existingLead: Lead | null = null

  if (email) {
    existingLead = await tx.lead.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      orderBy: { createdAt: 'asc' },
    })
  }

  if (!existingLead && phone) {
    existingLead = await tx.lead.findFirst({
      where: { phone },
      orderBy: { createdAt: 'asc' },
    })
  }

  let lead: Lead
  let created = false

  if (existingLead) {
    const patch: Prisma.LeadUpdateInput = {}
    if (!existingLead.email && email) patch.email = email
    if (!existingLead.phone && phone) patch.phone = phone
    if (!existingLead.country && country) patch.country = country

    lead =
      Object.keys(patch).length > 0
        ? await tx.lead.update({ where: { id: existingLead.id }, data: patch })
        : existingLead
  } else {
    lead = await tx.lead.create({
      data: {
        leadRef: generateLeadRef(),
        name,
        email,
        phone,
        country,
        status: LeadStatus.NEW,
        source: mapEnquirySourceToLeadSource(input.source, input.propertyId),
      },
    })
    created = true
  }

  if (input.propertyId) {
    await tx.leadPropertyInterest.upsert({
      where: {
        leadId_propertyId: {
          leadId: lead.id,
          propertyId: input.propertyId,
        },
      },
      update: {},
      create: {
        leadId: lead.id,
        propertyId: input.propertyId,
        source: input.source?.trim() || 'PROPERTY_INTEREST',
      },
    })
  }

  return { lead, created }
}

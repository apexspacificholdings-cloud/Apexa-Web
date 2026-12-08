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
  LeadStatus.UNASSIGNED,
  LeadStatus.CONTACT_ATTEMPTED,
  LeadStatus.CONTACTED,
  LeadStatus.IN_PROGRESS,
  LeadStatus.QUALIFIED,
  LeadStatus.PROPERTY_SHORTLISTED,
  LeadStatus.VIEWING_DISCUSSION,
  LeadStatus.NEGOTIATION,
  LeadStatus.DEAL_SUBMITTED,
  LeadStatus.CONVERTED,
  LeadStatus.NRR,
  LeadStatus.UNREACHABLE,
  LeadStatus.NOT_INTERESTED,
  LeadStatus.LOST,
]

export const AGENT_ALLOWED_LEAD_STATUSES: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.CONTACT_ATTEMPTED,
  LeadStatus.CONTACTED,
  LeadStatus.IN_PROGRESS,
  LeadStatus.QUALIFIED,
  LeadStatus.PROPERTY_SHORTLISTED,
  LeadStatus.VIEWING_DISCUSSION,
  LeadStatus.NEGOTIATION,
  LeadStatus.DEAL_SUBMITTED,
  LeadStatus.NRR,
  LeadStatus.UNREACHABLE,
  LeadStatus.NOT_INTERESTED,
  LeadStatus.LOST,
]

export const ADMIN_ONLY_LEAD_STATUSES: LeadStatus[] = [LeadStatus.CONVERTED, LeadStatus.UNASSIGNED]

export const OUTCOME_REASON_REQUIRED_STATUSES: LeadStatus[] = [
  LeadStatus.LOST,
  LeadStatus.NOT_INTERESTED,
]

export const LEAD_IN_PROGRESS_STATUSES: LeadStatus[] = [
  LeadStatus.CONTACT_ATTEMPTED,
  LeadStatus.CONTACTED,
  LeadStatus.IN_PROGRESS,
  LeadStatus.PROPERTY_SHORTLISTED,
  LeadStatus.VIEWING_DISCUSSION,
  LeadStatus.NRR,
]

export const LEAD_STATUS_META: Record<LeadStatus, { label: string; badgeClass: string }> = {
  NEW: { label: 'New', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  UNASSIGNED: { label: 'Unassigned (1d+)', badgeClass: 'bg-amber-100 text-amber-900 border-amber-300' },
  CONTACT_ATTEMPTED: { label: 'Contact Attempted', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300' },
  CONTACTED: { label: 'Contacted', badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  IN_PROGRESS: { label: 'In Progress', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  QUALIFIED: { label: 'Qualified', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  PROPERTY_SHORTLISTED: { label: 'Property Shortlisted', badgeClass: 'bg-violet-50 text-violet-800 border-violet-200' },
  VIEWING_DISCUSSION: { label: 'Viewing / Discussion', badgeClass: 'bg-purple-50 text-purple-800 border-purple-200' },
  NEGOTIATION: { label: 'Negotiation', badgeClass: 'bg-orange-50 text-orange-800 border-orange-200' },
  DEAL_SUBMITTED: { label: 'Deal Submitted', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200' },
  CONVERTED: { label: 'Converted', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  NRR: { label: 'NRR (No Response)', badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-300' },
  UNREACHABLE: { label: 'Unreachable', badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-300' },
  NOT_INTERESTED: { label: 'Not Interested', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
  LOST: { label: 'Lost', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
}

export function isAgentAllowedLeadStatus(status: LeadStatus): boolean {
  return AGENT_ALLOWED_LEAD_STATUSES.includes(status)
}

export function requiresOutcomeReason(status: LeadStatus): boolean {
  return OUTCOME_REASON_REQUIRED_STATUSES.includes(status)
}

export function createEmptyLeadStatusCounts(): Record<LeadStatus, number> {
  return {
    NEW: 0,
    UNASSIGNED: 0,
    CONTACT_ATTEMPTED: 0,
    CONTACTED: 0,
    IN_PROGRESS: 0,
    QUALIFIED: 0,
    PROPERTY_SHORTLISTED: 0,
    VIEWING_DISCUSSION: 0,
    NEGOTIATION: 0,
    DEAL_SUBMITTED: 0,
    CONVERTED: 0,
    NRR: 0,
    UNREACHABLE: 0,
    NOT_INTERESTED: 0,
    LOST: 0,
  }
}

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
    if (existingLead.isDeleted) {
      if (name) patch.name = name
      if (email) patch.email = email
      if (phone) patch.phone = phone
      if (country) patch.country = country
      patch.isDeleted = false
      patch.deletedAt = null
      patch.deletedByAdminId = null
      patch.deletedReason = null
      patch.wasPreviouslyDeleted = true
      patch.reEnquiredAfterDeleteAt = new Date()
      patch.status = LeadStatus.NEW
      patch.assignedAgent = { disconnect: true }
      patch.assignedAgentAt = null
      patch.assignedSqft = null
      patch.commissionRatePerSqft = null
      patch.estimatedCommission = null
      patch.commissionStatus = null
    }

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
      update: {
        source: input.source?.trim() || 'PROPERTY_INTEREST',
        createdAt: new Date(),
      },
      create: {
        leadId: lead.id,
        propertyId: input.propertyId,
        source: input.source?.trim() || 'PROPERTY_INTEREST',
      },
    })
  }

  return { lead, created }
}

/**
 * Transitions NEW leads that have remained unassigned for more than 24 hours to UNASSIGNED.
 */
export async function autoMarkStaleUnassignedLeads(prismaClient: {
  $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<number>
}): Promise<number> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
  try {
    return await prismaClient.$executeRaw`
      UPDATE "Lead"
      SET "status" = 'UNASSIGNED'::"LeadStatus", "updatedAt" = NOW()
      WHERE "status"::text = 'NEW'
        AND "assignedAgentId" IS NULL
        AND "createdAt" < ${oneDayAgo}
    `
  } catch {
    return 0
  }
}

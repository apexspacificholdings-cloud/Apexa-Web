import { db } from '@/lib/db'
import { assertLeadAccess, type AiUser } from './auth'
import { searchKnowledgeChunks } from './knowledgeSync'

export interface LeadCrmContext {
  leadRef: string
  clientName: string
  status: string
  buyingRequirements: {
    preferredCountry: string | null
    preferredCategory: string | null
    budgetMin: string | null
    budgetMax: string | null
    budgetCurrency: string | null
    preferredBedrooms: number | null
    purchasePurpose: string | null
    preferredChannel: string | null
    requirementsSummary: string | null
  }
  enquiries: Array<{
    enquiryRef: string
    subject: string | null
    message: string | null
    propertyName: string | null
    submittedAt: string
  }>
  properties: Array<{
    name: string
    cityName: string | null
    country: string | null
    type: string | null
    price: string | null
    pipelineStatus: string
    interestSource: string
  }>
  communications: Array<{
    channel: string
    direction: string
    summary: string
    outcome: string | null
    createdAt: string
  }>
  followUps: Array<{
    title: string
    channel: string
    status: string
    dueAt: string
    outcome: string | null
  }>
  kbMatches: Array<{
    title: string
    url: string
    snippet: string
  }>
}

/**
 * Retrieves scoped CRM context for a Lead from PostgreSQL + optional pgvector property matches.
 * Security & Privacy guarantees:
 * 1. Enforces assertLeadAccess(user, leadId) -> 403 if unowned by agent.
 * 2. Explicitly selects ONLY safe fields; NEVER selects commission fields, Admin Lead.notes,
 *    EnquiryNote, Property.ownerExpectedPrice, or internal-only communications (isInternalNote=true).
 */
export async function buildLeadCrmContext(
  user: AiUser,
  leadId: string,
  opts?: { agentQuery?: string; includeKbSearch?: boolean }
): Promise<LeadCrmContext> {
  await assertLeadAccess(user, leadId)

  const lead = await db.lead.findUnique({
    where: { id: leadId },
    select: {
      leadRef: true,
      name: true,
      status: true,
      preferredCountry: true,
      preferredCategory: true,
      budgetMin: true,
      budgetMax: true,
      budgetCurrency: true,
      preferredBedrooms: true,
      purchasePurpose: true,
      preferredChannel: true,
      requirementsSummary: true,
      enquiries: {
        orderBy: { submittedAt: 'desc' },
        take: 5,
        select: {
          enquiryRef: true,
          subject: true,
          message: true,
          submittedAt: true,
          property: { select: { name: true } },
        },
      },
      propertyInterests: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          pipelineStatus: true,
          source: true,
          property: {
            select: {
              name: true,
              cityName: true,
              type: true,
              price: true,
              hasCompletedDeal: true,
              isPOA: true,
              country: { select: { displayName: true, name: true } },
            },
          },
        },
      },
      communications: {
        where: { isInternalNote: false },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          channel: true,
          direction: true,
          summary: true,
          outcome: true,
          createdAt: true,
        },
      },
      followUps: {
        orderBy: { dueAt: 'desc' },
        take: 6,
        select: {
          title: true,
          channel: true,
          status: true,
          dueAt: true,
          outcome: true,
        },
      },
    },
  })

  if (!lead) {
    throw new Error('Lead not found after access check.')
  }

  let kbMatches: LeadCrmContext['kbMatches'] = []
  if (opts?.includeKbSearch && opts.agentQuery?.trim()) {
    try {
      const hits = await searchKnowledgeChunks(opts.agentQuery, {
        visibility: 'PUBLIC',
        sourceTypes: ['PROPERTY'],
        limit: 3,
      })
      kbMatches = hits.map((h) => ({
        title: String((h.metadata as any)?.title || 'Apex Property'),
        url: String((h.metadata as any)?.url || '/collection'),
        snippet: h.content.slice(0, 450),
      }))
    } catch (err) {
      console.warn('[crmRag] Optional pgvector search skipped:', err)
    }
  }

  return {
    leadRef: lead.leadRef,
    clientName: lead.name,
    status: lead.status,
    buyingRequirements: {
      preferredCountry: lead.preferredCountry,
      preferredCategory: lead.preferredCategory,
      budgetMin: lead.budgetMin ? lead.budgetMin.toString() : null,
      budgetMax: lead.budgetMax ? lead.budgetMax.toString() : null,
      budgetCurrency: lead.budgetCurrency,
      preferredBedrooms: lead.preferredBedrooms,
      purchasePurpose: lead.purchasePurpose,
      preferredChannel: lead.preferredChannel,
      requirementsSummary: lead.requirementsSummary,
    },
    enquiries: lead.enquiries.map((e) => ({
      enquiryRef: e.enquiryRef,
      subject: e.subject,
      message: e.message,
      propertyName: e.property?.name || null,
      submittedAt: e.submittedAt.toISOString().split('T')[0],
    })),
    properties: lead.propertyInterests
      .map((pi) => ({
        name: pi.property.name,
        cityName: pi.property.cityName,
        country: pi.property.country?.displayName || pi.property.country?.name || null,
        type: pi.property.type,
        price: pi.property.hasCompletedDeal
          ? 'Acquired'
          : pi.property.isPOA
            ? 'Price on Application'
            : pi.property.price,
        pipelineStatus: pi.pipelineStatus,
        interestSource: pi.source || 'AGENT_RECOMMENDED',
      }))
      .sort((a, b) => {
        const rank = (s: string) =>
          s === 'EXPLICIT_INTEREST' ? 0 : s === 'NOT_INTERESTED' ? 2 : 1
        return rank(a.interestSource) - rank(b.interestSource)
      }),
    communications: lead.communications.map((c) => ({
      channel: c.channel,
      direction: c.direction,
      summary: c.summary,
      outcome: c.outcome,
      createdAt: c.createdAt.toISOString().split('T')[0],
    })),
    followUps: lead.followUps.map((f) => ({
      title: f.title,
      channel: f.channel,
      status: f.status,
      dueAt: f.dueAt.toISOString().split('T')[0],
      outcome: f.outcome,
    })),
    kbMatches,
  }
}

/**
 * Formats LeadCrmContext into clean plain text for the AI prompt.
 */
export function formatLeadCrmContextText(ctx: LeadCrmContext): string {
  const br = ctx.buyingRequirements
  const activeProps = ctx.properties.filter((p) => p.interestSource !== 'NOT_INTERESTED')
  const notInterestedProps = ctx.properties.filter((p) => p.interestSource === 'NOT_INTERESTED')

  const sections = [
    `Client: ${ctx.clientName} (${ctx.leadRef}) | Status: ${ctx.status}`,
    `Buying Requirements: Country=${br.preferredCountry || 'Unspecified'}, Category=${br.preferredCategory || 'Unspecified'}, Budget=${br.budgetMin || '?'} - ${br.budgetMax || '?'} ${br.budgetCurrency || ''}, Bedrooms=${br.preferredBedrooms ?? 'Unspecified'}, Purpose=${br.purchasePurpose || 'Unspecified'}, Preferred Contact=${br.preferredChannel || 'Unspecified'}${br.requirementsSummary ? `, Notes=${br.requirementsSummary}` : ''}`,
    activeProps.length > 0
      ? `Active Property Discussion / Explicit Interest (PRIORITIZE THESE):\n${activeProps
          .map(
            (p) =>
              `- ${p.name} (${[p.cityName, p.country].filter(Boolean).join(', ')}) | ${p.type || 'Residence'} | ${p.price || 'POA'} | Interest: ${p.interestSource} | Stage: ${p.pipelineStatus}`
          )
          .join('\n')}`
      : null,
    notInterestedProps.length > 0
      ? `Not Interested / Rejected Properties (DO NOT pitch, thank for, or focus the message on these):\n${notInterestedProps
          .map((p) => `- ${p.name} (Client marked NOT INTERESTED)`)
          .join('\n')}`
      : null,
    ctx.enquiries.length > 0
      ? `Historical Original Enquiries (Note: prioritize Active Properties & advisor instruction over older enquiries if a property was later marked Not Interested):\n${ctx.enquiries
          .map(
            (e) =>
              `- [${e.submittedAt}] ${e.propertyName || e.subject || e.enquiryRef}: ${e.message || ''}`
          )
          .join('\n')}`
      : null,
    ctx.communications.length > 0
      ? `Previous Communication History (most recent first):\n${ctx.communications
          .map(
            (c) =>
              `- [${c.createdAt}] ${c.direction} ${c.channel}: ${c.summary}${c.outcome ? ` (Outcome: ${c.outcome})` : ''}`
          )
          .join('\n')}`
      : 'Previous Communication History: None recorded yet.',
    ctx.followUps.length > 0
      ? `Follow-up Schedule:\n${ctx.followUps
          .map(
            (f) =>
              `- [${f.dueAt}] ${f.title} (${f.channel}, ${f.status})${f.outcome ? ` — ${f.outcome}` : ''}`
          )
          .join('\n')}`
      : null,
    ctx.kbMatches.length > 0
      ? `Relevant Apex Inventory Matches (from Knowledge Base):\n${ctx.kbMatches
          .map((m) => `- ${m.title} (${m.url}): ${m.snippet}`)
          .join('\n')}`
      : null,
  ].filter(Boolean)

  return sections.join('\n\n')
}

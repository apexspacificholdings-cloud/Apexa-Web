import assert from 'assert'
import { LeadStatus } from '@prisma/client'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  AGENT_ALLOWED_LEAD_STATUSES,
  ADMIN_ONLY_LEAD_STATUSES,
  OUTCOME_REASON_REQUIRED_STATUSES,
  LEAD_STATUS_META,
  isAgentAllowedLeadStatus,
  requiresOutcomeReason,
} from '../../src/lib/leads'

export async function runAgentCrmPhase1Tests(): Promise<boolean> {
  await enforceTestSafety('Agent CRM Phase 1 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 1: SCHEMA EXTENSION, STATUS WORKFLOW & HELPERS')

  const runTag = Date.now()
  const AGENT_CODE = `APX-AC1-${runTag.toString().slice(-5)}`
  const AGENT_EMAIL = `agent.crm.p1.${runTag}@apexpacific.test`
  const LEAD_REF = `LEAD-AC1-${runTag.toString().slice(-6)}`
  const PROP_SLUG = `test-ac1-prop-${runTag}`
  const DEAL_REF = `DEAL-AC1-${runTag.toString().slice(-6)}`

  async function cleanup() {
    await db.deal.deleteMany({ where: { dealRef: DEAL_REF } })
    await db.leadCommunication.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.leadFollowUp.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.leadPropertyInterest.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.lead.deleteMany({ where: { leadRef: LEAD_REF } })
    await db.property.deleteMany({ where: { slug: PROP_SLUG } })
    await db.agent.deleteMany({ where: { email: AGENT_EMAIL } })
  }

  await cleanup()

  try {
    await reporter.runTest('Verify extended LeadStatus enum values in PostgreSQL', async () => {
      const enumRows = await db.$queryRawUnsafe<Array<{ enumlabel: string }>>(
        `SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'LeadStatus'`
      )
      const labels = new Set(enumRows.map((r) => r.enumlabel))
      for (const expected of [
        'NEW',
        'CONTACT_ATTEMPTED',
        'CONTACTED',
        'IN_PROGRESS',
        'QUALIFIED',
        'PROPERTY_SHORTLISTED',
        'VIEWING_DISCUSSION',
        'NEGOTIATION',
        'DEAL_SUBMITTED',
        'CONVERTED',
        'NRR',
        'UNREACHABLE',
        'NOT_INTERESTED',
        'LOST',
      ]) {
        assert(labels.has(expected), `Missing LeadStatus enum value: ${expected}`)
      }
    })

    await reporter.runTest('Verify Lead requirement fields, LeadCommunication, LeadFollowUp, and Deal relations', async () => {
      const agent = await db.agent.create({
        data: {
          agentCode: AGENT_CODE,
          name: 'Phase 1 Agent',
          email: AGENT_EMAIL,
          phone: '+971501239999',
          passwordHash: 'dummyhash',
          verificationStatus: 'VERIFIED',
        },
      })

      const prop = await db.property.create({
        data: {
          slug: PROP_SLUG,
          name: 'Phase 1 Georgia Residence',
          cityName: 'Tbilisi',
          askingPriceNumeric: 150000,
          askingCurrency: 'USD',
          isPublished: true,
          isDraft: false,
        },
      })

      const lead = await db.lead.create({
        data: {
          leadRef: LEAD_REF,
          name: 'Buyer With Requirements',
          email: `buyer.ac1.${runTag}@apexpacific.test`,
          phone: '+971509998811',
          country: 'Georgia',
          status: 'PROPERTY_SHORTLISTED',
          assignedAgentId: agent.id,
          assignedAgentAt: new Date(),
          preferredCountry: 'Georgia',
          preferredCategory: 'Sky Residences',
          budgetMin: 120000,
          budgetMax: 180000,
          budgetCurrency: 'USD',
          preferredBedrooms: 2,
          purchasePurpose: 'Investment',
          preferredChannel: 'WHATSAPP',
          requirementsSummary: 'Looking for 2BR apartment in Tbilisi under USD 180k.',
        },
      })

      assert.strictEqual(lead.status, 'PROPERTY_SHORTLISTED')
      assert.strictEqual(lead.budgetCurrency, 'USD')
      assert.strictEqual(Number(lead.budgetMax), 180000)

      const comm = await db.leadCommunication.create({
        data: {
          leadId: lead.id,
          agentId: agent.id,
          channel: 'WHATSAPP',
          direction: 'OUTBOUND',
          summary: 'Shared VR Sky Tower brochure and floor plans.',
          outcome: 'Buyer requested viewing next week.',
          isInternalNote: false,
        },
      })
      assert.strictEqual(comm.channel, 'WHATSAPP')

      const interest = await db.leadPropertyInterest.create({
        data: {
          leadId: lead.id,
          propertyId: prop.id,
          recommendedByAgentId: agent.id,
          source: 'AGENT_RECOMMENDED',
        },
      })
      assert.strictEqual(interest.recommendedByAgentId, agent.id)

      const followUp = await db.leadFollowUp.create({
        data: {
          leadId: lead.id,
          propertyId: prop.id,
          assignedAgentId: agent.id,
          channel: 'CALL',
          title: 'Confirm Tbilisi viewing slot',
          dueAt: new Date(Date.now() + 86400_000),
          reminderEnabled: true,
        },
      })
      assert.strictEqual(followUp.assignedAgentId, agent.id)
      assert.strictEqual(followUp.reminderEnabled, true)

      const deal = await db.deal.create({
        data: {
          dealRef: DEAL_REF,
          propertyId: prop.id,
          leadId: lead.id,
          submittedByAgentId: agent.id,
          submittedAt: new Date(),
          transactionDate: new Date(),
          actualSalePrice: 150000,
          saleCurrency: 'USD',
          status: 'UNDER_CONTRACT',
          closingDocs: [{ name: 'MOU.pdf', url: 'https://example.com/mou.pdf' }],
        },
      })
      assert.strictEqual(deal.submittedByAgentId, agent.id)
      assert.strictEqual(deal.saleCurrency, 'USD')
    })

    await reporter.runTest('Verify status guard helpers (CONVERTED admin-only, outcome reason rules)', async () => {
      assert.strictEqual(isAgentAllowedLeadStatus(LeadStatus.CONVERTED), false)
      assert.strictEqual(ADMIN_ONLY_LEAD_STATUSES.includes(LeadStatus.CONVERTED), true)
      assert.strictEqual(AGENT_ALLOWED_LEAD_STATUSES.includes(LeadStatus.CONVERTED), false)

      assert.strictEqual(isAgentAllowedLeadStatus(LeadStatus.CONTACT_ATTEMPTED), true)
      assert.strictEqual(isAgentAllowedLeadStatus(LeadStatus.NRR), true)
      assert.strictEqual(isAgentAllowedLeadStatus(LeadStatus.DEAL_SUBMITTED), true)

      assert.strictEqual(requiresOutcomeReason(LeadStatus.LOST), true)
      assert.strictEqual(requiresOutcomeReason(LeadStatus.NOT_INTERESTED), true)
      assert.strictEqual(OUTCOME_REASON_REQUIRED_STATUSES.length, 2)
      assert.strictEqual(requiresOutcomeReason(LeadStatus.QUALIFIED), false)

      for (const status of Object.values(LeadStatus)) {
        assert(LEAD_STATUS_META[status]?.label, `Missing LEAD_STATUS_META label for ${status}`)
      }
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentCrmPhase1Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

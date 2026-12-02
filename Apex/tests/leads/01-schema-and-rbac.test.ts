import assert from 'assert'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  PERMISSIONS,
  PROPOSED_DEFAULT_ROLES,
  ensureDefaultRolesAndPermissions,
} from '../../src/lib/rbac'
import {
  generateLeadRef,
  normalizeLeadEmail,
  normalizeLeadPhone,
  mapEnquirySourceToLeadSource,
} from '../../src/lib/leads'

export async function runLeadsPhase1Tests(): Promise<boolean> {
  await enforceTestSafety('Leads Phase 1 Test Suite')
  const reporter = new SuiteReporter('LEADS CRM PHASE 1: SCHEMA, RELATIONS, HELPERS & RBAC')

  const TEST_LEAD_REF_1 = 'LEAD-TESTP101'
  const TEST_LEAD_REF_2 = 'LEAD-TESTP102'
  const TEST_PROP_SLUG = 'test-leads-phase1-property'
  const TEST_ENQ_REF = 'APX-LEADSP1-001'
  const TEST_DEAL_REF = 'DEAL-LEADSP1-001'

  async function cleanup() {
    await db.deal.deleteMany({ where: { dealRef: TEST_DEAL_REF } })
    await db.enquiry.deleteMany({ where: { enquiryRef: TEST_ENQ_REF } })
    await db.leadFollowUp.deleteMany({
      where: { lead: { leadRef: { in: [TEST_LEAD_REF_1, TEST_LEAD_REF_2] } } },
    })
    await db.leadPropertyInterest.deleteMany({
      where: { lead: { leadRef: { in: [TEST_LEAD_REF_1, TEST_LEAD_REF_2] } } },
    })
    await db.lead.deleteMany({
      where: { leadRef: { in: [TEST_LEAD_REF_1, TEST_LEAD_REF_2] } },
    })
    await db.property.deleteMany({ where: { slug: TEST_PROP_SLUG } })
  }

  await cleanup()

  try {
    await reporter.runTest('Verify Lead, LeadPropertyInterest, LeadFollowUp tables and Enquiry/Deal columns', async () => {
      const leadTable = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*) as count FROM "Lead"`
      )
      assert(leadTable && leadTable[0] !== undefined, 'Lead table must exist')

      const interestTable = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*) as count FROM "LeadPropertyInterest"`
      )
      assert(interestTable && interestTable[0] !== undefined, 'LeadPropertyInterest table must exist')

      const followUpTable = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*) as count FROM "LeadFollowUp"`
      )
      assert(followUpTable && followUpTable[0] !== undefined, 'LeadFollowUp table must exist')

      const enquiryCols = await db.$queryRawUnsafe<Array<{ column_name: string }>>(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'Enquiry' AND column_name IN ('leadId', 'messageStatus')`
      )
      assert.strictEqual(enquiryCols.length, 2, 'Enquiry table must have leadId and messageStatus columns')

      const dealCols = await db.$queryRawUnsafe<Array<{ column_name: string }>>(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'Deal' AND column_name = 'leadId'`
      )
      assert.strictEqual(dealCols.length, 1, 'Deal table must have leadId column')
    })

    await reporter.runTest('Create Lead record and enforce unique leadRef constraint', async () => {
      const lead = await db.lead.create({
        data: {
          leadRef: TEST_LEAD_REF_1,
          name: 'Phase1 Buyer',
          email: 'phase1.buyer@apexpacific.test',
          phone: '+971501112233',
          country: 'UAE',
        },
      })

      assert.strictEqual(lead.leadRef, TEST_LEAD_REF_1)
      assert.strictEqual(lead.status, 'NEW')
      assert.strictEqual(lead.source, 'WEBSITE_CONTACT')

      let duplicateCaught = false
      try {
        await db.lead.create({
          data: {
            leadRef: TEST_LEAD_REF_1,
            name: 'Duplicate Ref Buyer',
          },
        })
      } catch (err: any) {
        duplicateCaught = err?.code === 'P2002' || err?.message?.includes('Unique constraint')
      }
      assert(duplicateCaught, 'Database must reject duplicate leadRef with P2002')
    })

    await reporter.runTest('Verify LeadPropertyInterest, LeadFollowUp, Enquiry, and Deal relations', async () => {
      const lead = await db.lead.findUniqueOrThrow({ where: { leadRef: TEST_LEAD_REF_1 } })

      const property = await db.property.create({
        data: {
          slug: TEST_PROP_SLUG,
          name: 'Phase 1 Test Villa',
          cityName: 'Dubai',
          isPublished: false,
          isDraft: true,
        },
      })

      const interest = await db.leadPropertyInterest.create({
        data: {
          leadId: lead.id,
          propertyId: property.id,
          source: 'PROJECT_SHOWCASE',
        },
      })
      assert.strictEqual(interest.leadId, lead.id)
      assert.strictEqual(interest.propertyId, property.id)

      // Duplicate (leadId, propertyId) must be rejected
      let dupInterestCaught = false
      try {
        await db.leadPropertyInterest.create({
          data: {
            leadId: lead.id,
            propertyId: property.id,
          },
        })
      } catch (err: any) {
        dupInterestCaught = err?.code === 'P2002' || err?.message?.includes('Unique constraint')
      }
      assert(dupInterestCaught, 'LeadPropertyInterest must enforce unique (leadId, propertyId)')

      const enquiry = await db.enquiry.create({
        data: {
          enquiryRef: TEST_ENQ_REF,
          name: lead.name,
          email: lead.email!,
          phone: lead.phone!,
          propertyId: property.id,
          leadId: lead.id,
          messageStatus: 'NEW_INTEREST',
        },
      })
      assert.strictEqual(enquiry.leadId, lead.id)
      assert.strictEqual(enquiry.messageStatus, 'NEW_INTEREST')

      const followUp = await db.leadFollowUp.create({
        data: {
          leadId: lead.id,
          enquiryId: enquiry.id,
          propertyId: property.id,
          channel: 'CALL',
          title: 'Initial qualification call',
          dueAt: new Date(Date.now() + 86400_000),
          status: 'PENDING',
        },
      })
      assert.strictEqual(followUp.status, 'PENDING')
      assert.strictEqual(followUp.channel, 'CALL')

      const deal = await db.deal.create({
        data: {
          dealRef: TEST_DEAL_REF,
          propertyId: property.id,
          leadId: lead.id,
          buyerName: lead.name,
          buyerContact: lead.email,
          status: 'UNDER_CONTRACT',
        },
      })
      assert.strictEqual(deal.leadId, lead.id)

      const hydratedLead = await db.lead.findUniqueOrThrow({
        where: { id: lead.id },
        include: {
          propertyInterests: true,
          enquiries: true,
          followUps: true,
          deals: true,
        },
      })
      assert.strictEqual(hydratedLead.propertyInterests.length, 1)
      assert.strictEqual(hydratedLead.enquiries.length, 1)
      assert.strictEqual(hydratedLead.followUps.length, 1)
      assert.strictEqual(hydratedLead.deals.length, 1)
    })

    await reporter.runTest('Verify Lead RBAC permissions and default role seeding', async () => {
      const leadPermKeys = [
        PERMISSIONS.LEADS_READ,
        PERMISSIONS.LEADS_CREATE,
        PERMISSIONS.LEADS_UPDATE,
        PERMISSIONS.LEADS_DELETE,
        PERMISSIONS.LEADS_REPLY,
        PERMISSIONS.LEADS_REPORTS,
      ]
      for (const key of leadPermKeys) {
        assert(key.startsWith('LEADS:'), `Expected LEADS:* permission, got ${key}`)
      }

      assert(PROPOSED_DEFAULT_ROLES.SUPER_ADMIN.permissions.includes(PERMISSIONS.LEADS_DELETE))
      assert(PROPOSED_DEFAULT_ROLES.PROPERTY_MANAGER.permissions.includes(PERMISSIONS.LEADS_READ))
      assert(PROPOSED_DEFAULT_ROLES.PROPERTY_MANAGER.permissions.includes(PERMISSIONS.LEADS_REPORTS))
      assert(PROPOSED_DEFAULT_ROLES.ENQUIRY_ADVISOR.permissions.includes(PERMISSIONS.LEADS_REPLY))
      assert(PROPOSED_DEFAULT_ROLES.COMPLIANCE_OFFICER.permissions.includes(PERMISSIONS.LEADS_READ))
      assert(!PROPOSED_DEFAULT_ROLES.CONTENT_EDITOR.permissions.includes(PERMISSIONS.LEADS_READ))

      await ensureDefaultRolesAndPermissions(db)
      const dbPerms = await db.adminPermission.findMany({
        where: { module: 'LEADS' },
      })
      assert.strictEqual(dbPerms.length, 6, 'All 6 LEADS:* permissions must be seeded in AdminPermission')
    })

    await reporter.runTest('Verify Lead core helper functions (ref, normalization, source mapping)', async () => {
      const ref1 = generateLeadRef()
      const ref2 = generateLeadRef()
      assert(/^LEAD-[A-Z0-9]{8}$/.test(ref1), `Invalid leadRef format: ${ref1}`)
      assert.notStrictEqual(ref1, ref2)

      assert.strictEqual(normalizeLeadEmail('  Buyer@Example.COM '), 'buyer@example.com')
      assert.strictEqual(normalizeLeadEmail('   '), null)

      assert.strictEqual(normalizeLeadPhone('+971 50-123 4567'), '+971501234567')
      assert.strictEqual(normalizeLeadPhone('050 123 4567'), '0501234567')
      assert.strictEqual(normalizeLeadPhone(''), null)

      assert.strictEqual(mapEnquirySourceToLeadSource('WEBSITE_CONTACT', 'prop_123'), 'PROPERTY_INTEREST')
      assert.strictEqual(mapEnquirySourceToLeadSource('PROJECT_SHOWCASE', null), 'PROPERTY_INTEREST')
      assert.strictEqual(mapEnquirySourceToLeadSource('PHONE_INQUIRY', null), 'PHONE_INQUIRY')
      assert.strictEqual(mapEnquirySourceToLeadSource('WEBSITE_CONTACT', null), 'WEBSITE_CONTACT')
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runLeadsPhase1Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

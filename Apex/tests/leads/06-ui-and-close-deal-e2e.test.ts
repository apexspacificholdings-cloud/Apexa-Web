import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { ensureDefaultRolesAndPermissions } from '../../src/lib/rbac'
import { POST as submitEnquiry } from '../../src/app/api/enquiries/route'
import { GET as searchLeads } from '../../src/app/api/admin/leads/route'
import { GET as listLeadMessages } from '../../src/app/api/admin/leads/messages/route'
import { POST as closeDealRoute } from '../../src/app/api/admin/properties/[id]/close-deal/route'
import { GET as getLeadDeals } from '../../src/app/api/admin/leads/deals/route'
import { GET as getLeadsOverview } from '../../src/app/api/admin/leads/overview/route'

export async function runLeadsPhase6UiAndE2eTests(): Promise<boolean> {
  await enforceTestSafety('Leads Phase 7 UI & E2E Test Suite')
  const reporter = new SuiteReporter('LEADS CRM PHASE 7: E2E DATA FLOW & CLOSE DEAL DROPDOWN CONTRACT')

  const runTag = Date.now()
  const PROP_SLUG = `test-leads-p7-e2e-${runTag}`
  const BUYER_EMAIL = `p7.e2e.buyer.${runTag}@apexpacific.test`
  const BUYER_PHONE = `+97158${runTag.toString().slice(-7)}`
  const PHONE_ONLY_LEAD_REF = `LEAD-P7PO-${runTag.toString().slice(-6)}`

  async function cleanup() {
    await db.enquiry.deleteMany({ where: { email: BUYER_EMAIL } })
    await db.leadPropertyInterest.deleteMany({
      where: {
        lead: {
          OR: [{ email: BUYER_EMAIL }, { leadRef: PHONE_ONLY_LEAD_REF }],
        },
      },
    })
    await db.lead.deleteMany({
      where: {
        OR: [{ email: BUYER_EMAIL }, { leadRef: PHONE_ONLY_LEAD_REF }],
      },
    })
  }

  await cleanup()
  await ensureDefaultRolesAndPermissions(db)
  const adminSession = await getTestAdminSession()
  const authHeaders = {
    'content-type': 'application/json',
    cookie: adminSession.cookieHeader,
  }

  let propertyId = ''
  let leadId = ''

  try {
    await reporter.runTest('E2E Step 1: Client registers property interest -> creates Lead & Lead Message', async () => {
      const prop = await db.property.create({
        data: {
          slug: PROP_SLUG,
          name: `P7 E2E Residence ${runTag}`,
          cityName: 'Dubai',
          isPublished: true,
          isDraft: false,
        },
      })
      propertyId = prop.id

      const enqRes = await submitEnquiry(
        new NextRequest('http://localhost:3000/api/enquiries', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.77.88.99' },
          body: JSON.stringify({
            name: `P7 E2E Buyer ${runTag}`,
            email: BUYER_EMAIL,
            phone: BUYER_PHONE,
            country: 'UAE',
            propertyId,
            source: 'PROJECT_SHOWCASE',
            message: 'Interested in immediate acquisition.',
            consent: true,
          }),
        })
      )
      assert.strictEqual(enqRes.status, 200)

      const msgRes = await listLeadMessages(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages?search=${encodeURIComponent(BUYER_EMAIL)}`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(msgRes.status, 200)
      const msgData = await msgRes.json()
      assert.strictEqual(msgData.messages.length, 1)
      assert(msgData.messages[0].lead?.id)
      leadId = msgData.messages[0].lead.id
    })

    await reporter.runTest('E2E Step 2: Close Deal searchable dropdown returns Lead email & phone fallback', async () => {
      // Create a phone-only lead to verify fallback contract
      await db.lead.create({
        data: {
          leadRef: PHONE_ONLY_LEAD_REF,
          name: `P7 Phone Only ${runTag}`,
          phone: `+97157${runTag.toString().slice(-7)}`,
          source: 'PHONE_INQUIRY',
        },
      })

      const searchRes = await searchLeads(
        new NextRequest(`http://localhost:3000/api/admin/leads?search=${encodeURIComponent(String(runTag))}&limit=25`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(searchRes.status, 200)
      const data = await searchRes.json()
      const emailLead = data.leads.find((l: any) => l.id === leadId)
      const phoneLead = data.leads.find((l: any) => l.leadRef === PHONE_ONLY_LEAD_REF)

      assert(emailLead, 'Email-bearing lead must appear in searchable dropdown')
      assert.strictEqual(emailLead.email || emailLead.phone || '', BUYER_EMAIL, 'Auto-fill must prioritize email')

      assert(phoneLead, 'Phone-only lead must appear in searchable dropdown')
      assert((phoneLead.email || phoneLead.phone || '').startsWith('+97157'), 'Auto-fill must fall back to phone')
    })

    await reporter.runTest('E2E Step 3: Selecting Lead in Close Deal converts Lead & updates Deals & Overview', async () => {
      const closeRes = await closeDealRoute(
        new NextRequest(`http://localhost:3000/api/admin/properties/${propertyId}/close-deal`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            actualSalePrice: 7500000,
            currency: 'AED',
            keepPubliclyVisible: true,
            buyerName: `P7 E2E Buyer ${runTag}`,
            buyerContact: BUYER_EMAIL,
            leadId,
          }),
        }),
        { params: Promise.resolve({ id: propertyId }) }
      )
      assert.strictEqual(closeRes.status, 200)
      const closeData = await closeRes.json()
      assert.strictEqual(closeData.lead.status, 'CONVERTED')

      const dealsRes = await getLeadDeals(
        new NextRequest(`http://localhost:3000/api/admin/leads/deals?search=${encodeURIComponent(BUYER_EMAIL)}`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(dealsRes.status, 200)
      const dealsData = await dealsRes.json()
      assert.strictEqual(dealsData.deals.length, 1)
      assert.strictEqual(dealsData.deals[0].effectivePrice, 7500000)

      const overviewRes = await getLeadsOverview(
        new NextRequest('http://localhost:3000/api/admin/leads/overview', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(overviewRes.status, 200)
      const overview = await overviewRes.json()
      assert(overview.pipeline.CONVERTED >= 1)
      assert(overview.revenue.completedDealsCount >= 1)
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runLeadsPhase6UiAndE2eTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

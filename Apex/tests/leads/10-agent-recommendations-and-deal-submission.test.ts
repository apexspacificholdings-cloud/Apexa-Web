import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { ensureDefaultRolesAndPermissions } from '../../src/lib/rbac'
import { signAgentToken, AGENT_SESSION_COOKIE_NAME } from '../../src/lib/agent/agentAuth'
import { GET as searchInventory } from '../../src/app/api/agent/properties/inventory/route'
import { POST as recommendProperty } from '../../src/app/api/agent/leads/[id]/recommend-property/route'
import { POST as submitDeal } from '../../src/app/api/agent/leads/[id]/submit-deal/route'
import { GET as getAdminLiveCheck } from '../../src/app/api/admin/live-check/route'
import { POST as adminCloseDeal } from '../../src/app/api/admin/properties/[id]/close-deal/route'
import { GET as getAgentDashboard } from '../../src/app/api/agent/dashboard/route'

export async function runAgentCrmPhase3Tests(): Promise<boolean> {
  await enforceTestSafety('Agent CRM Phase 3 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 3-4: RECOMMENDATIONS, DEAL SUBMISSION & DASHBOARD')

  const runTag = Date.now()
  const AGENT_EMAIL = `agent.crm.p3.${runTag}@apexpacific.test`
  const LEAD_REF = `LEAD-AC3-${runTag.toString().slice(-6)}`
  const PROP_TH_SLUG = `test-ac3-thailand-${runTag}`
  const PROP_GE_SLUG = `test-ac3-georgia-${runTag}`

  async function cleanup() {
    await db.leadCommunication.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.leadPropertyInterest.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.lead.deleteMany({ where: { leadRef: LEAD_REF } })
    await db.agent.deleteMany({ where: { email: AGENT_EMAIL } })
  }

  await cleanup()
  await ensureDefaultRolesAndPermissions(db)
  const adminSession = await getTestAdminSession()

  let agentCookie = ''
  let agentId = ''
  let leadId = ''
  let propThId = ''
  let propGeId = ''

  try {
    await reporter.runTest('Setup: Create Verified Agent, Lead, and multi-currency Properties (THB & GEL)', async () => {
      const agent = await db.agent.create({
        data: {
          agentCode: `APX-P3-${runTag.toString().slice(-4)}`,
          name: 'Phase 3 Agent',
          email: AGENT_EMAIL,
          phone: '+971504440001',
          passwordHash: 'hash',
          verificationStatus: 'VERIFIED',
        },
      })
      agentId = agent.id
      agentCookie = `${AGENT_SESSION_COOKIE_NAME}=${await signAgentToken({
        id: agent.id,
        agentCode: agent.agentCode,
        email: agent.email,
        name: agent.name,
        verificationStatus: agent.verificationStatus,
      })}`

      const pTh = await db.property.create({
        data: {
          slug: PROP_TH_SLUG,
          name: `Phuket Ocean Villa ${runTag}`,
          cityName: 'Phuket',
          askingPriceNumeric: 25000000,
          askingCurrency: 'THB',
          isPublished: true,
          isDraft: false,
        },
      })
      const pGe = await db.property.create({
        data: {
          slug: PROP_GE_SLUG,
          name: `Tbilisi Sky Tower ${runTag}`,
          cityName: 'Tbilisi',
          askingPriceNumeric: 420000,
          askingCurrency: 'GEL',
          isPublished: true,
          isDraft: false,
        },
      })
      propThId = pTh.id
      propGeId = pGe.id

      const lead = await db.lead.create({
        data: {
          leadRef: LEAD_REF,
          name: 'Multi-Currency Buyer',
          email: `buyer.ac3.${runTag}@apexpacific.test`,
          phone: '+66812345678',
          country: 'Thailand',
          status: 'QUALIFIED',
          assignedAgentId: agent.id,
          assignedAgentAt: new Date(),
        },
      })
      leadId = lead.id
    })

    await reporter.runTest('GET /api/agent/properties/inventory filters across currencies (THB, GEL)', async () => {
      const thRes = await searchInventory(
        new NextRequest(`http://localhost:3000/api/agent/properties/inventory?currency=THB&search=${runTag}`, {
          headers: { cookie: agentCookie },
        })
      )
      assert.strictEqual(thRes.status, 200)
      const thData = await thRes.json()
      assert.strictEqual(thData.properties.length, 1)
      assert.strictEqual(thData.properties[0].id, propThId)

      const geRes = await searchInventory(
        new NextRequest(`http://localhost:3000/api/agent/properties/inventory?currency=GEL&search=${runTag}`, {
          headers: { cookie: agentCookie },
        })
      )
      assert.strictEqual(geRes.status, 200)
      const geData = await geRes.json()
      assert.strictEqual(geData.properties.length, 1)
      assert.strictEqual(geData.properties[0].id, propGeId)
    })

    await reporter.runTest('POST /api/agent/leads/[id]/recommend-property attaches property recommendation', async () => {
      const res = await recommendProperty(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/recommend-property`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ propertyId: propThId, notes: 'Matches Phuket beachfront brief.' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(res.status, 201)
      const data = await res.json()
      assert.strictEqual(data.interest.recommendedByAgentId, agentId)
      assert.strictEqual(data.interest.property.askingCurrency, 'THB')
    })

    await reporter.runTest('POST /api/agent/leads/[id]/submit-deal validates currency, sets DEAL_SUBMITTED (not CONVERTED), and notifies Admin', async () => {
      // Invalid currency rejected
      const badCur = await submitDeal(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/submit-deal`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ propertyId: propThId, actualSalePrice: 24000000, currency: 'XYZ' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(badCur.status, 400)

      // JPY fractional minorUnits rejected
      const badJpy = await submitDeal(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/submit-deal`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ propertyId: propThId, actualSalePrice: 150000.5, currency: 'JPY' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(badJpy.status, 400)

      // Missing mandatory closingDocs should fail with 400
      const missingDocsRes = await submitDeal(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/submit-deal`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({
            propertyId: propThId,
            actualSalePrice: 24500000,
            currency: 'THB',
            notes: 'Missing docs check',
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(missingDocsRes.status, 400)

      // Valid THB deal submission with mandatory closing document
      const okRes = await submitDeal(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/submit-deal`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({
            propertyId: propThId,
            actualSalePrice: 24500000,
            currency: 'THB',
            notes: 'Buyer signed reservation agreement.',
            closingDocs: [
              { name: 'Signed_MOU.pdf', url: 'https://example.com/Signed_MOU.pdf' },
            ],
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(okRes.status, 201)
      const okData = await okRes.json()
      assert.strictEqual(okData.leadStatus, 'DEAL_SUBMITTED')
      assert.strictEqual(okData.deal.status, 'UNDER_CONTRACT')
      assert.strictEqual(okData.deal.saleCurrency, 'THB')

      // Property must NOT be marked sold until Admin confirms
      const propCheck = await db.property.findUniqueOrThrow({ where: { id: propThId } })
      assert.strictEqual(propCheck.hasCompletedDeal, false)

      // Admin live-check surfaces submitted deal
      const liveRes = await getAdminLiveCheck(
        new NextRequest('http://localhost:3000/api/admin/live-check', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(liveRes.status, 200)
      const liveData = await liveRes.json()
      assert(liveData.submittedDealsCount >= 1)
      assert(liveData.recentSubmittedDeals.some((d: any) => d.id === okData.deal.id))
    })

    await reporter.runTest('Admin Close Deal finalizes CONVERTED, marks Property sold, and updates Agent Dashboard metrics', async () => {
      const closeRes = await adminCloseDeal(
        new NextRequest(`http://localhost:3000/api/admin/properties/${propThId}/close-deal`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: adminSession.cookieHeader },
          body: JSON.stringify({
            actualSalePrice: 24500000,
            currency: 'THB',
            keepPubliclyVisible: true,
            leadId,
          }),
        }),
        { params: Promise.resolve({ id: propThId }) }
      )
      assert.strictEqual(closeRes.status, 200)
      const closed = await closeRes.json()
      assert.strictEqual(closed.lead.status, 'CONVERTED')
      assert.strictEqual(closed.property.hasCompletedDeal, true)

      const dashRes = await getAgentDashboard(
        new NextRequest('http://localhost:3000/api/agent/dashboard', {
          headers: { cookie: agentCookie },
        })
      )
      assert.strictEqual(dashRes.status, 200)
      const dash = await dashRes.json()
      assert.strictEqual(dash.leadMetrics.convertedLeads, 1)
      assert.strictEqual(dash.leadMetrics.totalAssignedLeads, 1)
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentCrmPhase3Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

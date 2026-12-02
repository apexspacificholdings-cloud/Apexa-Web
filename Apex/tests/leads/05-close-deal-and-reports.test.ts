import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { ensureDefaultRolesAndPermissions } from '../../src/lib/rbac'
import { POST as closeDealRoute } from '../../src/app/api/admin/properties/[id]/close-deal/route'
import { GET as getLeadProfile } from '../../src/app/api/admin/leads/[id]/route'
import { GET as getLeadDeals } from '../../src/app/api/admin/leads/deals/route'
import { GET as getLeadReports } from '../../src/app/api/admin/leads/reports/route'
import { SlidingWindowRateLimiter } from '../../src/lib/rateLimit'

export async function runLeadsPhase5Tests(): Promise<boolean> {
  await enforceTestSafety('Leads Phase 5 Test Suite')
  const reporter = new SuiteReporter('LEADS CRM PHASE 5: CLOSE DEAL, DEALS & REVENUE, AND REPORTS')

  const runTag = Date.now()
  const PROP_SLUG_1 = `test-leads-p5-prop-1-${runTag}`
  const PROP_SLUG_2 = `test-leads-p5-prop-2-${runTag}`
  const BUYER_EMAIL_1 = `p5.existing.buyer.${runTag}@apexpacific.test`
  const BUYER_EMAIL_2 = `p5.inline.buyer.${runTag}@apexpacific.test`

  async function cleanup() {
    await db.leadPropertyInterest.deleteMany({
      where: { lead: { email: { in: [BUYER_EMAIL_1, BUYER_EMAIL_2] } } },
    })
    await db.lead.deleteMany({
      where: { email: { in: [BUYER_EMAIL_1, BUYER_EMAIL_2] } },
    })
  }

  await cleanup()
  await ensureDefaultRolesAndPermissions(db)
  const adminSession = await getTestAdminSession()
  const authHeaders = {
    'content-type': 'application/json',
    cookie: adminSession.cookieHeader,
  }

  let prop1Id = ''
  let prop2Id = ''
  let existingLeadId = ''
  let inlineLeadId = ''

  try {
    await reporter.runTest('Setup: Create two properties and one existing Lead', async () => {
      const p1 = await db.property.create({
        data: { slug: PROP_SLUG_1, name: `P5-${runTag} Marina Mansion`, cityName: 'Dubai', isPublished: true, isDraft: false },
      })
      const p2 = await db.property.create({
        data: { slug: PROP_SLUG_2, name: `P5-${runTag} Palm Sky Villa`, cityName: 'Dubai', isPublished: true, isDraft: false },
      })
      prop1Id = p1.id
      prop2Id = p2.id

      const lead = await db.lead.create({
        data: {
          leadRef: `LEAD-TP5-${runTag.toString().slice(-6)}`,
          name: 'P5 Existing Buyer',
          email: BUYER_EMAIL_1,
          phone: '+971504445566',
          country: 'UAE',
          status: 'QUALIFIED',
          source: 'PROPERTY_INTEREST',
        },
      })
      existingLeadId = lead.id
    })

    await reporter.runTest('Close Deal with existing leadId converts Lead to CONVERTED and links profile', async () => {
      const req = new NextRequest(`http://localhost:3000/api/admin/properties/${prop1Id}/close-deal`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          actualSalePrice: 5000000,
          currency: 'USD',
          keepPubliclyVisible: true,
          buyerName: 'P5 Existing Buyer',
          buyerContact: BUYER_EMAIL_1,
          leadId: existingLeadId,
          notes: 'Closed via Lead dropdown',
        }),
      })
      const res = await closeDealRoute(req, { params: Promise.resolve({ id: prop1Id }) })
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      assert.strictEqual(data.deal.leadId, existingLeadId)
      assert.strictEqual(data.lead.status, 'CONVERTED')
      assert(data.lead.convertedAt)

      const profileRes = await getLeadProfile(
        new NextRequest(`http://localhost:3000/api/admin/leads/${existingLeadId}`, {
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: existingLeadId }) }
      )
      assert.strictEqual(profileRes.status, 200)
      const profile = await profileRes.json()
      assert.strictEqual(profile.lead.status, 'CONVERTED')
      assert.strictEqual(profile.lead.deals.length, 1)
      assert.strictEqual(profile.lead.deals[0].property.id, prop1Id)
      assert.strictEqual(profile.lead.propertyInterests.length, 1)
    })

    await reporter.runTest('Close Deal with inline createLead creates Lead as CONVERTED', async () => {
      const req = new NextRequest(`http://localhost:3000/api/admin/properties/${prop2Id}/close-deal`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          actualSalePrice: 10000000,
          currency: 'AED',
          keepPubliclyVisible: false,
          buyerName: 'P5 Inline Buyer',
          buyerContact: BUYER_EMAIL_2,
          createLead: {
            name: 'P5 Inline Buyer',
            email: BUYER_EMAIL_2,
            phone: `+97159${runTag.toString().slice(-7)}`,
            country: 'UK',
          },
        }),
      })
      const res = await closeDealRoute(req, { params: Promise.resolve({ id: prop2Id }) })
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      assert(data.deal.leadId, 'Inline createLead must link Deal.leadId')
      inlineLeadId = data.deal.leadId
      assert.strictEqual(data.lead.status, 'CONVERTED')
      assert(data.lead.convertedAt)
    })

    await reporter.runTest('GET /api/admin/leads/deals returns lead-linked deals and multi-currency summary', async () => {
      const res = await getLeadDeals(
        new NextRequest(`http://localhost:3000/api/admin/leads/deals?search=P5-${runTag}`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      assert.strictEqual(data.deals.length, 2)
      assert.strictEqual(data.summary.completedDeals, 2)
      const usdBucket = data.summary.byCurrency.find((c: any) => c.currency === 'USD')
      const aedBucket = data.summary.byCurrency.find((c: any) => c.currency === 'AED')
      assert(usdBucket && usdBucket.amount === 5000000)
      assert(aedBucket && aedBucket.amount === 10000000)
    })

    await reporter.runTest('GET /api/admin/leads/reports returns funnel, attribution, and CSV export', async () => {
      const jsonRes = await getLeadReports(
        new NextRequest('http://localhost:3000/api/admin/leads/reports?range=all', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(jsonRes.status, 200)
      const report = await jsonRes.json()
      assert(report.funnel.CONVERTED >= 2)
      assert(report.funnel.total >= 2)
      assert(report.bySource.length >= 1)
      assert(report.byCountry.length >= 1)
      assert(report.topProperties.some((p: any) => p.propertyId === prop1Id || p.propertyId === prop2Id))

      const csvRes = await getLeadReports(
        new NextRequest('http://localhost:3000/api/admin/leads/reports?range=all&format=csv', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(csvRes.status, 200)
      assert(csvRes.headers.get('content-type')?.includes('text/csv'))
      const csvText = await csvRes.text()
      assert(csvText.startsWith('Lead Ref,Name,Email'))
      assert(csvText.includes(BUYER_EMAIL_1))
      assert(csvText.includes(BUYER_EMAIL_2))
      assert(inlineLeadId.length > 0)
    })

    await reporter.runTest('Security: CSV formula injection escaping and bounded rate limiter', async () => {
      const formulaLead = await db.lead.create({
        data: {
          leadRef: `LEAD-CSV-${runTag.toString().slice(-6)}`,
          name: '=CMD("calc")',
          email: `csv.sec.${runTag}@apexpacific.test`,
          source: 'MANUAL',
        },
      })

      try {
        const csvRes = await getLeadReports(
          new NextRequest('http://localhost:3000/api/admin/leads/reports?range=all&format=csv', {
            headers: { cookie: adminSession.cookieHeader },
          })
        )
        assert.strictEqual(csvRes.status, 200)
        const csvText = await csvRes.text()
        assert(csvText.includes("'=CMD"), 'Leading = must be neutralized with single quote in CSV')
      } finally {
        await db.lead.delete({ where: { id: formulaLead.id } })
      }

      const limiter = new SlidingWindowRateLimiter({ maxRequests: 2, windowMs: 60_000, maxKeys: 3 })
      assert.strictEqual(limiter.check('ip-1').allowed, true)
      assert.strictEqual(limiter.check('ip-1').allowed, true)
      const blocked = limiter.check('ip-1')
      assert.strictEqual(blocked.allowed, false)
      assert(blocked.retryAfterSeconds >= 1)
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runLeadsPhase5Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

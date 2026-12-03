import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { ensureDefaultRolesAndPermissions } from '../../src/lib/rbac'
import { signAgentToken, AGENT_SESSION_COOKIE_NAME } from '../../src/lib/agent/agentAuth'
import { GET as getAgentNotifications } from '../../src/app/api/agent/notifications/route'
import { GET as searchInventory } from '../../src/app/api/agent/properties/inventory/route'
import { GET as getAgentCommissions } from '../../src/app/api/agent/commissions/route'
import { GET as getAdminAgentsLeads } from '../../src/app/api/admin/agents/leads/route'

export async function runAgentCrmEnhancementsTests(): Promise<boolean> {
  await enforceTestSafety('Agent CRM Enhancements Test Suite')
  const reporter = new SuiteReporter('AGENT CRM ENHANCEMENTS: REMINDERS, BUDGET MATCHER, COMMISSIONS & ADMIN MONITOR')

  const runTag = Date.now()
  const AGENT_EMAIL = `agent.crm.enh.${runTag}@apexpacific.test`
  const LEAD_REF = `LEAD-ENH-${runTag.toString().slice(-6)}`
  const PROP_MATCH_SLUG = `test-enh-match-${runTag}`
  const PROP_OVER_SLUG = `test-enh-over-${runTag}`
  const DEAL_REF = `DEAL-ENH-${runTag.toString().slice(-6)}`

  async function cleanup() {
    await db.deal.deleteMany({ where: { dealRef: DEAL_REF } })
    await db.leadFollowUp.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.lead.deleteMany({ where: { leadRef: LEAD_REF } })
    await db.property.deleteMany({ where: { slug: { in: [PROP_MATCH_SLUG, PROP_OVER_SLUG] } } })
    await db.agentNotification.deleteMany({ where: { agent: { email: AGENT_EMAIL } } })
    await db.agent.deleteMany({ where: { email: AGENT_EMAIL } })
  }

  await cleanup()
  await ensureDefaultRolesAndPermissions(db)
  const adminSession = await getTestAdminSession()

  let agentId = ''
  let agentCookie = ''
  let leadId = ''
  let matchPropId = ''

  try {
    await reporter.runTest('Setup: Create Verified Agent, Assigned Lead, and Multi-Currency Properties', async () => {
      const agent = await db.agent.create({
        data: {
          agentCode: `APX-ENH-${runTag.toString().slice(-4)}`,
          name: 'Enhancement Test Agent',
          email: AGENT_EMAIL,
          phone: '+60123456789',
          passwordHash: 'hash',
          verificationStatus: 'VERIFIED',
        },
      })
      agentId = agent.id
      const token = await signAgentToken({
        id: agent.id,
        email: agent.email,
        agentCode: agent.agentCode,
        name: agent.name,
        verificationStatus: agent.verificationStatus,
      })
      agentCookie = `${AGENT_SESSION_COOKIE_NAME}=${token}`

      const lead = await db.lead.create({
        data: {
          leadRef: LEAD_REF,
          name: 'Enhancement Buyer',
          email: `buyer.enh.${runTag}@apexpacific.test`,
          source: 'MANUAL',
          status: 'IN_PROGRESS',
          assignedAgentId: agent.id,
          assignedAgentAt: new Date(),
        },
      })
      leadId = lead.id

      const country = await db.country.findFirst()
      assert(country, 'Seeded country must exist')

      // 80,000 MYR ~ 18,000 USD (at 4.45 MYR/USD). +20% = 96,000 MYR (~21,573 USD).
      // Create one property at 20,000 USD (within +20% of 80k MYR) and one at 500,000 USD (outside).
      const matchProp = await db.property.create({
        data: {
          slug: PROP_MATCH_SLUG,
          name: `Test Match Villa ${runTag}`,
          countryId: country.id,
          type: 'Villas',
          price: '$20,000',
          askingPriceNumeric: 20000,
          askingCurrency: 'USD',
          isPublished: true,
          isDraft: false,
        },
      })
      matchPropId = matchProp.id

      await db.property.create({
        data: {
          slug: PROP_OVER_SLUG,
          name: `Test Overbudget Mansion ${runTag}`,
          countryId: country.id,
          type: 'Villas',
          price: '$500,000',
          askingPriceNumeric: 500000,
          askingCurrency: 'USD',
          isPublished: true,
          isDraft: false,
        },
      })
    })

    await reporter.runTest('1. 30-Minute Follow-up Reminder creates AgentNotification once', async () => {
      const dueIn20Min = new Date(Date.now() + 20 * 60 * 1000)
      const fu = await db.leadFollowUp.create({
        data: {
          leadId,
          assignedAgentId: agentId,
          title: 'Call Buyer About Shortlist',
          channel: 'CALL',
          dueAt: dueIn20Min,
          status: 'PENDING',
          reminderEnabled: true,
          reminderSentAt: null,
        },
      })

      const req1 = new NextRequest('http://localhost:3000/api/agent/notifications', {
        headers: { cookie: agentCookie },
      })
      const res1 = await getAgentNotifications(req1)
      assert.strictEqual(res1.status, 200)
      const data1 = await res1.json()
      const reminderNotifs = (data1.notifications || []).filter(
        (n: any) => n.type === 'FOLLOW_UP_REMINDER' && n.linkUrl === `/agent/leads/${leadId}`
      )
      assert.strictEqual(reminderNotifs.length, 1, 'Should generate 1 FOLLOW_UP_REMINDER notification')

      const updatedFu = await db.leadFollowUp.findUnique({ where: { id: fu.id } })
      assert(updatedFu?.reminderSentAt, 'reminderSentAt should be stamped')

      // Second fetch should NOT duplicate notification
      const req2 = new NextRequest('http://localhost:3000/api/agent/notifications', {
        headers: { cookie: agentCookie },
      })
      const res2 = await getAgentNotifications(req2)
      assert.strictEqual(res2.status, 200)
      const data2 = await res2.json()
      const reminderNotifs2 = (data2.notifications || []).filter(
        (n: any) => n.type === 'FOLLOW_UP_REMINDER' && n.linkUrl === `/agent/leads/${leadId}`
      )
      assert.strictEqual(reminderNotifs2.length, 1, 'Should not duplicate reminder notification')
    })

    await reporter.runTest('2. Multi-currency +20% Budget Property Search returns matching & excludes overbudget', async () => {
      const req = new NextRequest(
        `http://localhost:3000/api/agent/properties/inventory?search=${runTag}&budget=80000&budgetCurrency=MYR&tolerancePct=20`,
        { headers: { cookie: agentCookie } }
      )
      const res = await searchInventory(req)
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      const slugs = (data.properties || []).map((p: any) => p.slug)
      assert(slugs.includes(PROP_MATCH_SLUG), '20,000 USD property should match 80,000 MYR +20% budget')
      assert(!slugs.includes(PROP_OVER_SLUG), '500,000 USD property should be excluded from 80,000 MYR +20% budget')

      const matched = data.properties.find((p: any) => p.slug === PROP_MATCH_SLUG)
      assert(matched.convertedPriceInBudgetCurrency > 0, 'Should include convertedPriceInBudgetCurrency')
      assert.strictEqual(matched.budgetCurrency, 'MYR')
    })

    await reporter.runTest('3. Agent Commissions includes closed buyer-side deals (submittedByAgentId)', async () => {
      await db.deal.create({
        data: {
          dealRef: DEAL_REF,
          leadId,
          propertyId: matchPropId,
          submittedByAgentId: agentId,
          buyerName: 'Enhancement Buyer',
          actualSalePrice: 20000,
          saleCurrency: 'USD',
          status: 'UNDER_CONTRACT',
        },
      })

      const req = new NextRequest('http://localhost:3000/api/agent/commissions?period=all', {
        headers: { cookie: agentCookie },
      })
      const res = await getAgentCommissions(req)
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      const found = (data.records || []).find((d: any) => d.dealRef === DEAL_REF)
      assert(found, 'Buyer-side submitted deal should appear in Agent Commissions')
      assert(found.commissionAmount > 0, 'Commission amount should be calculated')
    })

    await reporter.runTest('4. Admin Agent Leads & Activity API returns agentPerformance and leads', async () => {
      const req = new NextRequest(
        `http://localhost:3000/api/admin/agents/leads?agentId=${agentId}`,
        { headers: { cookie: adminSession.cookieHeader } }
      )
      const res = await getAdminAgentsLeads(req)
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      assert(Array.isArray(data.agentPerformance), 'agentPerformance should be an array')
      assert(Array.isArray(data.leads), 'leads should be an array')
      const perf = data.agentPerformance.find((a: any) => a.agentId === agentId)
      assert(perf, 'Test agent should be present in agentPerformance')
      assert.strictEqual(perf.totalLeads, 1)
      const leadRow = data.leads.find((l: any) => l.leadRef === LEAD_REF)
      assert(leadRow, 'Test lead should be present in leads list')
    })
  } finally {
    await cleanup()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentCrmEnhancementsTests().then((ok) => process.exit(ok ? 0 : 1))
}

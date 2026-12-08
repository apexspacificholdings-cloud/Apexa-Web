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
import { PATCH as patchAgentLead } from '../../src/app/api/agent/leads/[id]/route'
import { PATCH as patchAgentFollowUp } from '../../src/app/api/agent/leads/[id]/follow-ups/route'
import { GET as getAdminLiveCheck } from '../../src/app/api/admin/live-check/route'
import { GET as getAdminLeads } from '../../src/app/api/admin/leads/route'
import { GET as getAdminMessages } from '../../src/app/api/admin/leads/messages/route'
import { GET as getLiveCurrency } from '../../src/app/api/currency/live/route'
import { PATCH as patchRecommendProperty } from '../../src/app/api/agent/leads/[id]/recommend-property/route'
import { POST as impersonateAgent } from '../../src/app/api/admin/agents/[id]/impersonate/route'
import { PATCH as patchAdminAgent } from '../../src/app/api/admin/agents/[id]/route'
import { PATCH as patchAdminLead, DELETE as deleteAdminLead } from '../../src/app/api/admin/leads/[id]/route'
import { upsertLeadFromEnquiry } from '../../src/lib/leads'
import bcrypt from 'bcryptjs'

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
      assert.strictEqual(found.commissionCurrency, 'USD', 'Commission currency should match property/sale currency (USD)')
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

    await reporter.runTest('5. Agent Qualifies Lead alerts Admin live-check & Follow-up Complete logs call outcome', async () => {
      const qualRes = await patchAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ status: 'QUALIFIED' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(qualRes.status, 200)

      const liveRes = await getAdminLiveCheck(
        new NextRequest('http://localhost:3000/api/admin/live-check', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(liveRes.status, 200)
      const liveData = await liveRes.json()
      assert(
        (liveData.recentQualifiedLeads || []).some((ql: any) => ql.entityId === leadId),
        'Admin live-check should surface qualified lead alert'
      )

      const fu = await db.leadFollowUp.create({
        data: {
          leadId,
          assignedAgentId: agentId,
          title: 'Discovery Call',
          channel: 'CALL',
          dueAt: new Date(),
          status: 'PENDING',
        },
      })
      const compRes = await patchAgentFollowUp(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/follow-ups`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({
            followUpId: fu.id,
            status: 'COMPLETED',
            outcome: 'Client confirmed budget and wants viewing next week.',
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(compRes.status, 200)
      const commRow = await db.leadCommunication.findFirst({
        where: { leadId, outcome: 'Client confirmed budget and wants viewing next week.' },
      })
      assert(commRow, 'Completed follow-up outcome should sync to LeadCommunication')
    })

    await reporter.runTest('6. Stale NEW unassigned lead (>24h) auto-transitions to UNASSIGNED & Live FX + Messages Date Sort', async () => {
      const staleRef = `LEAD-STALE-${runTag.toString().slice(-5)}`
      const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000)
      await db.lead.create({
        data: {
          leadRef: staleRef,
          name: 'Stale Unassigned Lead',
          source: 'MANUAL',
          status: 'NEW',
          assignedAgentId: null,
          createdAt: twoDaysAgo,
        },
      })

      try {
        const leadsRes = await getAdminLeads(
          new NextRequest(`http://localhost:3000/api/admin/leads?search=${staleRef}`, {
            headers: { cookie: adminSession.cookieHeader },
          })
        )
        assert.strictEqual(leadsRes.status, 200)
        const leadsData = await leadsRes.json()
        const staleRow = (leadsData.leads || []).find((l: any) => l.leadRef === staleRef)
        assert(staleRow, 'Stale lead should be returned')
        assert.strictEqual(staleRow.status, 'UNASSIGNED', 'Stale NEW unassigned lead (>24h) should become UNASSIGNED')
      } finally {
        await db.lead.deleteMany({ where: { leadRef: staleRef } })
      }

      const msgRes = await getAdminMessages(
        new NextRequest('http://localhost:3000/api/admin/leads/messages?dateRange=ALL&sort=desc', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(msgRes.status, 200)
      const msgData = await msgRes.json()
      const msgs = msgData.messages || []
      if (msgs.length >= 2) {
        assert(
          new Date(msgs[0].submittedAt).getTime() >= new Date(msgs[1].submittedAt).getTime(),
          'Messages should be sorted newest first regardless of unread status'
        )
      }

      const fxRes = await getLiveCurrency()
      assert.strictEqual(fxRes.status, 200)
      const fxData = await fxRes.json()
      assert(fxData.usdPerUnit?.USD === 1 && fxData.usdPerUnit?.AED > 0, 'Live FX endpoint should return rates')

      // Test switching property interest to EXPLICIT_INTEREST / NOT_INTERESTED
      const pi = await db.leadPropertyInterest.create({
        data: {
          leadId,
          propertyId: matchPropId,
          recommendedByAgentId: agentId,
          source: 'AGENT_RECOMMENDED',
        },
      })
      const switchRes = await patchRecommendProperty(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/recommend-property`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ interestId: pi.id, interestState: 'EXPLICIT_INTEREST' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(switchRes.status, 200)
      const switchData = await switchRes.json()
      assert.strictEqual(switchData.interest.source, 'EXPLICIT_INTEREST')
    })

    await reporter.runTest('7. Admin Login-as-Agent Impersonation & Edit Agent Profile/Password', async () => {
      // Unauthenticated request rejected with 401
      const unauthRes = await impersonateAgent(
        new NextRequest(`http://localhost:3000/api/admin/agents/${agentId}/impersonate`, {
          method: 'POST',
        }),
        { params: Promise.resolve({ id: agentId }) }
      )
      assert.strictEqual(unauthRes.status, 401)

      // Admin impersonation succeeds and sets apex_agent_session cookie
      const impRes = await impersonateAgent(
        new NextRequest(`http://localhost:3000/api/admin/agents/${agentId}/impersonate`, {
          method: 'POST',
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: agentId }) }
      )
      assert.strictEqual(impRes.status, 200)
      const impData = await impRes.json()
      assert.strictEqual(impData.redirectUrl, '/agent/dashboard')
      const setCookie = impRes.headers.get('set-cookie') || ''
      assert(setCookie.includes(AGENT_SESSION_COOKIE_NAME), 'Should set apex_agent_session cookie')

      // Admin edits agent name, phone, and resets password
      const newPw = 'NewAgentPass#2026'
      const editRes = await patchAdminAgent(
        new NextRequest(`http://localhost:3000/api/admin/agents/${agentId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: adminSession.cookieHeader },
          body: JSON.stringify({
            name: 'Updated Agent Name',
            phone: '+971500001111',
            newPassword: newPw,
          }),
        }),
        { params: Promise.resolve({ id: agentId }) }
      )
      assert.strictEqual(editRes.status, 200)
      const updatedAgent = await db.agent.findUniqueOrThrow({ where: { id: agentId } })
      assert.strictEqual(updatedAgent.name, 'Updated Agent Name')
      assert.strictEqual(updatedAgent.phone, '+971500001111')
      const pwMatches = await bcrypt.compare(newPw, updatedAgent.passwordHash)
      assert(pwMatches, 'Updated passwordHash should match newPassword')
    })

    await reporter.runTest('8. Per-Sqft Commission Assignment (500 sqft * ₹10 = ₹5,000) & Property Switch Rate Review', async () => {
      const assignRes = await patchAdminLead(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: adminSession.cookieHeader },
          body: JSON.stringify({
            assignedAgentId: agentId,
            assignedSqft: 500,
            commissionRatePerSqft: 10,
            commissionCurrency: 'INR',
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(assignRes.status, 200)
      const assignData = await assignRes.json()
      assert.strictEqual(Number(assignData.lead.estimatedCommission), 5000)
      assert.strictEqual(assignData.lead.commissionStatus, 'CONFIRMED')

      const pi = await db.leadPropertyInterest.findFirstOrThrow({
        where: { leadId, propertyId: matchPropId },
      })
      await patchRecommendProperty(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/recommend-property`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ interestId: pi.id, interestState: 'EXPLICIT_INTEREST' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )

      const switchedLead = await db.lead.findUniqueOrThrow({ where: { id: leadId } })
      assert.strictEqual(switchedLead.commissionStatus, 'PENDING_RATE_REVIEW')

      const liveRes = await getAdminLiveCheck(
        new NextRequest('http://localhost:3000/api/admin/live-check', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      const liveData = await liveRes.json()
      assert(
        (liveData.recentPropertySwitches || []).some((ps: any) => ps.entityId === leadId),
        'Admin live-check should surface property switch rate review alert'
      )
    })

    await reporter.runTest('9. Lead Soft-Delete, Deleted Leads Revoke, Agent Removed Banner/Block & Re-enquiry Restore', async () => {
      // 1) Soft-delete the lead
      const delRes = await deleteAdminLead(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'DELETE',
          headers: { 'content-type': 'application/json', cookie: adminSession.cookieHeader },
          body: JSON.stringify({ reason: 'Duplicate enquiry test' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(delRes.status, 200)

      // Should not appear in All Leads, should appear in Deleted Leads (?deleted=true)
      const allRes = await getAdminLeads(
        new NextRequest(`http://localhost:3000/api/admin/leads?search=${encodeURIComponent(LEAD_REF)}`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      const allData = await allRes.json()
      assert(!(allData.leads || []).some((l: any) => l.id === leadId), 'Soft-deleted lead must be excluded from All Leads')

      const delListRes = await getAdminLeads(
        new NextRequest(`http://localhost:3000/api/admin/leads?deleted=true&search=${encodeURIComponent(LEAD_REF)}`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      const delListData = await delListRes.json()
      assert((delListData.leads || []).some((l: any) => l.id === leadId), 'Soft-deleted lead must appear in Deleted Leads')

      // Agent should have LEAD_REMOVED notification and PATCH should be blocked with 403
      const removedNotif = await db.agentNotification.findFirst({
        where: { agentId, type: 'LEAD_REMOVED' },
      })
      assert(removedNotif, 'Soft-deleting an assigned lead should create LEAD_REMOVED notification for agent')

      const agentEditRes = await patchAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ status: 'IN_PROGRESS' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(agentEditRes.status, 403, 'Agent must be blocked (403) from editing a removed lead')

      // 2) Revoke lead back to All Leads
      const revokeRes = await patchAdminLead(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: adminSession.cookieHeader },
          body: JSON.stringify({ revoke: true }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(revokeRes.status, 200)
      const revoked = await db.lead.findUniqueOrThrow({ where: { id: leadId } })
      assert.strictEqual(revoked.isDeleted, false)

      // 3) Soft-delete again, then trigger client-facing re-enquiry via upsertLeadFromEnquiry
      await deleteAdminLead(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'DELETE',
          headers: { 'content-type': 'application/json', cookie: adminSession.cookieHeader },
          body: JSON.stringify({ reason: 'Cold lead' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )

      const overProp = await db.property.findUniqueOrThrow({ where: { slug: PROP_OVER_SLUG } })
      const overPropId = overProp.id

      const restored = await db.$transaction((tx) =>
        upsertLeadFromEnquiry(tx, {
          name: 'KDS Updated Name',
          email: `buyer.enh.${runTag}@apexpacific.test`,
          phone: '+971500001122',
          propertyId: overPropId,
          source: 'PROPERTY_INTEREST',
        })
      )
      assert.strictEqual(restored.lead.id, leadId, 'Re-enquiry should match existing soft-deleted lead')
      const afterReEnquiry = await db.lead.findUniqueOrThrow({ where: { id: leadId } })
      assert.strictEqual(afterReEnquiry.isDeleted, false, 'Re-enquiry must restore lead out of Deleted Leads')
      assert.strictEqual(afterReEnquiry.wasPreviouslyDeleted, true, 'Re-enquiry must set wasPreviouslyDeleted flag')
      assert.strictEqual(afterReEnquiry.name, 'KDS Updated Name', 'Re-enquiry must update lead name to newly submitted name')
      assert.strictEqual(afterReEnquiry.assignedAgentId, null, 'Re-enquiry must clear stale agent assignment')
      assert.strictEqual(afterReEnquiry.assignedSqft, null, 'Re-enquiry must clear stale assignedSqft')
      assert(afterReEnquiry.reEnquiredAfterDeleteAt !== null, 'Re-enquiry must timestamp reEnquiredAfterDeleteAt')

      const afterListRes = await getAdminLeads(
        new NextRequest(`http://localhost:3000/api/admin/leads?search=${encodeURIComponent(LEAD_REF)}`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      const afterListData = await afterListRes.json()
      const listedLead = (afterListData.leads || []).find((l: any) => l.id === leadId)
      assert(listedLead, 'Restored lead must appear in All Leads')
      assert.strictEqual(
        listedLead.propertyInterests[0]?.property?.id,
        overPropId,
        'Newest re-enquired property must appear first in propertyInterests'
      )
    })

    await reporter.runTest('10. Per-Property Pipeline Status (multi-property independent tracking by single agent & admin)', async () => {
      // Re-assign lead to agent after Test 9's re-enquiry cleared stale assignment
      await db.lead.update({ where: { id: leadId }, data: { assignedAgentId: agentId } })

      const interests = await db.leadPropertyInterest.findMany({
        where: { leadId },
        orderBy: { createdAt: 'desc' },
      })
      assert(interests.length >= 2, 'Lead should have at least 2 interested properties')
      const [firstPi, secondPi] = interests

      // Agent sets first property to QUALIFIED and second property to IN_PROGRESS
      const r1 = await patchRecommendProperty(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/recommend-property`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ interestId: firstPi.id, pipelineStatus: 'QUALIFIED' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(r1.status, 200)

      const r2 = await patchRecommendProperty(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/recommend-property`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ interestId: secondPi.id, pipelineStatus: 'IN_PROGRESS' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(r2.status, 200)

      // Agent cannot set CONVERTED on a property interest directly (403)
      const rForbidden = await patchRecommendProperty(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/recommend-property`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentCookie },
          body: JSON.stringify({ interestId: firstPi.id, pipelineStatus: 'CONVERTED' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(rForbidden.status, 403)

      // Admin can also update a specific property's pipelineStatus independently
      const rAdmin = await patchAdminLead(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: adminSession.cookieHeader },
          body: JSON.stringify({ interestId: secondPi.id, interestStatus: 'NEGOTIATION' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(rAdmin.status, 200)

      const refreshed1 = await db.leadPropertyInterest.findUniqueOrThrow({ where: { id: firstPi.id } })
      const refreshed2 = await db.leadPropertyInterest.findUniqueOrThrow({ where: { id: secondPi.id } })
      assert.strictEqual(refreshed1.pipelineStatus, 'QUALIFIED')
      assert.strictEqual(refreshed2.pipelineStatus, 'NEGOTIATION')
    })
  } finally {
    await cleanup()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentCrmEnhancementsTests().then((ok) => process.exit(ok ? 0 : 1))
}

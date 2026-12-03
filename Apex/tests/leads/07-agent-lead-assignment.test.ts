import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { ensureDefaultRolesAndPermissions } from '../../src/lib/rbac'
import { signAgentToken, AGENT_SESSION_COOKIE_NAME } from '../../src/lib/agent/agentAuth'
import { PATCH as patchLead } from '../../src/app/api/admin/leads/[id]/route'
import { GET as getAgentLeads } from '../../src/app/api/agent/leads/route'

export async function runLeadsAgentAssignmentTests(): Promise<boolean> {
  await enforceTestSafety('Leads Agent Assignment Test Suite')
  const reporter = new SuiteReporter('LEADS CRM: ADMIN-TO-AGENT ASSIGNMENT & AGENT ISOLATION')

  const runTag = Date.now()
  const AGENT_A_CODE = `APX-LA-${runTag.toString().slice(-4)}A`
  const AGENT_B_CODE = `APX-LA-${runTag.toString().slice(-4)}B`
  const AGENT_A_EMAIL = `agent.a.lead.${runTag}@apexpacific.test`
  const AGENT_B_EMAIL = `agent.b.lead.${runTag}@apexpacific.test`
  const LEAD_EMAIL = `assigned.buyer.${runTag}@apexpacific.test`

  async function cleanup() {
    await db.lead.deleteMany({ where: { email: LEAD_EMAIL } })
    await db.agentNotification.deleteMany({
      where: { agent: { email: { in: [AGENT_A_EMAIL, AGENT_B_EMAIL] } } },
    })
    await db.agent.deleteMany({
      where: { email: { in: [AGENT_A_EMAIL, AGENT_B_EMAIL] } },
    })
  }

  await cleanup()
  await ensureDefaultRolesAndPermissions(db)
  const adminSession = await getTestAdminSession()

  let agentAId = ''
  let agentBId = ''
  let agentACookie = ''
  let agentBCookie = ''
  let leadId = ''

  try {
    await reporter.runTest('Setup: Create two verified Agents and one buyer Lead', async () => {
      const a = await db.agent.create({
        data: {
          agentCode: AGENT_A_CODE,
          name: 'Agent Alpha',
          email: AGENT_A_EMAIL,
          phone: '+971501001001',
          passwordHash: 'dummyhash',
          verificationStatus: 'VERIFIED',
        },
      })
      const b = await db.agent.create({
        data: {
          agentCode: AGENT_B_CODE,
          name: 'Agent Beta',
          email: AGENT_B_EMAIL,
          phone: '+971502002002',
          passwordHash: 'dummyhash',
          verificationStatus: 'VERIFIED',
        },
      })
      agentAId = a.id
      agentBId = b.id

      const tokA = await signAgentToken({
        id: a.id,
        agentCode: a.agentCode,
        email: a.email,
        name: a.name,
        verificationStatus: a.verificationStatus,
      })
      const tokB = await signAgentToken({
        id: b.id,
        agentCode: b.agentCode,
        email: b.email,
        name: b.name,
        verificationStatus: b.verificationStatus,
      })
      agentACookie = `${AGENT_SESSION_COOKIE_NAME}=${tokA}`
      agentBCookie = `${AGENT_SESSION_COOKIE_NAME}=${tokB}`

      const lead = await db.lead.create({
        data: {
          leadRef: `LEAD-LA-${runTag.toString().slice(-6)}`,
          name: 'Assigned Buyer Test',
          email: LEAD_EMAIL,
          phone: '+971503003003',
          country: 'UAE',
          status: 'QUALIFIED',
          source: 'PROPERTY_INTEREST',
        },
      })
      leadId = lead.id
    })

    await reporter.runTest('Admin assigns Lead to Agent Alpha -> creates AgentNotification (LEAD_ASSIGNED)', async () => {
      const res = await patchLead(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            cookie: adminSession.cookieHeader,
          },
          body: JSON.stringify({ assignedAgentId: agentAId }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      assert.strictEqual(data.lead.assignedAgentId, agentAId)
      assert.strictEqual(data.lead.assignedAgent.agentCode, AGENT_A_CODE)

      const notif = await db.agentNotification.findFirst({
        where: { agentId: agentAId, type: 'LEAD_ASSIGNED' },
        orderBy: { createdAt: 'desc' },
      })
      assert(notif, 'AgentNotification must be created when a lead is assigned')
      assert.strictEqual(notif.linkUrl, '/agent/leads')
      assert(notif.message.includes('Assigned Buyer Test'))
    })

    await reporter.runTest('Agent Assigned Leads isolation: Agent Alpha sees Lead, Agent Beta sees 0, unauth gets 401', async () => {
      const unauthRes = await getAgentLeads(new NextRequest('http://localhost:3000/api/agent/leads'))
      assert.strictEqual(unauthRes.status, 401)

      const resA = await getAgentLeads(
        new NextRequest('http://localhost:3000/api/agent/leads', {
          headers: { cookie: agentACookie },
        })
      )
      assert.strictEqual(resA.status, 200)
      const dataA = await resA.json()
      assert.strictEqual(dataA.leads.length, 1)
      assert.strictEqual(dataA.leads[0].id, leadId)

      const resB = await getAgentLeads(
        new NextRequest('http://localhost:3000/api/agent/leads', {
          headers: { cookie: agentBCookie },
        })
      )
      assert.strictEqual(resB.status, 200)
      const dataB = await resB.json()
      assert.strictEqual(dataB.leads.length, 0, 'Agent Beta must NOT see leads assigned to Agent Alpha')
    })

    await reporter.runTest('Admin unassigns Lead -> removed from Agent Alpha Assigned Leads', async () => {
      const res = await patchLead(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            cookie: adminSession.cookieHeader,
          },
          body: JSON.stringify({ assignedAgentId: null }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(res.status, 200)

      const resA = await getAgentLeads(
        new NextRequest('http://localhost:3000/api/agent/leads', {
          headers: { cookie: agentACookie },
        })
      )
      assert.strictEqual(resA.status, 200)
      const dataA = await resA.json()
      assert.strictEqual(dataA.leads.length, 0)
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runLeadsAgentAssignmentTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

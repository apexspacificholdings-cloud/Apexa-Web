import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { signAgentToken, AGENT_SESSION_COOKIE_NAME } from '../../src/lib/agent/agentAuth'
import { GET as listAgentLeads } from '../../src/app/api/agent/leads/route'
import { GET as getAgentLead, PATCH as patchAgentLead } from '../../src/app/api/agent/leads/[id]/route'
import { POST as postCommunication } from '../../src/app/api/agent/leads/[id]/communications/route'
import {
  GET as listLeadFollowUps,
  POST as createLeadFollowUp,
  PATCH as patchLeadFollowUp,
  DELETE as deleteLeadFollowUp,
} from '../../src/app/api/agent/leads/[id]/follow-ups/route'

export async function runAgentCrmPhase2Tests(): Promise<boolean> {
  await enforceTestSafety('Agent CRM Phase 2 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 2: DETAILS, STATUS, COMMUNICATIONS & FOLLOW-UPS')

  const runTag = Date.now()
  const AGENT_A_EMAIL = `agent.crm.p2a.${runTag}@apexpacific.test`
  const AGENT_B_EMAIL = `agent.crm.p2b.${runTag}@apexpacific.test`
  const AGENT_U_EMAIL = `agent.crm.p2u.${runTag}@apexpacific.test`
  const LEAD_REF = `LEAD-AC2-${runTag.toString().slice(-6)}`

  async function cleanup() {
    await db.leadCommunication.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.leadFollowUp.deleteMany({ where: { lead: { leadRef: LEAD_REF } } })
    await db.lead.deleteMany({ where: { leadRef: LEAD_REF } })
    await db.agent.deleteMany({
      where: { email: { in: [AGENT_A_EMAIL, AGENT_B_EMAIL, AGENT_U_EMAIL] } },
    })
  }

  await cleanup()

  let agentACookie = ''
  let agentBCookie = ''
  let agentUCookie = ''
  let leadId = ''
  let followUpId = ''

  try {
    await reporter.runTest('Setup: Create Verified Agent A, Verified Agent B, Unverified Agent U, and assigned Lead', async () => {
      const a = await db.agent.create({
        data: {
          agentCode: `APX-P2A-${runTag.toString().slice(-4)}`,
          name: 'Agent P2A',
          email: AGENT_A_EMAIL,
          phone: '+971501110001',
          passwordHash: 'hash',
          verificationStatus: 'VERIFIED',
        },
      })
      const b = await db.agent.create({
        data: {
          agentCode: `APX-P2B-${runTag.toString().slice(-4)}`,
          name: 'Agent P2B',
          email: AGENT_B_EMAIL,
          phone: '+971501110002',
          passwordHash: 'hash',
          verificationStatus: 'VERIFIED',
        },
      })
      const u = await db.agent.create({
        data: {
          agentCode: `APX-P2U-${runTag.toString().slice(-4)}`,
          name: 'Agent P2U',
          email: AGENT_U_EMAIL,
          phone: '+971501110003',
          passwordHash: 'hash',
          verificationStatus: 'UNVERIFIED',
        },
      })

      agentACookie = `${AGENT_SESSION_COOKIE_NAME}=${await signAgentToken({
        id: a.id,
        agentCode: a.agentCode,
        email: a.email,
        name: a.name,
        verificationStatus: a.verificationStatus,
      })}`
      agentBCookie = `${AGENT_SESSION_COOKIE_NAME}=${await signAgentToken({
        id: b.id,
        agentCode: b.agentCode,
        email: b.email,
        name: b.name,
        verificationStatus: b.verificationStatus,
      })}`
      agentUCookie = `${AGENT_SESSION_COOKIE_NAME}=${await signAgentToken({
        id: u.id,
        agentCode: u.agentCode,
        email: u.email,
        name: u.name,
        verificationStatus: u.verificationStatus,
      })}`

      const lead = await db.lead.create({
        data: {
          leadRef: LEAD_REF,
          name: 'Phase 2 Buyer',
          email: `buyer.ac2.${runTag}@apexpacific.test`,
          phone: '+971509991111',
          country: 'Thailand',
          status: 'NEW',
          assignedAgentId: a.id,
          assignedAgentAt: new Date(),
        },
      })
      leadId = lead.id
    })

    await reporter.runTest('Security: Unverified agent & cross-agent access blocked (403)', async () => {
      const unverifiedRes = await listAgentLeads(
        new NextRequest('http://localhost:3000/api/agent/leads', {
          headers: { cookie: agentUCookie },
        })
      )
      assert.strictEqual(unverifiedRes.status, 403)

      const crossGet = await getAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          headers: { cookie: agentBCookie },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(crossGet.status, 403)

      const crossPatch = await patchAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentBCookie },
          body: JSON.stringify({ status: 'CONTACTED' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(crossPatch.status, 403)
    })

    await reporter.runTest('Status guards: block CONVERTED (403), block master edits (403), require reason for LOST (400)', async () => {
      const convRes = await patchAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({ status: 'CONVERTED' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(convRes.status, 403)

      const masterRes = await patchAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({ email: 'hacked@example.com' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(masterRes.status, 403)

      const lostNoReason = await patchAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({ status: 'LOST' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(lostNoReason.status, 400)

      const validUpdate = await patchAgentLead(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({
            status: 'QUALIFIED',
            preferredCountry: 'Thailand',
            budgetMax: 500000,
            budgetCurrency: 'THB',
            purchasePurpose: 'Investment',
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(validUpdate.status, 200)
      const updated = await validUpdate.json()
      assert.strictEqual(updated.lead.status, 'QUALIFIED')
      assert.strictEqual(updated.lead.budgetCurrency, 'THB')
    })

    await reporter.runTest('Communications API logs interaction, internal note, and sets firstContactedAt', async () => {
      const noteRes = await postCommunication(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/communications`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({
            channel: 'OTHER',
            summary: 'Private note before calling.',
            isInternalNote: true,
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(noteRes.status, 201)

      let leadAfterNote = await db.lead.findUniqueOrThrow({ where: { id: leadId } })
      assert.strictEqual(leadAfterNote.firstContactedAt, null, 'Internal note must not set firstContactedAt')

      const callRes = await postCommunication(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/communications`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({
            channel: 'CALL',
            direction: 'OUTBOUND',
            summary: 'Discussed Phuket villas and confirmed THB 18M budget.',
            outcome: 'Requested shortlist.',
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(callRes.status, 201)

      const leadAfterCall = await db.lead.findUniqueOrThrow({ where: { id: leadId } })
      assert(leadAfterCall.firstContactedAt, 'Outbound call must set firstContactedAt')
    })

    await reporter.runTest('Follow-ups API lifecycle + enriched GET /api/agent/leads', async () => {
      const tomorrow = new Date(Date.now() + 86400_000).toISOString()
      const createRes = await createLeadFollowUp(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/follow-ups`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({
            title: 'Send Phuket shortlist',
            channel: 'WHATSAPP',
            dueAt: tomorrow,
            reminderEnabled: true,
          }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(createRes.status, 201)
      const created = await createRes.json()
      followUpId = created.followUp.id
      assert.strictEqual(created.followUp.state, 'UPCOMING')

      const enrichedRes = await listAgentLeads(
        new NextRequest('http://localhost:3000/api/agent/leads', {
          headers: { cookie: agentACookie },
        })
      )
      assert.strictEqual(enrichedRes.status, 200)
      const enriched = await enrichedRes.json()
      assert.strictEqual(enriched.leads.length, 1)
      assert(enriched.leads[0].lastCommunication)
      assert(enriched.leads[0].nextFollowUp)
      assert.strictEqual(enriched.counts.qualifiedCount, 1)
      assert.strictEqual(enriched.counts.pendingFollowUpsCount, 1)

      const completeRes = await patchLeadFollowUp(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/follow-ups`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: agentACookie },
          body: JSON.stringify({ followUpId, status: 'COMPLETED', outcome: 'Sent shortlist.' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(completeRes.status, 200)
      assert.strictEqual((await completeRes.json()).followUp.state, 'COMPLETED')

      const listRes = await listLeadFollowUps(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/follow-ups`, {
          headers: { cookie: agentACookie },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(listRes.status, 200)
      assert.strictEqual((await listRes.json()).followUps.length, 1)

      const delRes = await deleteLeadFollowUp(
        new NextRequest(`http://localhost:3000/api/agent/leads/${leadId}/follow-ups?followUpId=${followUpId}`, {
          method: 'DELETE',
          headers: { cookie: agentACookie },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(delRes.status, 200)
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentCrmPhase2Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

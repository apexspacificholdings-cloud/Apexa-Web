import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { ensureDefaultRolesAndPermissions } from '../../src/lib/rbac'
import { GET as listMessages } from '../../src/app/api/admin/leads/messages/route'
import {
  GET as getMessageDetail,
  PATCH as patchMessage,
} from '../../src/app/api/admin/leads/messages/[id]/route'
import { POST as replyMessage } from '../../src/app/api/admin/leads/messages/[id]/reply/route'

export async function runLeadsPhase4Tests(): Promise<boolean> {
  await enforceTestSafety('Leads Phase 4 Test Suite')
  const reporter = new SuiteReporter('LEADS CRM PHASE 4: LEAD MESSAGES INBOX & REPLY WORKFLOW')

  const TEST_PREFIX = 'APX-LP4-'
  const TEST_EMAIL_UNLINKED = 'p4.unlinked@apexpacific.test'
  const TEST_EMAIL_MANDATE = 'p4.mandate@apexpacific.test'
  const TEST_EMAIL_FLOW = 'p4.flow@apexpacific.test'

  async function cleanup() {
    await db.leadFollowUp.deleteMany({
      where: { lead: { email: { in: [TEST_EMAIL_UNLINKED, TEST_EMAIL_FLOW] } } },
    })
    await db.enquiry.deleteMany({
      where: { enquiryRef: { startsWith: TEST_PREFIX } },
    })
    await db.lead.deleteMany({
      where: { email: { in: [TEST_EMAIL_UNLINKED, TEST_EMAIL_FLOW, TEST_EMAIL_MANDATE] } },
    })
  }

  await cleanup()
  await ensureDefaultRolesAndPermissions(db)
  const adminSession = await getTestAdminSession()
  const authHeaders = {
    'content-type': 'application/json',
    cookie: adminSession.cookieHeader,
  }

  let unlinkedMsgId = ''
  let flowMsgId = ''
  let mandateMsgId = ''

  try {
    await reporter.runTest('Setup: Seed buyer messages across workflow states and an agent mandate', async () => {
      const e1 = await db.enquiry.create({
        data: {
          enquiryRef: `${TEST_PREFIX}01`,
          name: 'P4 Unlinked Buyer',
          email: TEST_EMAIL_UNLINKED,
          phone: '+971501010101',
          messageStatus: 'NEW_INTEREST',
          isRead: false,
          source: 'WEBSITE_CONTACT',
          message: 'Looking for waterfront villa.',
        },
      })
      unlinkedMsgId = e1.id

      const e2 = await db.enquiry.create({
        data: {
          enquiryRef: `${TEST_PREFIX}02`,
          name: 'P4 Flow Buyer',
          email: TEST_EMAIL_FLOW,
          phone: '+971502020202',
          messageStatus: 'NEW_INTEREST',
          isRead: false,
          source: 'PROJECT_SHOWCASE',
          message: 'Requesting floor plan.',
        },
      })
      flowMsgId = e2.id

      const e3 = await db.enquiry.create({
        data: {
          enquiryRef: `${TEST_PREFIX}03`,
          name: 'P4 Agent Mandate',
          email: TEST_EMAIL_MANDATE,
          phone: '+971503030303',
          subject: 'Private Mandate: List Property with Apex Pacific Holdings',
          message: 'Private Property Listing Mandate inquiry.',
          source: 'WEBSITE_PRIVATE_MANDATE',
          isRead: false,
        },
      })
      mandateMsgId = e3.id
    })

    await reporter.runTest('Inbox excludes agent listing mandates and tracks unread count', async () => {
      const res = await listMessages(
        new NextRequest('http://localhost:3000/api/admin/leads/messages?search=P4', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      const ids = data.messages.map((m: any) => m.id)
      assert(ids.includes(unlinkedMsgId))
      assert(ids.includes(flowMsgId))
      assert(!ids.includes(mandateMsgId), 'Agent listing mandate must not appear in Lead Messages')
      assert(data.counts.unread >= 2)
    })

    await reporter.runTest('1-click Create Lead from Message creates Lead once without duplicating on repeat', async () => {
      const r1 = await patchMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${unlinkedMsgId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ createLead: true, openConversation: true }),
        }),
        { params: Promise.resolve({ id: unlinkedMsgId }) }
      )
      assert.strictEqual(r1.status, 200)
      const d1 = await r1.json()
      assert.strictEqual(d1.leadCreated, true)
      assert(d1.message.lead?.id)
      assert.strictEqual(d1.message.isRead, true)
      assert.strictEqual(d1.message.messageStatus, 'NEW_INTEREST')

      // Repeat call must link to the same Lead and report leadCreated = false
      const r2 = await patchMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${unlinkedMsgId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ createLead: true }),
        }),
        { params: Promise.resolve({ id: unlinkedMsgId }) }
      )
      assert.strictEqual(r2.status, 200)
      const d2 = await r2.json()
      assert.strictEqual(d2.leadCreated, false)
      assert.strictEqual(d2.message.lead.id, d1.message.lead.id)
    })

    await reporter.runTest('Reply workflow: LOG_COMMUNICATION -> ALREADY_CONTACTED, EMAIL -> AWAITING_RESPONSE, INTERNAL_NOTE, and Follow-up', async () => {
      // Link lead first
      await patchMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${flowMsgId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({
            createLead: true,
            scheduleFollowUp: {
              title: 'Send brochure PDF',
              dueAt: new Date(Date.now() + 86400_000).toISOString(),
              channel: 'EMAIL',
            },
          }),
        }),
        { params: Promise.resolve({ id: flowMsgId }) }
      )

      // Log outbound call -> ALREADY_CONTACTED + advances Lead from NEW to IN_PROGRESS
      const logRes = await replyMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${flowMsgId}/reply`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            mode: 'LOG_COMMUNICATION',
            channel: 'CALL',
            message: 'Spoke with buyer regarding budget and timeline.',
          }),
        }),
        { params: Promise.resolve({ id: flowMsgId }) }
      )
      assert.strictEqual(logRes.status, 201)
      const logData = await logRes.json()
      assert.strictEqual(logData.message.messageStatus, 'ALREADY_CONTACTED')

      // Email reply (gracefully handles SMTP if unconfigured, still records reply & updates status)
      const emailRes = await replyMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${flowMsgId}/reply`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            mode: 'EMAIL',
            message: 'Thank you for your interest. Please find the dossier attached.',
            idempotencyKey: `idem-p4-${Date.now()}`,
          }),
        }),
        { params: Promise.resolve({ id: flowMsgId }) }
      )
      assert.strictEqual(emailRes.status, 201)
      const emailData = await emailRes.json()
      assert.strictEqual(emailData.message.messageStatus, 'AWAITING_RESPONSE')

      // Internal note
      const noteRes = await replyMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${flowMsgId}/reply`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            mode: 'INTERNAL_NOTE',
            message: 'Prefers sea-facing penthouse.',
          }),
        }),
        { params: Promise.resolve({ id: flowMsgId }) }
      )
      assert.strictEqual(noteRes.status, 201)

      // Verify full thread on GET detail
      const detailRes = await getMessageDetail(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${flowMsgId}`, {
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: flowMsgId }) }
      )
      assert.strictEqual(detailRes.status, 200)
      const detail = await detailRes.json()
      assert.strictEqual(detail.message.replies.length, 2)
      assert.strictEqual(detail.message.notes.length, 1)
      assert.strictEqual(detail.message.followUps.length, 1)
      assert.strictEqual(detail.message.lead.status, 'IN_PROGRESS')
    })

    await reporter.runTest('Filter tabs return matching messages across all 6 filter states', async () => {
      // Explicitly move unlinkedMsg to IN_PROGRESS for filter tab coverage
      await patchMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${unlinkedMsgId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ messageStatus: 'IN_PROGRESS' }),
        }),
        { params: Promise.resolve({ id: unlinkedMsgId }) }
      )

      // Transition flowMsg to RESOLVED
      await patchMessage(
        new NextRequest(`http://localhost:3000/api/admin/leads/messages/${flowMsgId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ messageStatus: 'RESOLVED' }),
        }),
        { params: Promise.resolve({ id: flowMsgId }) }
      )

      for (const filter of [
        'ALL',
        'NEW_INTEREST',
        'IN_PROGRESS',
        'ALREADY_CONTACTED',
        'AWAITING_RESPONSE',
        'RESOLVED',
      ]) {
        const res = await listMessages(
          new NextRequest(`http://localhost:3000/api/admin/leads/messages?filter=${filter}`, {
            headers: { cookie: adminSession.cookieHeader },
          })
        )
        assert.strictEqual(res.status, 200, `Filter ${filter} must succeed`)
        const data = await res.json()
        if (filter === 'RESOLVED') {
          assert(data.messages.some((m: any) => m.id === flowMsgId))
        }
        if (filter === 'IN_PROGRESS') {
          assert(data.messages.some((m: any) => m.id === unlinkedMsgId))
        }
      }
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runLeadsPhase4Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

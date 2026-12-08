import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { ensureDefaultRolesAndPermissions } from '../../src/lib/rbac'
import { GET as getOverview } from '../../src/app/api/admin/leads/overview/route'
import { GET as listLeads, POST as createLead } from '../../src/app/api/admin/leads/route'
import {
  GET as getLeadById,
  PATCH as patchLeadById,
  DELETE as deleteLeadById,
} from '../../src/app/api/admin/leads/[id]/route'
import {
  GET as listFollowUps,
  POST as createFollowUp,
  PATCH as patchFollowUp,
  DELETE as deleteFollowUp,
} from '../../src/app/api/admin/leads/follow-ups/route'

export async function runLeadsPhase3Tests(): Promise<boolean> {
  await enforceTestSafety('Leads Phase 3 Test Suite')
  const reporter = new SuiteReporter('LEADS CRM PHASE 3: OVERVIEW, LEADS CRUD & FOLLOW-UPS APIs')

  const TEST_EMAIL = 'phase3.buyer@apexpacific.test'
  const TEST_PHONE = '+971508887766'
  const TEST_PROP_SLUG = 'test-leads-p3-property'

  async function cleanup() {
    await db.leadFollowUp.deleteMany({
      where: { lead: { email: TEST_EMAIL } },
    })
    await db.lead.deleteMany({
      where: { OR: [{ email: TEST_EMAIL }, { phone: TEST_PHONE }] },
    })
    await db.property.deleteMany({ where: { slug: TEST_PROP_SLUG } })
  }

  await cleanup()
  await ensureDefaultRolesAndPermissions(db)
  const adminSession = await getTestAdminSession()
  const authHeaders = {
    'content-type': 'application/json',
    cookie: adminSession.cookieHeader,
  }

  let leadId = ''
  let propertyId = ''
  let overdueFollowUpId = ''
  let upcomingFollowUpId = ''

  try {
    await reporter.runTest('Auth & RBAC: Reject unauthenticated requests with 401', async () => {
      const r1 = await getOverview(new NextRequest('http://localhost:3000/api/admin/leads/overview'))
      const r2 = await listLeads(new NextRequest('http://localhost:3000/api/admin/leads'))
      const r3 = await listFollowUps(new NextRequest('http://localhost:3000/api/admin/leads/follow-ups'))
      assert.strictEqual(r1.status, 401)
      assert.strictEqual(r2.status, 401)
      assert.strictEqual(r3.status, 401)
    })

    await reporter.runTest('POST /api/admin/leads creates manual Lead and rejects duplicate (409)', async () => {
      const prop = await db.property.create({
        data: { slug: TEST_PROP_SLUG, name: 'Phase 3 Penthouse', cityName: 'Dubai', isPublished: true, isDraft: false },
      })
      propertyId = prop.id

      const req = new NextRequest('http://localhost:3000/api/admin/leads', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          name: 'Phase 3 Investor',
          email: TEST_EMAIL,
          phone: '+971 50-888 7766',
          country: 'UAE',
          source: 'MANUAL',
          notes: 'High-net-worth buyer looking in Dubai.',
          propertyIds: [propertyId],
        }),
      })
      const res = await createLead(req)
      assert.strictEqual(res.status, 201)
      const data = await res.json()
      assert(data.lead?.id)
      leadId = data.lead.id
      assert.strictEqual(data.lead.status, 'NEW')
      assert.strictEqual(data.lead.propertyInterests.length, 1)

      // Duplicate email must return 409
      const dupReq = new NextRequest('http://localhost:3000/api/admin/leads', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          name: 'Duplicate Investor',
          email: TEST_EMAIL,
        }),
      })
      const dupRes = await createLead(dupReq)
      assert.strictEqual(dupRes.status, 409)
    })

    await reporter.runTest('GET /api/admin/leads filters by search, status, and source', async () => {
      const req = new NextRequest(
        `http://localhost:3000/api/admin/leads?search=${encodeURIComponent(TEST_EMAIL)}&status=NEW&source=MANUAL`,
        { headers: { cookie: adminSession.cookieHeader } }
      )
      const res = await listLeads(req)
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      assert.strictEqual(data.leads.length, 1)
      assert.strictEqual(data.leads[0].id, leadId)
      assert.strictEqual(data.pagination.total, 1)
    })

    await reporter.runTest('GET & PATCH /api/admin/leads/[id] updates status and sets convertedAt', async () => {
      const getRes = await getLeadById(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(getRes.status, 200)
      const profile = await getRes.json()
      assert.strictEqual(profile.lead.propertyInterests.length, 1)

      const patchRes = await patchLeadById(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ status: 'CONVERTED', notes: 'Signed SPA.' }),
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(patchRes.status, 200)
      const updated = await patchRes.json()
      assert.strictEqual(updated.lead.status, 'CONVERTED')
      assert(updated.lead.convertedAt, 'convertedAt must be set when status becomes CONVERTED')
    })

    await reporter.runTest('Follow-ups API: schedule, overdue detection, complete, and delete', async () => {
      const yesterday = new Date(Date.now() - 48 * 3600_000).toISOString()
      const nextWeek = new Date(Date.now() + 7 * 24 * 3600_000).toISOString()

      const rOverdue = await createFollowUp(
        new NextRequest('http://localhost:3000/api/admin/leads/follow-ups', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            leadId,
            propertyId,
            channel: 'CALL',
            title: 'Overdue follow-up call',
            dueAt: yesterday,
          }),
        })
      )
      assert.strictEqual(rOverdue.status, 201)
      overdueFollowUpId = (await rOverdue.json()).followUp.id

      const rUpcoming = await createFollowUp(
        new NextRequest('http://localhost:3000/api/admin/leads/follow-ups', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            leadId,
            channel: 'SITE_VISIT',
            title: 'Upcoming site visit',
            dueAt: nextWeek,
          }),
        })
      )
      assert.strictEqual(rUpcoming.status, 201)
      upcomingFollowUpId = (await rUpcoming.json()).followUp.id

      // Filter overdue bucket
      const listOverdueRes = await listFollowUps(
        new NextRequest(`http://localhost:3000/api/admin/leads/follow-ups?bucket=overdue&leadId=${leadId}`, {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(listOverdueRes.status, 200)
      const overdueData = await listOverdueRes.json()
      assert.strictEqual(overdueData.followUps.length, 1)
      assert.strictEqual(overdueData.followUps[0].isOverdue, true)
      assert.strictEqual(overdueData.counts.overdue, 1)
      assert.strictEqual(overdueData.counts.upcoming, 1)

      // Mark overdue follow-up COMPLETED
      const completeRes = await patchFollowUp(
        new NextRequest('http://localhost:3000/api/admin/leads/follow-ups', {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({
            id: overdueFollowUpId,
            status: 'COMPLETED',
            outcome: 'Client confirmed viewing.',
          }),
        })
      )
      assert.strictEqual(completeRes.status, 200)
      const completedData = await completeRes.json()
      assert.strictEqual(completedData.followUp.status, 'COMPLETED')
      assert(completedData.followUp.completedAt, 'completedAt must be set')

      // Delete upcoming follow-up
      const delRes = await deleteFollowUp(
        new NextRequest(`http://localhost:3000/api/admin/leads/follow-ups?id=${upcomingFollowUpId}`, {
          method: 'DELETE',
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(delRes.status, 200)
    })

    await reporter.runTest('GET /api/admin/leads/overview returns real-time KPI aggregates', async () => {
      const res = await getOverview(
        new NextRequest('http://localhost:3000/api/admin/leads/overview', {
          headers: { cookie: adminSession.cookieHeader },
        })
      )
      assert.strictEqual(res.status, 200)
      const data = await res.json()
      assert(data.pipeline.totalLeads >= 1)
      assert(data.pipeline.CONVERTED >= 1)
      assert(typeof data.pipeline.conversionRate === 'number')
      assert(data.enquiries !== undefined)
      assert(data.followUps !== undefined)
      assert(data.revenue !== undefined)
    })

    await reporter.runTest('DELETE /api/admin/leads/[id] soft-deletes Lead and ?permanent=true returns 404 on subsequent GET', async () => {
      const delRes = await deleteLeadById(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          method: 'DELETE',
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(delRes.status, 200)

      const softRes = await getLeadById(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(softRes.status, 200)
      const softData = await softRes.json()
      assert.strictEqual(softData.lead.isDeleted, true)

      const permRes = await deleteLeadById(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}?permanent=true`, {
          method: 'DELETE',
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(permRes.status, 200)

      const afterRes = await getLeadById(
        new NextRequest(`http://localhost:3000/api/admin/leads/${leadId}`, {
          headers: { cookie: adminSession.cookieHeader },
        }),
        { params: Promise.resolve({ id: leadId }) }
      )
      assert.strictEqual(afterRes.status, 404)
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runLeadsPhase3Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

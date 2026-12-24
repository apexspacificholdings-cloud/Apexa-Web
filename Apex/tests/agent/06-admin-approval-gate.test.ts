import { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'
import assert from 'assert'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { signAgentToken, AGENT_SESSION_COOKIE_NAME } from '../../src/lib/agent/agentAuth'
import { GET as getSubmissions } from '../../src/app/api/admin/submissions/route'
import { POST as reviewSubmission } from '../../src/app/api/admin/submissions/[id]/review/route'
import { GET as getPublicProperties } from '../../src/app/api/public/properties/route'
import { GET as getAgentProperties } from '../../src/app/api/agent/properties/route'

export async function runAdminApprovalGateTests(): Promise<boolean> {
  await enforceTestSafety('Agent Phase 6 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 6: ADMIN REVIEW GATE & DUE DILIGENCE AUDIT')

  const adminSession = await getTestAdminSession()
  const TEST_AGENT_CODE = 'APX-AGT-881'
  const TEST_AGENT_EMAIL = 'reviewer.agent@approvalgate.test'

  let agentId: string | null = null
  let agentCookieHeader: string | null = null

  let submissionToApproveId: string | null = null
  let submissionToReviseId: string | null = null
  let submissionToRejectId: string | null = null

  const createdPropertyIds: string[] = []

  // Pre-test cleanup
  await db.propertyImage.deleteMany({
    where: { property: { name: { contains: 'Approval Test Property' } } },
  })
  await db.property.deleteMany({
    where: { name: { contains: 'Approval Test Property' } },
  })
  await db.agent.deleteMany({
    where: {
      OR: [{ agentCode: TEST_AGENT_CODE }, { email: TEST_AGENT_EMAIL }],
    },
  })

  // 1. Setup Test Agent
  const dummyHash = await bcrypt.hash('SecureAgentPass123!', 10)
  const agent = await db.agent.create({
    data: {
      agentCode: TEST_AGENT_CODE,
      name: 'Natalia Vodianova',
      email: TEST_AGENT_EMAIL,
      phone: '+971508889999',
      passwordHash: dummyHash,
      verificationStatus: 'VERIFIED',
      locationCity: 'Dubai',
      agencyName: 'Vodianova Luxury Real Estate',
      defaultCommissionPct: 2.00,
    },
  })
  agentId = agent.id

  const agentToken = await signAgentToken({
    id: agent.id,
    agentCode: agent.agentCode,
    name: agent.name,
    email: agent.email,
    verificationStatus: agent.verificationStatus,
  })
  agentCookieHeader = `${AGENT_SESSION_COOKIE_NAME}=${agentToken}`

  // 2. Setup Country for Property Relations
  let country = await db.country.findFirst({ where: { slug: 'dubai' } })
  if (!country) {
    country = await db.country.findFirst()
  }

  // 3. Insert 3 agent submitted properties in PENDING_REVIEW status directly in DB
  const prop1 = await db.property.create({
    data: {
      name: 'Approval Test Property - Penthouse One',
      slug: `approval-test-property-penthouse-one-${Date.now()}`,
      cardLabel: 'Exclusive Penthouse',
      description: 'Ultra-prime penthouse on Palm Jumeirah.',
      type: 'residential',
      submissionStatus: 'PENDING_REVIEW',
      mandateType: 'EXCLUSIVE',
      ownerExpectedPrice: 20000000,
      agentCommissionPct: 2.00,
      apexCommissionPct: 2.00,
      askingPriceNumeric: 20833333.33,
      askingCurrency: 'AED',
      price: 'AED 20,833,333',
      bedroomsCount: 5,
      bathroomsCount: 6,
      areaNumeric: 8500,
      cityName: 'Dubai',
      locationLine: 'Palm Jumeirah Crescent',
      isPublished: false,
      isPubliclyVisible: true,
      isDraft: false,
      isArchived: false,
      agentId: agent.id,
      countryId: country?.id,
    },
  })
  submissionToApproveId = prop1.id
  createdPropertyIds.push(prop1.id)

  const prop2 = await db.property.create({
    data: {
      name: 'Approval Test Property - Villa Two',
      slug: `approval-test-property-villa-two-${Date.now()}`,
      cardLabel: 'Golf Course Villa',
      description: 'Luxury villa overlooking Emirates Hills.',
      type: 'residential',
      submissionStatus: 'PENDING_REVIEW',
      mandateType: 'OPEN',
      ownerExpectedPrice: 15000000,
      agentCommissionPct: 2.50,
      apexCommissionPct: 2.00,
      askingPriceNumeric: 15706806.28,
      askingCurrency: 'AED',
      price: 'AED 15,706,806',
      bedroomsCount: 6,
      bathroomsCount: 7,
      areaNumeric: 11000,
      cityName: 'Dubai',
      locationLine: 'Emirates Hills Sector E',
      isPublished: false,
      isPubliclyVisible: true,
      isDraft: false,
      isArchived: false,
      agentId: agent.id,
      countryId: country?.id,
    },
  })
  submissionToReviseId = prop2.id
  createdPropertyIds.push(prop2.id)

  const prop3 = await db.property.create({
    data: {
      name: 'Approval Test Property - Mansion Three',
      slug: `approval-test-property-mansion-three-${Date.now()}`,
      cardLabel: 'Private Compound',
      description: 'Private compound in Jumeirah Bay Island.',
      type: 'residential',
      submissionStatus: 'PENDING_REVIEW',
      mandateType: 'OFF_MARKET_PRIVATE',
      ownerExpectedPrice: 50000000,
      agentCommissionPct: 2.00,
      apexCommissionPct: 2.00,
      askingPriceNumeric: 52083333.33,
      askingCurrency: 'AED',
      price: 'AED 52,083,333',
      bedroomsCount: 7,
      bathroomsCount: 9,
      areaNumeric: 18000,
      cityName: 'Dubai',
      locationLine: 'Jumeirah Bay Island',
      isPublished: false,
      isPubliclyVisible: true,
      isDraft: false,
      isArchived: false,
      agentId: agent.id,
      countryId: country?.id,
    },
  })
  submissionToRejectId = prop3.id
  createdPropertyIds.push(prop3.id)

  // TEST 1: Admin Submissions Queue GET Endpoint
  await reporter.runTest('Admin Submissions Queue GET returns pending agent submissions', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/submissions?status=PENDING_REVIEW', {
      headers: { cookie: adminSession.cookieHeader },
    })

    const res = await getSubmissions(req)
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`)

    const data = await res.json()
    assert.strictEqual(data.success, true)
    assert(Array.isArray(data.submissions), 'submissions must be an array')

    const found = data.submissions.find((s: any) => s.id === submissionToApproveId)
    assert(found, 'submissionToApproveId must be present in queue')
    assert.strictEqual(found.agent.agentCode, TEST_AGENT_CODE)
    assert.strictEqual(found.submissionStatus, 'PENDING_REVIEW')
    assert.strictEqual(found.isPublished, false)
  })

  // TEST 2: Admin Reviews & Approves Submission -> Verify Live Publication & Public Visibility
  await reporter.runTest('Admin approves submission -> verify DB isPublished=true and public visibility', async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/admin/submissions/${submissionToApproveId}/review`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: adminSession.cookieHeader,
        },
        body: JSON.stringify({
          action: 'APPROVE',
          notes: 'Full title deed verified and video presentation approved.',
          agentCommissionPct: 2.5,
          apexCommissionPct: 1.5,
        }),
      }
    )

    const res = await reviewSubmission(req, {
      params: Promise.resolve({ id: submissionToApproveId! }),
    })
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`)

    const data = await res.json()
    assert.strictEqual(data.success, true)
    assert.strictEqual(data.submissionStatus, 'APPROVED')
    assert.strictEqual(data.isPublished, true)

    // Verify directly in DB (including Admin-set agent & company commissions and recalculated price)
    const dbProp = await db.property.findUnique({
      where: { id: submissionToApproveId! },
    })
    assert(dbProp, 'Property must exist in DB')
    assert.strictEqual(dbProp.submissionStatus, 'APPROVED')
    assert.strictEqual(dbProp.isPublished, true)
    assert.strictEqual(dbProp.isDraft, false)
    assert.strictEqual(Number(dbProp.agentCommissionPct), 2.5, 'Admin-set agent commission must persist')
    assert.strictEqual(Number(dbProp.apexCommissionPct), 1.5, 'Admin-set company commission must persist')
    // 20,000,000 / (1 - 0.04) = 20,833,333.33
    assert.strictEqual(Number(dbProp.askingPriceNumeric), 20833333.33, 'Public asking price must be recalculated from owner net and both commissions')

    // Verify property appears in public collection endpoint (/api/public/properties)
    const pubRes = await getPublicProperties()
    assert.strictEqual(pubRes.status, 200)
    const pubData = await pubRes.json()
    const pubList = Array.isArray(pubData) ? pubData : pubData.properties || []
    const isPubliclyVisible = pubList.some((p: any) => p.id === submissionToApproveId)
    assert.strictEqual(
      isPubliclyVisible,
      true,
      'Approved property must be visible on public collection endpoint'
    )
  })

  // TEST 3: Admin Requests Changes -> Verify DB Status and Agent Portal Notes Sync
  await reporter.runTest('Admin requests changes -> verify DB CHANGES_REQUESTED and agent sees notes', async () => {
    const feedbackNote =
      'Please attach high-res title deed document and update the master bedroom photos.'

    const req = new NextRequest(
      `http://localhost:3000/api/admin/submissions/${submissionToReviseId}/review`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: adminSession.cookieHeader,
        },
        body: JSON.stringify({
          action: 'REQUEST_CHANGES',
          notes: feedbackNote,
        }),
      }
    )

    const res = await reviewSubmission(req, {
      params: Promise.resolve({ id: submissionToReviseId! }),
    })
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`)

    const data = await res.json()
    assert.strictEqual(data.success, true)
    assert.strictEqual(data.submissionStatus, 'CHANGES_REQUESTED')
    assert.strictEqual(data.isPublished, false)
    assert.strictEqual(data.adminFeedbackNotes, feedbackNote)

    // Verify directly in DB
    const dbProp = await db.property.findUnique({
      where: { id: submissionToReviseId! },
    })
    assert(dbProp, 'Property must exist in DB')
    assert.strictEqual(dbProp.submissionStatus, 'CHANGES_REQUESTED')
    assert.strictEqual(dbProp.isPublished, false)
    assert.strictEqual(dbProp.adminFeedbackNotes, feedbackNote)

    // Verify Agent endpoint /api/agent/properties returns the note to the agent
    const agentReq = new NextRequest('http://localhost:3000/api/agent/properties', {
      headers: { cookie: agentCookieHeader! },
    })
    const agentRes = await getAgentProperties(agentReq)
    assert.strictEqual(agentRes.status, 200)

    const agentData = await agentRes.json()
    const propInAgentPortal = agentData.properties.find(
      (p: any) => p.id === submissionToReviseId
    )
    assert(propInAgentPortal, 'Property must appear in agent portal')
    assert.strictEqual(propInAgentPortal.submissionStatus, 'CHANGES_REQUESTED')
    assert.strictEqual(propInAgentPortal.adminFeedbackNotes, feedbackNote)
  })

  // TEST 4: Admin Rejects Submission -> Verify DB REJECTED and isArchived=true
  await reporter.runTest('Admin rejects submission -> verify DB REJECTED and isArchived=true', async () => {
    const rejectionReason = 'Asset does not meet current architectural and due diligence standards.'

    const req = new NextRequest(
      `http://localhost:3000/api/admin/submissions/${submissionToRejectId}/review`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: adminSession.cookieHeader,
        },
        body: JSON.stringify({
          action: 'REJECT',
          notes: rejectionReason,
        }),
      }
    )

    const res = await reviewSubmission(req, {
      params: Promise.resolve({ id: submissionToRejectId! }),
    })
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`)

    const data = await res.json()
    assert.strictEqual(data.success, true)
    assert.strictEqual(data.submissionStatus, 'REJECTED')
    assert.strictEqual(data.isPublished, false)

    // Verify directly in DB
    const dbProp = await db.property.findUnique({
      where: { id: submissionToRejectId! },
    })
    assert(dbProp, 'Property must exist in DB')
    assert.strictEqual(dbProp.submissionStatus, 'REJECTED')
    assert.strictEqual(dbProp.isPublished, false)
    assert.strictEqual(dbProp.isArchived, true)
    assert.strictEqual(dbProp.archivedReason, rejectionReason)
  })

  // TEST 5: Security Boundary -> Unauthenticated or Non-Admin Cannot Review Submissions
  await reporter.runTest('Security Boundary: Agent session or unauthenticated request cannot review submissions', async () => {
    // Attempt with Agent Session cookie
    const agentReviewReq = new NextRequest(
      `http://localhost:3000/api/admin/submissions/${submissionToApproveId}/review`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: agentCookieHeader!,
        },
        body: JSON.stringify({ action: 'APPROVE' }),
      }
    )
    const agentRes = await reviewSubmission(agentReviewReq, {
      params: Promise.resolve({ id: submissionToApproveId! }),
    })
    assert.strictEqual(
      agentRes.status,
      401,
      'Agent session must be rejected with 401 Unauthorized'
    )

    // Attempt with No Session cookie
    const unauthReq = new NextRequest(
      `http://localhost:3000/api/admin/submissions/${submissionToApproveId}/review`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'APPROVE' }),
      }
    )
    const unauthRes = await reviewSubmission(unauthReq, {
      params: Promise.resolve({ id: submissionToApproveId! }),
    })
    assert.strictEqual(
      unauthRes.status,
      401,
      'Unauthenticated request must be rejected with 401 Unauthorized'
    )
  })

  // Post-test cleanup
  await db.propertyImage.deleteMany({
    where: { propertyId: { in: createdPropertyIds } },
  })
  await db.property.deleteMany({
    where: { id: { in: createdPropertyIds } },
  })
  await db.agent.deleteMany({
    where: { id: agent.id },
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAdminApprovalGateTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

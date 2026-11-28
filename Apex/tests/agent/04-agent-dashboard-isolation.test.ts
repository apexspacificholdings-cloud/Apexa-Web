import { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'
import assert from 'assert'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { GET as getAgentDashboard } from '../../src/app/api/agent/dashboard/route'
import { GET as getAgentProperties } from '../../src/app/api/agent/properties/route'
import { GET as getAgentPropertyById } from '../../src/app/api/agent/properties/[id]/route'
import { signAgentToken, AGENT_SESSION_COOKIE_NAME } from '../../src/lib/agent/agentAuth'

export async function runAgentDashboardIsolationTests(): Promise<boolean> {
  await enforceTestSafety('Agent Phase 4 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 4: DASHBOARD & STRICT DATA ISOLATION')

  const AGENT_A_CODE = 'APX-AGT-771'
  const AGENT_B_CODE = 'APX-AGT-772'
  const AGENT_A_EMAIL = 'agent.a@isolation.test'
  const AGENT_B_EMAIL = 'agent.b@isolation.test'

  const PROP_A_SLUG = 'prop-a-luxury-penthouse'
  const PROP_B_SLUG = 'prop-b-beachfront-mansion'

  let agentAId: string | null = null
  let agentBId: string | null = null
  let propAId: string | null = null
  let propBId: string | null = null

  let agentACookieHeader: string | null = null
  let agentBCookieHeader: string | null = null

  // Pre-test cleanup
  await db.property.deleteMany({
    where: { slug: { in: [PROP_A_SLUG, PROP_B_SLUG] } },
  })
  await db.agent.deleteMany({
    where: {
      OR: [
        { agentCode: { in: [AGENT_A_CODE, AGENT_B_CODE] } },
        { email: { in: [AGENT_A_EMAIL, AGENT_B_EMAIL] } },
      ],
    },
  })

  // TEST 1: Create two separate agents in DB (Agent A and Agent B) with properties assigned to each
  await reporter.runTest('Create Agent A and Agent B in DB with distinct properties', async () => {
    const dummyHash = await bcrypt.hash('TestPassword123!', 10)

    // 1. Create Agent A
    const agentA = await db.agent.create({
      data: {
        agentCode: AGENT_A_CODE,
        name: 'Agent Alpha',
        email: AGENT_A_EMAIL,
        phone: '+971501111111',
        passwordHash: dummyHash,
        verificationStatus: 'VERIFIED',
        locationCity: 'Dubai',
        agencyName: 'Alpha Premier Brokers',
        defaultCommissionPct: 2.00,
      },
    })
    agentAId = agentA.id

    // 2. Create Agent B
    const agentB = await db.agent.create({
      data: {
        agentCode: AGENT_B_CODE,
        name: 'Agent Beta',
        email: AGENT_B_EMAIL,
        phone: '+971502222222',
        passwordHash: dummyHash,
        verificationStatus: 'VERIFIED',
        locationCity: 'London',
        agencyName: 'Beta Prime Advisory',
        defaultCommissionPct: 2.50,
      },
    })
    agentBId = agentB.id

    // Generate tokens and cookie headers
    const tokenA = await signAgentToken({
      id: agentA.id,
      agentCode: agentA.agentCode,
      email: agentA.email,
      name: agentA.name,
      verificationStatus: agentA.verificationStatus,
    })
    agentACookieHeader = `${AGENT_SESSION_COOKIE_NAME}=${tokenA}`

    const tokenB = await signAgentToken({
      id: agentB.id,
      agentCode: agentB.agentCode,
      email: agentB.email,
      name: agentB.name,
      verificationStatus: agentB.verificationStatus,
    })
    agentBCookieHeader = `${AGENT_SESSION_COOKIE_NAME}=${tokenB}`

    // 3. Create Property owned by Agent A
    const propA = await db.property.create({
      data: {
        slug: PROP_A_SLUG,
        name: 'Alpha Skyline Penthouse',
        agentId: agentA.id,
        submissionStatus: 'APPROVED',
        isPublished: true,
        isDraft: false,
        mandateType: 'EXCLUSIVE',
        ownerExpectedPrice: 20000000.00,
        agentCommissionPct: 2.00,
        apexCommissionPct: 2.00,
        askingPriceNumeric: 20833333.33,
        askingCurrency: 'AED',
        price: 'AED 20.8M',
      },
    })
    propAId = propA.id

    // 4. Create Property owned by Agent B
    const propB = await db.property.create({
      data: {
        slug: PROP_B_SLUG,
        name: 'Beta Royal Beach Villa',
        agentId: agentB.id,
        submissionStatus: 'PENDING_REVIEW',
        isPublished: false,
        isDraft: true,
        mandateType: 'OPEN',
        ownerExpectedPrice: 35000000.00,
        agentCommissionPct: 2.50,
        apexCommissionPct: 2.50,
        askingPriceNumeric: 36842105.26,
        askingCurrency: 'AED',
        price: 'AED 36.8M',
      },
    })
    propBId = propB.id

    assert(agentAId && agentBId && propAId && propBId, 'All test entities must exist in DB')
  })

  // TEST 2: Query /api/agent/properties as Agent A -> verify DB returns ONLY Agent A's properties
  await reporter.runTest('Query properties as Agent A and verify strict data isolation', async () => {
    assert(agentACookieHeader, 'Agent A cookie header must be set')

    const reqA = new NextRequest('http://localhost:3000/api/agent/properties', {
      method: 'GET',
      headers: { cookie: agentACookieHeader },
    })

    const resA = await getAgentProperties(reqA)
    assert.strictEqual(resA.status, 200)

    const dataA = await resA.json()
    assert.strictEqual(dataA.success, true)
    assert(Array.isArray(dataA.properties), 'Must return properties array')

    // Must include Property A
    const hasPropA = dataA.properties.some((p: any) => p.id === propAId)
    assert.strictEqual(hasPropA, true, "Agent A's property must be returned to Agent A")

    // Must NEVER include Property B
    const hasPropB = dataA.properties.some((p: any) => p.id === propBId)
    assert.strictEqual(hasPropB, false, "DATA LEAK VIOLATION: Agent B's property must NEVER be returned to Agent A!")
  })

  // TEST 3: Attempt to fetch Agent B's property using Agent A's session -> verify 403 Forbidden is returned
  await reporter.runTest('Attempt to fetch Agent B property using Agent A session and verify 403 Forbidden', async () => {
    assert(agentACookieHeader && propBId, 'Agent A session and Property B ID required')

    const reqCrossAccess = new NextRequest(`http://localhost:3000/api/agent/properties/${propBId}`, {
      method: 'GET',
      headers: { cookie: agentACookieHeader },
    })

    // Simulate Next.js route params promise
    const paramsPromise = Promise.resolve({ id: propBId })
    const resCross = await getAgentPropertyById(reqCrossAccess, { params: paramsPromise })

    assert.strictEqual(
      resCross.status,
      403,
      'Cross-agent unauthorized property lookup MUST be blocked with HTTP 403 Forbidden!'
    )

    const dataCross = await resCross.json()
    assert.strictEqual(dataCross.success, false)
    assert(dataCross.error.includes('Forbidden'), 'Error message must state Forbidden access')

    // Confirm that Agent B CAN access their own property cleanly (HTTP 200)
    const reqOwn = new NextRequest(`http://localhost:3000/api/agent/properties/${propBId}`, {
      method: 'GET',
      headers: { cookie: agentBCookieHeader! },
    })
    const resOwn = await getAgentPropertyById(reqOwn, { params: paramsPromise })
    assert.strictEqual(resOwn.status, 200, 'Agent B must have access to their own property')
  })

  // TEST 4: Query /api/agent/dashboard as Agent A -> verify metrics count only Agent A items and pipeline math is precise
  await reporter.runTest('Verify Agent A dashboard metrics and mathematical commission pipeline accuracy', async () => {
    assert(agentACookieHeader, 'Agent A cookie header required')

    const reqDash = new NextRequest('http://localhost:3000/api/agent/dashboard', {
      method: 'GET',
      headers: { cookie: agentACookieHeader },
    })

    const resDash = await getAgentDashboard(reqDash)
    assert.strictEqual(resDash.status, 200)

    const dataDash = await resDash.json()
    assert.strictEqual(dataDash.success, true)

    // Agent A has exactly 1 property (approvedPublished: 1, pendingReview: 0)
    assert.strictEqual(dataDash.metrics.totalProperties, 1)
    assert.strictEqual(dataDash.metrics.approvedPublished, 1)
    assert.strictEqual(dataDash.metrics.pendingReview, 0)

    // Mathematical verification:
    // Property A: Owner Expected Price = 20,000,000 AED, Agent Cut = 2%
    // 20,000,000 * 0.02 = 400,000 AED
    const expectedCommission = 400000.00
    assert.strictEqual(
      dataDash.metrics.estimatedCommissionPipeline,
      expectedCommission,
      `Calculated pipeline commission must be exactly ${expectedCommission} AED`
    )

    // Verify recent properties returned contains only Property A
    assert.strictEqual(dataDash.recentProperties.length, 1)
    assert.strictEqual(dataDash.recentProperties[0].id, propAId)
  })

  // Post-test cleanup
  if (propAId || propBId) {
    await db.property.deleteMany({
      where: { id: { in: [propAId || '', propBId || ''] } },
    })
  }
  if (agentAId || agentBId) {
    await db.agent.deleteMany({
      where: { id: { in: [agentAId || '', agentBId || ''] } },
    })
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentDashboardIsolationTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

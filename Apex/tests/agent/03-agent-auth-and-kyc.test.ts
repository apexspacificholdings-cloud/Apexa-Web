import { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'
import assert from 'assert'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { POST as agentLogin } from '../../src/app/api/agent/auth/login/route'
import { GET as getAgentMe } from '../../src/app/api/agent/auth/me/route'
import { POST as submitAgentKYC } from '../../src/app/api/agent/kyc/submit/route'
import { GET as getAdminEnquiries } from '../../src/app/api/admin/enquiries/route'
import { AGENT_SESSION_COOKIE_NAME, verifyAgentToken } from '../../src/lib/agent/agentAuth'

export async function runAgentAuthAndKycTests(): Promise<boolean> {
  await enforceTestSafety('Agent Phase 3 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 3: AUTHENTICATION & KYC VERIFICATION GATE')

  const TEST_AGENT_CODE = 'APX-AGT-888'
  const TEST_AGENT_EMAIL = 'victoria.hastings@hastingsprime.test'
  const TEST_RAW_PASSWORD = 'SecureAgentPassword2026!'
  let createdAgentId: string | null = null
  let agentCookieHeader: string | null = null

  // Pre-test cleanup
  await db.agent.deleteMany({
    where: {
      OR: [{ agentCode: TEST_AGENT_CODE }, { email: TEST_AGENT_EMAIL }],
    },
  })

  // Setup test agent in DB directly
  const passwordHash = await bcrypt.hash(TEST_RAW_PASSWORD, 10)
  const agent = await db.agent.create({
    data: {
      agentCode: TEST_AGENT_CODE,
      name: 'Victoria Hastings',
      email: TEST_AGENT_EMAIL,
      phone: '+971509876543',
      passwordHash,
      verificationStatus: 'UNVERIFIED',
      locationCity: 'Dubai',
      agencyName: 'Hastings Prime Properties',
      defaultCommissionPct: 2.00,
    },
  })
  createdAgentId = agent.id

  // TEST 1: Authenticate with valid DB credentials -> verify cookie and session payload
  await reporter.runTest('Authenticate with valid DB credentials and verify session cookie', async () => {
    // 1. Authenticate using Agent Code
    const reqByCode = new NextRequest('http://localhost:3000/api/agent/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        login: TEST_AGENT_CODE,
        password: TEST_RAW_PASSWORD,
      }),
    })

    const resByCode = await agentLogin(reqByCode)
    assert.strictEqual(resByCode.status, 200, `Expected HTTP 200, got ${resByCode.status}`)

    const dataByCode = await resByCode.json()
    assert.strictEqual(dataByCode.success, true)
    assert.strictEqual(dataByCode.agent.agentCode, TEST_AGENT_CODE)
    assert.strictEqual(dataByCode.agent.verificationStatus, 'UNVERIFIED')

    // Verify Set-Cookie header contains apex_agent_session
    const setCookie = resByCode.headers.get('set-cookie')
    assert(setCookie && setCookie.includes(AGENT_SESSION_COOKIE_NAME), 'Must set apex_agent_session cookie')

    // Extract token value
    const match = setCookie.match(new RegExp(`${AGENT_SESSION_COOKIE_NAME}=([^;]+)`))
    assert(match && match[1], 'Must extract valid JWT token from cookie')
    const token = match[1]

    // Verify token payload structure
    const decoded = await verifyAgentToken(token)
    assert(decoded, 'Token must be validly decoded')
    assert.strictEqual(decoded.agentCode, TEST_AGENT_CODE)
    assert.strictEqual(decoded.email, TEST_AGENT_EMAIL)

    agentCookieHeader = `${AGENT_SESSION_COOKIE_NAME}=${token}`

    // 2. Authenticate using Email to verify dual-login support
    const reqByEmail = new NextRequest('http://localhost:3000/api/agent/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        login: TEST_AGENT_EMAIL,
        password: TEST_RAW_PASSWORD,
      }),
    })
    const resByEmail = await agentLogin(reqByEmail)
    assert.strictEqual(resByEmail.status, 200, 'Login via email must succeed')
  })

  // TEST 2: Authenticate with invalid credentials -> verify access is denied with proper error
  await reporter.runTest('Authenticate with invalid credentials and verify rejection', async () => {
    // 1. Wrong password
    const reqWrongPass = new NextRequest('http://localhost:3000/api/agent/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        login: TEST_AGENT_CODE,
        password: 'CompletelyWrongPassword!',
      }),
    })
    const resWrongPass = await agentLogin(reqWrongPass)
    assert.strictEqual(resWrongPass.status, 401, 'Wrong password must return 401')

    // 2. Non-existent user
    const reqNonExistent = new NextRequest('http://localhost:3000/api/agent/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        login: 'APX-AGT-00000-NONEXISTENT',
        password: TEST_RAW_PASSWORD,
      }),
    })
    const resNonExistent = await agentLogin(reqNonExistent)
    assert.strictEqual(resNonExistent.status, 401, 'Non-existent agent must return 401')

    // 3. Suspended account
    await db.agent.update({
      where: { id: createdAgentId! },
      data: { verificationStatus: 'SUSPENDED' },
    })

    const reqSuspended = new NextRequest('http://localhost:3000/api/agent/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        login: TEST_AGENT_CODE,
        password: TEST_RAW_PASSWORD,
      }),
    })
    const resSuspended = await agentLogin(reqSuspended)
    assert.strictEqual(resSuspended.status, 403, 'Suspended account must return 403')

    // Restore to UNVERIFIED for next tests
    await db.agent.update({
      where: { id: createdAgentId! },
      data: { verificationStatus: 'UNVERIFIED' },
    })
  })

  // TEST 3: Verify security boundary: Agent session cannot access /admin/... endpoints
  await reporter.runTest('Verify strict security boundary: Agent session cannot access admin endpoints', async () => {
    assert(agentCookieHeader, 'Agent cookie header must be set')

    // Attempt to access admin enquiries using agent session cookie
    const reqAdmin = new NextRequest('http://localhost:3000/api/admin/enquiries', {
      method: 'GET',
      headers: { cookie: agentCookieHeader },
    })

    const resAdmin = await getAdminEnquiries(reqAdmin)
    assert.strictEqual(
      resAdmin.status,
      401,
      'Admin endpoint must strictly reject requests authenticated only with agent session cookie'
    )
  })

  // TEST 4: Submit KYC documents to DB -> verify status updates to PENDING_REVIEW in DB
  await reporter.runTest('Submit KYC documents and verify status updates to PENDING_REVIEW in database', async () => {
    assert(agentCookieHeader && createdAgentId, 'Agent session and ID must be available')

    const reqKyc = new NextRequest('http://localhost:3000/api/agent/kyc/submit', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: agentCookieHeader,
      },
      body: JSON.stringify({
        govtIdUrl: 'https://storage.apexpacificholdings.com/private/kyc/passport_scan_v_hastings.pdf',
        licenseUrl: 'https://storage.apexpacificholdings.com/private/kyc/rera_broker_card_888.pdf',
        photoUrl: 'https://storage.apexpacificholdings.com/media/agents/victoria_headshot.jpg',
        locationCity: 'Dubai Marina, UAE',
        agencyName: 'Hastings Luxury Advisory',
      }),
    })

    const resKyc = await submitAgentKYC(reqKyc)
    assert.strictEqual(resKyc.status, 200, `Expected HTTP 200, got ${resKyc.status}`)

    const dataKyc = await resKyc.json()
    assert.strictEqual(dataKyc.success, true)
    assert.strictEqual(dataKyc.verificationStatus, 'PENDING_REVIEW')

    // Query DB directly to verify changes were persisted
    const updatedAgent = await db.agent.findUnique({
      where: { id: createdAgentId },
    })
    assert(updatedAgent, 'Agent must exist in DB')
    assert.strictEqual(updatedAgent.verificationStatus, 'PENDING_REVIEW', 'DB status must be PENDING_REVIEW')
    assert(updatedAgent.govtIdUrl?.includes('passport_scan'), 'DB must store govt ID URL')
    assert(updatedAgent.licenseUrl?.includes('rera_broker_card'), 'DB must store license URL')
    assert.strictEqual(updatedAgent.agencyName, 'Hastings Luxury Advisory')

    // Verify GET /api/agent/auth/me returns updated status
    const reqMe = new NextRequest('http://localhost:3000/api/agent/auth/me', {
      method: 'GET',
      headers: { cookie: agentCookieHeader },
    })
    const resMe = await getAgentMe(reqMe)
    assert.strictEqual(resMe.status, 200)
    const dataMe = await resMe.json()
    assert.strictEqual(dataMe.agent.verificationStatus, 'PENDING_REVIEW')
  })

  // Post-test cleanup
  if (createdAgentId) {
    await db.agent.deleteMany({ where: { id: createdAgentId } })
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentAuthAndKycTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

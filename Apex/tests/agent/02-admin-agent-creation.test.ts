import { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'
import assert from 'assert'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { GET as getAgents, POST as createAgent } from '../../src/app/api/admin/agents/route'

export async function runAdminAgentCreationTests(): Promise<boolean> {
  await enforceTestSafety('Agent Phase 2 Test Suite')
  const session = await getTestAdminSession()
  const reporter = new SuiteReporter('AGENT CRM PHASE 2: ADMIN CREATION & INQUIRY CONVERSION')

  const TEST_ENQUIRY_REF = 'TEST-ENQ-AGENT-CONVERT-01'
  const TEST_AGENT_EMAIL = 'marcus.sterling@sterlingluxury.test'
  let createdEnquiryId: string | null = null
  let createdAgentId: string | null = null
  let generatedTempPassword: string | null = null

  // Pre-test cleanup of any previous test artifacts
  await db.agent.deleteMany({ where: { email: TEST_AGENT_EMAIL } })
  await db.enquiryNote.deleteMany({
    where: { enquiry: { enquiryRef: TEST_ENQUIRY_REF } },
  })
  await db.enquiry.deleteMany({ where: { enquiryRef: TEST_ENQUIRY_REF } })

  // TEST 1: Direct DB insert of an enquiry, then simulate the "Convert to Agent" API call
  await reporter.runTest('Direct DB insert of an enquiry, then simulate Convert to Agent API call', async () => {
    // 1. Insert enquiry directly into DB
    const enquiry = await db.enquiry.create({
      data: {
        enquiryRef: TEST_ENQUIRY_REF,
        name: 'Marcus Sterling',
        email: TEST_AGENT_EMAIL,
        phone: '+971501112233',
        country: 'Dubai, UAE',
        subject: 'Private Mandate: List Luxury Villa on Palm Jumeirah',
        source: 'WEBSITE_PRIVATE_MANDATE',
        message: 'Owner mandate to market beachfront signature villa.',
        status: 'NEW',
      },
    })
    createdEnquiryId = enquiry.id
    assert(createdEnquiryId, 'Enquiry must be created in DB')

    // 2. Call POST /api/admin/agents with admin session cookie
    const req = new NextRequest('http://localhost:3000/api/admin/agents', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: session.cookieHeader,
      },
      body: JSON.stringify({
        name: enquiry.name,
        email: enquiry.email,
        phone: enquiry.phone,
        locationCity: 'Dubai',
        agencyName: 'Sterling Luxury Real Estate',
        defaultCommissionPct: 2.50,
        enquiryId: enquiry.id,
      }),
    })

    const res = await createAgent(req)
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`)

    const data = await res.json()
    assert.strictEqual(data.success, true, 'API response must indicate success')
    assert(data.agent, 'Response must return agent object')
    assert(data.agent.agentCode.startsWith('APX-AGT-'), 'Agent code must start with APX-AGT-')
    assert(data.temporaryPassword, 'Response must include temporary password for the admin')

    createdAgentId = data.agent.id
    generatedTempPassword = data.temporaryPassword
  })

  // TEST 2: Verify in DB that the new Agent record is created with verificationStatus: 'UNVERIFIED'
  await reporter.runTest('Verify in DB that new Agent record has verificationStatus: UNVERIFIED and links to Enquiry', async () => {
    assert(createdAgentId, 'Agent ID must be available from Test 1')

    const agentInDb = await db.agent.findUnique({
      where: { id: createdAgentId },
      include: { inquiry: true },
    })

    assert(agentInDb, 'Agent must exist in DB')
    assert.strictEqual(agentInDb.verificationStatus, 'UNVERIFIED', 'New agent status must be UNVERIFIED')
    assert.strictEqual(agentInDb.inquiryId, createdEnquiryId, 'Agent must be linked to enquiry in DB')
    assert.strictEqual(agentInDb.agencyName, 'Sterling Luxury Real Estate')
    assert.strictEqual(Number(agentInDb.defaultCommissionPct), 2.50)

    // Verify enquiry in DB was updated to IN_PROGRESS
    const enquiryInDb = await db.enquiry.findUnique({
      where: { id: createdEnquiryId! },
      include: { notes: true },
    })
    assert(enquiryInDb, 'Enquiry must exist in DB')
    assert.strictEqual(enquiryInDb.status, 'IN_PROGRESS', 'Enquiry status must transition to IN_PROGRESS')
    assert(
      enquiryInDb.notes.some((n) => n.note.includes('Converted to Agent')),
      'Enquiry must contain audit note about agent conversion'
    )
  })

  // TEST 3: Verify the generated password hash meets enterprise bcrypt security standards
  await reporter.runTest('Verify generated password hash meets enterprise bcrypt security standards', async () => {
    assert(createdAgentId && generatedTempPassword, 'Agent ID and temp password must be available')

    const agentInDb = await db.agent.findUnique({
      where: { id: createdAgentId },
    })
    assert(agentInDb, 'Agent must exist in DB')

    // Password hash must start with standard bcrypt signature
    assert(
      agentInDb.passwordHash.startsWith('$2a$') || agentInDb.passwordHash.startsWith('$2b$'),
      'Password hash must be a valid bcrypt hash string'
    )

    // Compare with the temporary password generated
    const isValidMatch = await bcrypt.compare(generatedTempPassword, agentInDb.passwordHash)
    assert.strictEqual(isValidMatch, true, 'bcrypt.compare must validate the generated temporary password against hash')

    // Verify wrong password fails
    const isWrongMatch = await bcrypt.compare('WrongPassword123!', agentInDb.passwordHash)
    assert.strictEqual(isWrongMatch, false, 'bcrypt.compare must reject invalid password')
  })

  // TEST 4: Verify duplicate email prevention returns proper error without breaking the database
  await reporter.runTest('Verify duplicate email prevention returns HTTP 400 without breaking database', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/agents', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: session.cookieHeader,
      },
      body: JSON.stringify({
        name: 'Duplicate Marcus',
        email: TEST_AGENT_EMAIL, // Duplicate email!
        phone: '+971509999999',
        defaultCommissionPct: 2.00,
      }),
    })

    const res = await createAgent(req)
    assert.strictEqual(res.status, 400, `Expected HTTP 400 for duplicate email, got ${res.status}`)

    const data = await res.json()
    assert.strictEqual(data.success, false)
    assert(data.error.includes('already exists'), 'Error message must inform that email already exists')

    // Verify database count of this email remains strictly 1
    const count = await db.agent.count({
      where: { email: TEST_AGENT_EMAIL },
    })
    assert.strictEqual(count, 1, 'Database must have exactly 1 record for this email')
  })

  // TEST 5: GET /api/admin/agents returns the created agent in directory listing
  await reporter.runTest('Verify GET /api/admin/agents returns agent directory with property count', async () => {
    const req = new NextRequest(`http://localhost:3000/api/admin/agents?search=${encodeURIComponent(TEST_AGENT_EMAIL)}`, {
      method: 'GET',
      headers: { cookie: session.cookieHeader },
    })

    const res = await getAgents(req)
    assert.strictEqual(res.status, 200)

    const data = await res.json()
    assert.strictEqual(data.success, true)
    assert(Array.isArray(data.agents), 'Response must contain agents array')

    const found = data.agents.find((a: any) => a.email === TEST_AGENT_EMAIL)
    assert(found, 'Created agent must appear in GET listing')
    assert.strictEqual(found.name, 'Marcus Sterling')
    assert.strictEqual(found.verificationStatus, 'UNVERIFIED')
    assert.strictEqual(found.inquiryRef, TEST_ENQUIRY_REF)
    assert.strictEqual(typeof found.propertiesCount, 'number')
  })

  // Post-test cleanup
  if (createdAgentId) {
    await db.agent.deleteMany({ where: { id: createdAgentId } })
  }
  if (createdEnquiryId) {
    await db.enquiryNote.deleteMany({ where: { enquiryId: createdEnquiryId } })
    await db.enquiry.deleteMany({ where: { id: createdEnquiryId } })
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAdminAgentCreationTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

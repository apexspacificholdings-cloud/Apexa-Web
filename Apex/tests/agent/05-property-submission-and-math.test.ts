import { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'
import assert from 'assert'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { POST as createAgentProperty } from '../../src/app/api/agent/properties/create/route'
import { signAgentToken, AGENT_SESSION_COOKIE_NAME } from '../../src/lib/agent/agentAuth'
import { calculateListingFinancials } from '../../src/lib/agent/financialCalculator'

export async function runPropertySubmissionAndMathTests(): Promise<boolean> {
  await enforceTestSafety('Agent Phase 5 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 5: PROPERTY SUBMISSION WIZARD & FINANCIAL MATH')

  const TEST_VERIFIED_CODE = 'APX-AGT-661'
  const TEST_UNVERIFIED_CODE = 'APX-AGT-662'
  const TEST_VERIFIED_EMAIL = 'verified.agent@submission.test'
  const TEST_UNVERIFIED_EMAIL = 'unverified.agent@submission.test'

  let verifiedAgentId: string | null = null
  let unverifiedAgentId: string | null = null
  let verifiedCookieHeader: string | null = null
  let unverifiedCookieHeader: string | null = null

  const createdPropertyIds: string[] = []

  // Pre-test cleanup
  await db.propertyImage.deleteMany({
    where: { property: { name: { contains: 'Test Submission' } } },
  })
  await db.property.deleteMany({
    where: { name: { contains: 'Test Submission' } },
  })
  await db.agent.deleteMany({
    where: {
      OR: [
        { agentCode: { in: [TEST_VERIFIED_CODE, TEST_UNVERIFIED_CODE] } },
        { email: { in: [TEST_VERIFIED_EMAIL, TEST_UNVERIFIED_EMAIL] } },
      ],
    },
  })

  // Setup agents in DB
  const dummyHash = await bcrypt.hash('TestPassword123!', 10)

  const vAgent = await db.agent.create({
    data: {
      agentCode: TEST_VERIFIED_CODE,
      name: 'Elena Rostova',
      email: TEST_VERIFIED_EMAIL,
      phone: '+971506661111',
      passwordHash: dummyHash,
      verificationStatus: 'VERIFIED',
      locationCity: 'Dubai',
      agencyName: 'Rostova International',
      defaultCommissionPct: 2.00,
    },
  })
  verifiedAgentId = vAgent.id

  const uAgent = await db.agent.create({
    data: {
      agentCode: TEST_UNVERIFIED_CODE,
      name: 'Unverified Broker',
      email: TEST_UNVERIFIED_EMAIL,
      phone: '+971506662222',
      passwordHash: dummyHash,
      verificationStatus: 'UNVERIFIED',
      locationCity: 'London',
      agencyName: 'Pending Agency',
      defaultCommissionPct: 2.00,
    },
  })
  unverifiedAgentId = uAgent.id

  const tokenV = await signAgentToken({
    id: vAgent.id,
    agentCode: vAgent.agentCode,
    email: vAgent.email,
    name: vAgent.name,
    verificationStatus: 'VERIFIED',
  })
  verifiedCookieHeader = `${AGENT_SESSION_COOKIE_NAME}=${tokenV}`

  const tokenU = await signAgentToken({
    id: uAgent.id,
    agentCode: uAgent.agentCode,
    email: uAgent.email,
    name: uAgent.name,
    verificationStatus: 'UNVERIFIED',
  })
  unverifiedCookieHeader = `${AGENT_SESSION_COOKIE_NAME}=${tokenU}`

  // TEST 1: Submit property payload -> verify all fields, media references, and documents are saved in DB
  await reporter.runTest('Submit property payload and verify persistence of specs, media, and legal docs in DB', async () => {
    assert(verifiedCookieHeader && verifiedAgentId, 'Verified agent credentials required')

    const req = new NextRequest('http://localhost:3000/api/agent/properties/create', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: verifiedCookieHeader,
      },
      body: JSON.stringify({
        name: 'Test Submission Villa Solstice',
        cardLabel: 'Private Collection',
        tagline: 'Direct Sea Access',
        type: 'Villa',
        cityName: 'Dubai',
        locationLine: 'Palm Jumeirah Frond K',
        bedroomsCount: 5,
        bathroomsCount: 6,
        areaNumeric: 7200,
        areaUnit: 'sqft',
        mainVideoUrl: 'https://vimeo.com/999888777',
        mainVideoMobileUrl: 'https://cdn.apexpacificholdings.com/reels/solstice_vertical.mp4',
        images: [
          { url: 'https://storage.apexpacificholdings.com/properties/villa_solstice_cover.jpg', isCover: true },
          { url: 'https://storage.apexpacificholdings.com/properties/villa_solstice_interior.jpg', isCover: false },
        ],
        mandateType: 'EXCLUSIVE',
        confidentialDocs: [
          { title: 'Title Deed Scan', url: 'https://storage.apexpacificholdings.com/private/solstice_title.pdf', documentType: 'TITLE_DEED' },
        ],
        askingCurrency: 'AED',
        ownerExpectedPrice: 18000000.00,
        agentCommissionPct: 2.00,
      }),
    })

    const res = await createAgentProperty(req)
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`)

    const data = await res.json()
    assert.strictEqual(data.success, true)
    assert(data.propertyId, 'Must return created property ID')
    assert.strictEqual(data.submissionStatus, 'PENDING_REVIEW')
    createdPropertyIds.push(data.propertyId)

    // Direct DB query verification
    const propInDb = await db.property.findUnique({
      where: { id: data.propertyId },
      include: { images: true, agent: true },
    })

    assert(propInDb, 'Property must exist in PostgreSQL')
    assert.strictEqual(propInDb.agentId, verifiedAgentId)
    assert.strictEqual(propInDb.submissionStatus, 'PENDING_REVIEW')
    assert.strictEqual(propInDb.isPublished, false, 'Must be unpublished upon submission')
    assert.strictEqual(propInDb.mainVideoUrl, 'https://vimeo.com/999888777')
    assert.strictEqual(propInDb.mainVideoMobileUrl, 'https://cdn.apexpacificholdings.com/reels/solstice_vertical.mp4')
    assert.strictEqual(propInDb.mandateType, 'EXCLUSIVE')
    assert.strictEqual(propInDb.images.length, 2, 'Must have created 2 PropertyImage records')
    assert.strictEqual(Number(propInDb.ownerExpectedPrice), 18000000.00)
    assert.strictEqual(propInDb.agentCommissionPct, null, 'Agents cannot set commission on submission')
    assert.strictEqual(Number(propInDb.areaSqft), 7200)
    assert.strictEqual(propInDb.apexCommissionPct, null, 'Company commission must remain null until Admin verifies and sets it')
    assert(Array.isArray(propInDb.confidentialDocs as any), 'Confidential docs must be saved in DB')
  })

  // TEST 2: Test mathematical accuracy across multiple currencies (AED, USD, EUR, INR)
  await reporter.runTest('Verify mathematical formula precision across currencies with zero margin truncation', async () => {
    // Case A: 10,000,000 AED Net, 2% Agent, 2% Apex (Total 4%)
    // Formula: 10,000,000 / (1 - 0.04) = 10,000,000 / 0.96 = 10,416,666.6666... -> 10,416,666.67
    const aedCalc = calculateListingFinancials(10_000_000, 2.00, 2.00, 'AED')
    assert.strictEqual(aedCalc.publicListingPrice, 10416666.67, 'Public price must be exactly 10,416,666.67')
    assert.strictEqual(aedCalc.agentPayout, 208333.33, 'Agent cut must be 208,333.33')
    assert.strictEqual(aedCalc.apexPayout, 208333.33, 'Apex cut must be 208,333.33')
    assert.strictEqual(aedCalc.formattedDisplayPrice, 'AED 10.42M')

    // Case B: 5,000,000 USD Net, 2.5% Agent, 2% Apex (Total 4.5%)
    // Formula: 5,000,000 / (1 - 0.045) = 5,000,000 / 0.955 = 5,235,602.09
    const usdCalc = calculateListingFinancials(5_000_000, 2.50, 2.00, 'USD')
    assert.strictEqual(usdCalc.publicListingPrice, 5235602.09)
    assert.strictEqual(usdCalc.formattedDisplayPrice, 'USD 5.24M')

    // Case C: 20,000,000 INR Net (2 Crore), 2% Agent, 2% Apex
    // Formula: 20,000,000 / 0.96 = 20,833,333.33 -> ₹ 2.08 Cr
    const inrCalc = calculateListingFinancials(20_000_000, 2.00, 2.00, 'INR')
    assert.strictEqual(inrCalc.publicListingPrice, 20833333.33)
    assert.strictEqual(inrCalc.formattedDisplayPrice, '₹ 2.08 Cr')

    // Case D: 4,000,000 EUR Net, 1.5% Agent, 1.5% Apex (Total 3%)
    // Formula: 4,000,000 / 0.97 = 4,123,711.34
    const eurCalc = calculateListingFinancials(4_000_000, 1.50, 1.50, 'EUR')
    assert.strictEqual(eurCalc.publicListingPrice, 4123711.34)
    assert.strictEqual(eurCalc.formattedDisplayPrice, 'EUR 4.12M')
  })

  // TEST 3: Verify security: Attempting to send isPublished: true in API payload is ignored and rejected
  await reporter.runTest('Verify security: Attempting to send isPublished: true is strictly overridden to false', async () => {
    assert(verifiedCookieHeader, 'Verified agent session required')

    // Malicious attempt by an agent to publish immediately to public site
    const maliciousReq = new NextRequest('http://localhost:3000/api/agent/properties/create', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: verifiedCookieHeader,
      },
      body: JSON.stringify({
        name: 'Test Submission Malicious Auto Publish',
        cityName: 'Dubai',
        ownerExpectedPrice: 8000000.00,
        isPublished: true, // EXPLICIT ATTEMPT TO FORCE LIVE
        submissionStatus: 'APPROVED', // EXPLICIT ATTEMPT TO BYPASS REVIEW
      }),
    })

    const res = await createAgentProperty(maliciousReq)
    assert.strictEqual(res.status, 200)

    const data = await res.json()
    assert.strictEqual(data.submissionStatus, 'PENDING_REVIEW', 'submissionStatus MUST remain PENDING_REVIEW')
    createdPropertyIds.push(data.propertyId)

    // Verify in PostgreSQL database directly
    const propInDb = await db.property.findUnique({
      where: { id: data.propertyId },
    })

    assert(propInDb, 'Property must exist')
    assert.strictEqual(
      propInDb.isPublished,
      false,
      'SECURITY BREACH PREVENTED: Property must be hardcoded to isPublished: false in database!'
    )
    assert.strictEqual(
      propInDb.submissionStatus,
      'PENDING_REVIEW',
      'submissionStatus must be hardcoded to PENDING_REVIEW in database!'
    )
  })

  // TEST 4: Verify unverified agents cannot submit properties (returns HTTP 403 Forbidden)
  await reporter.runTest('Verify unverified agents cannot submit properties (HTTP 403 Forbidden)', async () => {
    assert(unverifiedCookieHeader, 'Unverified agent session required')

    const unverifiedReq = new NextRequest('http://localhost:3000/api/agent/properties/create', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: unverifiedCookieHeader,
      },
      body: JSON.stringify({
        name: 'Test Submission By Unverified Agent',
        cityName: 'London',
        ownerExpectedPrice: 5000000.00,
      }),
    })

    const res = await createAgentProperty(unverifiedReq)
    assert.strictEqual(res.status, 403, 'Unverified agent must be rejected with HTTP 403 Forbidden')

    const data = await res.json()
    assert.strictEqual(data.success, false)
    assert(data.error.includes('compliance verification'), 'Error must inform verification is required')
  })

  // Post-test cleanup
  if (createdPropertyIds.length > 0) {
    await db.propertyImage.deleteMany({
      where: { propertyId: { in: createdPropertyIds } },
    })
    await db.property.deleteMany({
      where: { id: { in: createdPropertyIds } },
    })
  }
  if (verifiedAgentId || unverifiedAgentId) {
    await db.agent.deleteMany({
      where: { id: { in: [verifiedAgentId || '', unverifiedAgentId || ''] } },
    })
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPropertySubmissionAndMathTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

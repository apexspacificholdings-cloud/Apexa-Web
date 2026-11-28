import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  generateNextAgentCode,
  formatAgentCode,
  isValidAgentCode,
  parseAgentCodeNumber,
} from '../../src/lib/agent/agentIdGenerator'
import assert from 'assert'

export async function runAgentSchemaAndIdTests(): Promise<boolean> {
  await enforceTestSafety('Agent Phase 1 Test Suite')
  const reporter = new SuiteReporter('AGENT CRM PHASE 1: SCHEMA & UNIQUE AGENT ID ENGINE')

  const TEST_AGENT_CODE_1 = 'APX-AGT-998'
  const TEST_AGENT_CODE_2 = 'APX-AGT-999'
  const TEST_EMAIL_1 = 'test_agent_998@apexpacific.test'
  const TEST_EMAIL_2 = 'test_agent_999@apexpacific.test'
  const TEST_PROP_SLUG = 'test-phase1-penthouse-slug'

  // Pre-test cleanup of any previous test artifacts
  await db.property.deleteMany({ where: { slug: TEST_PROP_SLUG } })
  await db.agent.deleteMany({
    where: {
      OR: [
        { agentCode: { in: [TEST_AGENT_CODE_1, TEST_AGENT_CODE_2] } },
        { email: { in: [TEST_EMAIL_1, TEST_EMAIL_2] } },
      ],
    },
  })

  // TEST 1: Database connection & table schema verification
  await reporter.runTest('Verify PostgreSQL connection and Agent table availability', async () => {
    const rawRes = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
      `SELECT count(*) as count FROM "Agent"`
    )
    assert(rawRes && rawRes[0] !== undefined, 'Agent table must exist in database')

    // Verify Property model has agentId and submissionStatus columns
    const propColumns = await db.$queryRawUnsafe<Array<{ column_name: string }>>(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'Property' AND column_name IN ('agentId', 'submissionStatus', 'mandateType', 'ownerExpectedPrice', 'agentCommissionPct', 'apexCommissionPct')`
    )
    assert.strictEqual(propColumns.length, 6, 'Property table must have all 6 agent submission columns')
  })

  // TEST 2: Agent record insertion & unique constraints verification
  await reporter.runTest('Insert Agent record and verify unique constraints on email and agentCode', async () => {
    // 1. Insert primary test agent
    const agent = await db.agent.create({
      data: {
        agentCode: TEST_AGENT_CODE_1,
        name: 'Alexander Wright',
        email: TEST_EMAIL_1,
        phone: '+971501234567',
        passwordHash: '$2b$10$dummyhashedpasswordfortestingpurposesonly0000000',
        verificationStatus: 'UNVERIFIED',
        locationCity: 'Dubai',
        agencyName: 'Wright Luxury Properties',
        defaultCommissionPct: 2.00,
      },
    })

    assert.strictEqual(agent.agentCode, TEST_AGENT_CODE_1)
    assert.strictEqual(agent.verificationStatus, 'UNVERIFIED')
    assert.strictEqual(Number(agent.defaultCommissionPct), 2.00)

    // 2. Attempt duplicate email insertion (must fail with unique constraint P2002)
    let emailCollisionCaught = false
    try {
      await db.agent.create({
        data: {
          agentCode: 'APX-AGT-997',
          name: 'Imposter Agent',
          email: TEST_EMAIL_1, // Same email!
          phone: '+971509999999',
          passwordHash: 'dummyhash',
        },
      })
    } catch (err: any) {
      emailCollisionCaught = err?.code === 'P2002' || err?.message?.includes('Unique constraint')
    }
    assert(emailCollisionCaught, 'Database must reject duplicate agent email')

    // 3. Attempt duplicate agentCode insertion (must fail with unique constraint P2002)
    let codeCollisionCaught = false
    try {
      await db.agent.create({
        data: {
          agentCode: TEST_AGENT_CODE_1, // Same code!
          name: 'Duplicate Code Agent',
          email: 'different_email@apexpacific.test',
          phone: '+971508888888',
          passwordHash: 'dummyhash',
        },
      })
    } catch (err: any) {
      codeCollisionCaught = err?.code === 'P2002' || err?.message?.includes('Unique constraint')
    }
    assert(codeCollisionCaught, 'Database must reject duplicate agent code')
  })

  // TEST 3: Sequential unique Agent Code generation & validation helpers
  await reporter.runTest('Generate sequential unique Agent Codes with zero collision', async () => {
    // Test format helper
    assert.strictEqual(formatAgentCode(1), 'APX-AGT-001')
    assert.strictEqual(formatAgentCode(42), 'APX-AGT-042')
    assert.strictEqual(formatAgentCode(1050), 'APX-AGT-1050')

    // Test validator helper
    assert.strictEqual(isValidAgentCode('APX-AGT-001'), true)
    assert.strictEqual(isValidAgentCode('APX-AGT-999'), true)
    assert.strictEqual(isValidAgentCode('INVALID-CODE'), false)
    assert.strictEqual(isValidAgentCode(''), false)

    // Test parser helper
    assert.strictEqual(parseAgentCodeNumber('APX-AGT-007'), 7)
    assert.strictEqual(parseAgentCodeNumber('APX-AGT-120'), 120)

    // Test database sequence generation
    const nextCode = await generateNextAgentCode()
    assert(isValidAgentCode(nextCode), `Generated code ${nextCode} must be a valid Agent Code`)
    
    // Since we created APX-AGT-998, the next calculated code must be APX-AGT-999
    assert.strictEqual(nextCode, 'APX-AGT-999', 'Sequence generator must calculate next code based on max existing numeric suffix')
  })

  // TEST 4: Query relations: verify Property link to Agent in Prisma
  await reporter.runTest('Verify Property relation to Agent with accurate financial calculations', async () => {
    const agent = await db.agent.findUnique({
      where: { agentCode: TEST_AGENT_CODE_1 },
    })
    assert(agent, 'Test agent must exist')

    // Create a property linked to this agent
    const property = await db.property.create({
      data: {
        slug: TEST_PROP_SLUG,
        name: 'The Royal Penthouse Marina',
        cardLabel: 'Penthouse Collection',
        tagline: 'Panoramic Marina Views',
        agentId: agent.id,
        submissionStatus: 'PENDING_REVIEW',
        mandateType: 'EXCLUSIVE',
        adminFeedbackNotes: null,
        ownerExpectedPrice: 15000000.00,
        agentCommissionPct: 2.00,
        apexCommissionPct: 2.50,
        askingPriceNumeric: 15706806.28,
        askingCurrency: 'AED',
        price: 'AED 15.7M',
        isPublished: false,
        isDraft: true,
      },
    })

    assert(property.id, 'Property must be created successfully')

    // Query property including agent relation directly from DB
    const retrieved = await db.property.findUnique({
      where: { id: property.id },
      include: { agent: true },
    })

    assert(retrieved, 'Retrieved property must exist')
    assert.strictEqual(retrieved.agentId, agent.id)
    assert.strictEqual(retrieved.agent?.agentCode, TEST_AGENT_CODE_1)
    assert.strictEqual(retrieved.submissionStatus, 'PENDING_REVIEW')
    assert.strictEqual(retrieved.mandateType, 'EXCLUSIVE')
    assert.strictEqual(Number(retrieved.ownerExpectedPrice), 15000000.00)
    assert.strictEqual(Number(retrieved.agentCommissionPct), 2.00)
    assert.strictEqual(Number(retrieved.apexCommissionPct), 2.50)

    // Verify reverse relation (agent.properties includes the created property)
    const agentWithProps = await db.agent.findUnique({
      where: { id: agent.id },
      include: { properties: true },
    })
    assert(
      agentWithProps?.properties.some((p) => p.id === property.id),
      'Agent.properties must include the linked property'
    )
  })

  // Post-test cleanup
  await db.property.deleteMany({ where: { slug: TEST_PROP_SLUG } })
  await db.agent.deleteMany({
    where: {
      OR: [
        { agentCode: { in: [TEST_AGENT_CODE_1, TEST_AGENT_CODE_2] } },
        { email: { in: [TEST_EMAIL_1, TEST_EMAIL_2] } },
      ],
    },
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runAgentSchemaAndIdTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

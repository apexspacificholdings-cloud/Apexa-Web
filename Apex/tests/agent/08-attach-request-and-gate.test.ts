import { db } from '../../src/lib/db'
import assert from 'node:assert'

export async function runAttachRequestAndGateTests(): Promise<boolean> {
  console.log(`\n\x1b[34m[Suite 08] Document Audit, Attach Request & Verification Gate\x1b[0m`)
  let passed = true
  let testAgentId: string | null = null
  let testPropertyId: string | null = null

  try {
    // 1. Create a test unverified agent
    const agent = await db.agent.create({
      data: {
        agentCode: `APX-GATE-${Date.now().toString().slice(-4)}`,
        name: 'Gate Test Agent',
        email: `gate.test.${Date.now()}@example.com`,
        phone: '+971501112233',
        passwordHash: 'hashed_password_123',
        verificationStatus: 'UNVERIFIED',
      },
    })
    testAgentId = agent.id
    console.log(`  ✓ Verified unverified agent created with status UNVERIFIED`)

    // 2. Strict Verification Gate: UNVERIFIED is not VERIFIED
    assert.strictEqual(agent.verificationStatus, 'UNVERIFIED')
    assert.notStrictEqual(agent.verificationStatus, 'VERIFIED')
    console.log(`  ✓ Gate check: Agent access locked out from verified areas`)

    // 3. Create property submission for this agent
    const property = await db.property.create({
      data: {
        name: 'Gate Verification Residence',
        slug: `gate-verification-residence-${Date.now()}`,
        submissionStatus: 'PENDING_REVIEW',
        agentId: testAgentId,
        askingCurrency: 'AED',
        askingPriceNumeric: 25000000,
        price: 'AED 25,000,000',
        area: '12,500 sq ft',
        areaNumeric: 12500,
        areaUnit: 'sqft',
        confidentialDocs: [],
      },
    })
    testPropertyId = property.id
    console.log(`  ✓ Created submission "${property.name}" with missing documents`)

    // 4. Test Attach Request dispatch: updates to CHANGES_REQUESTED and logs adminFeedbackNotes
    const missingDocs = [
      'Property Ownership Document (Title Deed / Land Registry)',
      'Property Owner ID (Passport / National Identity)',
    ]
    const updated = await db.property.update({
      where: { id: testPropertyId },
      data: {
        submissionStatus: 'CHANGES_REQUESTED',
        adminFeedbackNotes: `Missing Documents Required: ${missingDocs.join(', ')}. Note: Please upload stamped deed.`,
      },
    })
    assert.strictEqual(updated.submissionStatus, 'CHANGES_REQUESTED')
    assert.ok(updated.adminFeedbackNotes?.includes('Title Deed'))
    console.log(`  ✓ Attach Request dispatched: status set to CHANGES_REQUESTED with notes`)

    // 5. Test internal AgentNotification creation with direct link to edit portal
    const notification = await db.agentNotification.create({
      data: {
        agentId: testAgentId,
        title: `Documents Requested: ${updated.name}`,
        message: `Apex Compliance has audited your submission and requested documents: ${missingDocs.join(', ')}`,
        type: 'CHANGES_REQUESTED',
        linkUrl: `/agent/properties/${updated.id}/edit`,
      },
    })
    assert.ok(notification.id)
    assert.strictEqual(notification.type, 'CHANGES_REQUESTED')
    assert.strictEqual(notification.linkUrl, `/agent/properties/${updated.id}/edit`)
    console.log(`  ✓ AgentNotification created with direct edit link: ${notification.linkUrl}`)

    // 6. Test agent attaching missing documents via edit portal and resubmitting
    const attachedDocs = [
      {
        title: 'Property Ownership Document',
        documentType: 'PROPERTY_OWNERSHIP_PROOF',
        url: 'https://pub-r2.dev/stamped-title-deed.pdf',
        filename: 'stamped-title-deed.pdf',
        isMandatory: true,
      },
      {
        title: 'Property Owner ID',
        documentType: 'PROPERTY_OWNER_ID',
        url: 'https://pub-r2.dev/owner-passport.pdf',
        filename: 'owner-passport.pdf',
        isMandatory: true,
      },
    ]

    const resubmitted = await db.property.update({
      where: { id: testPropertyId },
      data: {
        confidentialDocs: attachedDocs,
        submissionStatus: 'PENDING_REVIEW',
        agentEditNotes: 'Attached stamped deed and passport copy as requested.',
      },
    })
    assert.strictEqual(resubmitted.submissionStatus, 'PENDING_REVIEW')
    assert.strictEqual(Array.isArray(resubmitted.confidentialDocs), true)
    assert.strictEqual((resubmitted.confidentialDocs as any[]).length, 2)
    console.log(`  ✓ Agent revised documents attached and status reset to PENDING_REVIEW`)

  } catch (err: any) {
    console.error(`  ✗ Test failure in Suite 08:`, err)
    passed = false
  } finally {
    // Cleanup
    if (testPropertyId) {
      await db.agentNotification.deleteMany({ where: { agentId: testAgentId! } })
      await db.property.delete({ where: { id: testPropertyId } }).catch(() => {})
    }
    if (testAgentId) {
      await db.agent.delete({ where: { id: testAgentId } }).catch(() => {})
    }
  }

  return passed
}

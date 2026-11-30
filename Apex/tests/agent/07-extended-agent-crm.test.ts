import { db } from '../../src/lib/db'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'

export async function runExtendedAgentCrmTests(): Promise<boolean> {
  console.log(`\n\x1b[34m[Suite 07] Extended Agent CRM Features (Profile, Reset, Documents, Support, Commissions)\x1b[0m`)
  let passed = true

  const testEmail = `ext_agent_${Date.now()}@apexpacificholdings.test`
  let createdAgentId: string | null = null

  try {
    // 1. Create agent with tempPassword and verification
    const passwordHash = await bcrypt.hash('InitialPass2026!', 10)
    const agent = await db.agent.create({
      data: {
        agentCode: `APX-EXT-${Date.now().toString().slice(-4)}`,
        name: 'Alexander Sterling',
        email: testEmail,
        phone: '+971 50 111 2233',
        passwordHash,
        tempPassword: 'InitialPass2026!',
        passwordUpdatedAt: new Date(),
        verificationStatus: 'VERIFIED',
        agencyName: 'Sterling Prime Properties',
        locationCity: 'Dubai',
        defaultCommissionPct: 2.5,
        photoUrl: 'https://pub-r2.dev/headshot.jpg',
        govtIdUrl: 'https://pub-r2.dev/passport.pdf',
        licenseUrl: 'https://pub-r2.dev/rera-license.pdf',
      },
    })
    createdAgentId = agent.id
    console.log(`  ✓ Created test agent ${agent.agentCode} with tempPassword and KYC documents`)

    // 2. Test Forgot Password Token Flow
    const resetToken = crypto.randomBytes(32).toString('hex')
    const resetExpires = new Date(Date.now() + 3600000)
    await db.agent.update({
      where: { id: agent.id },
      data: {
        resetPasswordToken: resetToken,
        resetPasswordExpires: resetExpires,
      },
    })

    const tokenAgent = await db.agent.findFirst({
      where: {
        resetPasswordToken: resetToken,
        resetPasswordExpires: { gt: new Date() },
      },
    })
    if (!tokenAgent || tokenAgent.id !== agent.id) {
      throw new Error('Failed to retrieve agent by valid resetPasswordToken')
    }
    console.log(`  ✓ Successfully verified reset password crypto token lifecycle`)

    // 3. Test Reset Password
    const newHash = await bcrypt.hash('UpdatedSecure2026!', 10)
    await db.agent.update({
      where: { id: agent.id },
      data: {
        passwordHash: newHash,
        tempPassword: 'UpdatedSecure2026!',
        passwordUpdatedAt: new Date(),
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    })

    const updatedAgent = await db.agent.findUnique({ where: { id: agent.id } })
    const isNewPasswordValid = await bcrypt.compare('UpdatedSecure2026!', updatedAgent!.passwordHash)
    if (!isNewPasswordValid || updatedAgent?.tempPassword !== 'UpdatedSecure2026!') {
      throw new Error('Password update failed to sync hash and tempPassword')
    }
    console.log(`  ✓ Successfully updated password and synced admin tempPassword inspection`)

    // 4. Test Supplementary Documents JSON Lifecycle
    const mockSupplementaryDoc = {
      id: 'doc-trade-001',
      title: 'Commercial Trade License 2026',
      category: 'Commercial Licensing',
      documentUrl: 'https://pub-r2.dev/trade-license.pdf',
      uploadedAt: new Date().toISOString(),
    }

    await db.agent.update({
      where: { id: agent.id },
      data: {
        additionalDocs: [mockSupplementaryDoc] as any,
      },
    })

    const agentWithDocs = await db.agent.findUnique({
      where: { id: agent.id },
      select: { additionalDocs: true },
    })
    const docs = agentWithDocs?.additionalDocs as any[]
    if (!Array.isArray(docs) || docs.length !== 1 || docs[0].title !== 'Commercial Trade License 2026') {
      throw new Error('Failed to persist and read supplementary document in additionalDocs')
    }
    console.log(`  ✓ Successfully stored and verified supplementary compliance documents`)

    // 5. Test Agent Notifications System
    const notification = await db.agentNotification.create({
      data: {
        agentId: agent.id,
        title: 'Document Approved',
        message: 'Your commercial trade license has been verified by compliance.',
        type: 'COMPLIANCE',
        linkUrl: '/agent/documents',
      },
    })

    const unreadCount = await db.agentNotification.count({
      where: { agentId: agent.id, isRead: false },
    })
    if (unreadCount !== 1) {
      throw new Error('Unread notification count mismatch')
    }

    await db.agentNotification.update({
      where: { id: notification.id },
      data: { isRead: true },
    })

    const afterReadCount = await db.agentNotification.count({
      where: { agentId: agent.id, isRead: false },
    })
    if (afterReadCount !== 0) {
      throw new Error('Notification mark-as-read failed')
    }
    console.log(`  ✓ Successfully created, read, and verified AgentNotification record`)

    // 6. Test Support Desk Enquiry Linkage
    const enquiry = await db.enquiry.create({
      data: {
        enquiryRef: `AGT-${agent.agentCode}-TEST`,
        name: agent.name,
        email: agent.email,
        phone: agent.phone,
        source: 'AGENT_PORTAL_SUPPORT',
        serviceInterest: `Agent Desk: Mandate Listing Review [${agent.agentCode}]`,
        subject: `[${agent.agentCode}] Title Deed Clarification`,
        message: 'Inquiring regarding title deed conveyance registration schedule.',
        status: 'NEW',
      },
    })

    const linkedEnquiries = await db.enquiry.findMany({
      where: { email: agent.email },
    })
    if (linkedEnquiries.length !== 1 || linkedEnquiries[0].enquiryRef !== enquiry.enquiryRef) {
      throw new Error('Failed to query agent support enquiry via email')
    }
    console.log(`  ✓ Successfully logged and retrieved Support Enquiry for agent communications`)

    // 7. Test Commission Math & Period Aggregations
    // Create dummy property and deal
    const property = await db.property.create({
      data: {
        name: 'The Palm Royal Mandate',
        slug: `palm-royal-${Date.now()}`,
        agentId: agent.id,
        submissionStatus: 'APPROVED',
        isPublished: true,
        mandateType: 'EXCLUSIVE',
        askingCurrency: 'AED',
        ownerExpectedPrice: 15000000,
        agentCommissionPct: 2.0,
        apexCommissionPct: 2.0,
        askingPriceNumeric: 15625000,
        cityName: 'Dubai',
      },
    })

    const admin = await db.adminUser.findFirst()
    const deal = await db.deal.create({
      data: {
        dealRef: `DEAL-${Date.now().toString().slice(-6)}`,
        propertyId: property.id,
        actualSalePrice: 15000000,
        saleCurrency: 'AED',
        actualSalePriceBase: 15000000,
        status: 'OFFER_MADE',
        closedById: admin?.id,
      },
    })

    const salePrice = Number(deal.actualSalePrice)
    const commPct = Number(property.agentCommissionPct)
    const expectedComm = (salePrice * commPct) / 100 // 15,000,000 * 2% = 300,000 AED

    if (expectedComm !== 300000) {
      throw new Error(`Commission calculation mismatch. Expected 300,000 AED, got ${expectedComm}`)
    }
    console.log(`  ✓ Successfully calculated offline deal commission: AED ${expectedComm.toLocaleString()}`)

    // Cleanup test records
    await db.deal.delete({ where: { id: deal.id } })
    await db.property.delete({ where: { id: property.id } })
    await db.enquiry.delete({ where: { id: enquiry.id } })
    await db.agentNotification.deleteMany({ where: { agentId: agent.id } })
    await db.agent.delete({ where: { id: agent.id } })
    console.log(`  ✓ Cleaned up all test artifacts cleanly\n`)

  } catch (err: any) {
    console.error(`  ✗ Extended Agent CRM Test Failed:`, err)
    passed = false
    // Attempt cleanup if createdAgentId exists
    if (createdAgentId) {
      await db.agent.deleteMany({ where: { id: createdAgentId } }).catch(() => {})
    }
  }

  return passed
}

if (require.main === module) {
  runExtendedAgentCrmTests().then((ok) => process.exit(ok ? 0 : 1))
}

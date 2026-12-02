import assert from 'assert'
import { NextRequest } from 'next/server'
import { db } from '../../src/lib/db'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { POST as submitEnquiry } from '../../src/app/api/enquiries/route'

export async function runLeadsPhase2Tests(): Promise<boolean> {
  await enforceTestSafety('Leads Phase 2 Test Suite')
  const reporter = new SuiteReporter('LEADS CRM PHASE 2: CAPTURE & DEDUPLICATION ENGINE')

  const PROP_SLUG_1 = 'test-leads-p2-villa-1'
  const PROP_SLUG_2 = 'test-leads-p2-penthouse-2'
  const TEST_EMAIL_1 = 'alice.buyer.p2@apexpacific.test'
  const TEST_EMAIL_ALT = 'alice.secondary.p2@apexpacific.test'
  const TEST_EMAIL_CONTACT = 'bob.contact.p2@apexpacific.test'
  const TEST_EMAIL_AGENT = 'charlie.mandate.p2@apexpacific.test'
  const TEST_PHONE_1 = '+971507778899'

  async function cleanup() {
    const testEmails = [TEST_EMAIL_1, TEST_EMAIL_ALT, TEST_EMAIL_CONTACT, TEST_EMAIL_AGENT]
    await db.enquiry.deleteMany({
      where: { email: { in: testEmails, mode: 'insensitive' } },
    })
    await db.lead.deleteMany({
      where: {
        OR: [
          { email: { in: testEmails, mode: 'insensitive' } },
          { phone: TEST_PHONE_1 },
        ],
      },
    })
    await db.property.deleteMany({
      where: { slug: { in: [PROP_SLUG_1, PROP_SLUG_2] } },
    })
  }

  await cleanup()

  let prop1Id = ''
  let prop2Id = ''
  let createdLeadId = ''

  try {
    await reporter.runTest('Setup: Create test properties for property interest capture', async () => {
      const p1 = await db.property.create({
        data: { slug: PROP_SLUG_1, name: 'Phase 2 Test Villa', cityName: 'Dubai', isPublished: true, isDraft: false },
      })
      const p2 = await db.property.create({
        data: { slug: PROP_SLUG_2, name: 'Phase 2 Test Penthouse', cityName: 'Abu Dhabi', isPublished: true, isDraft: false },
      })
      prop1Id = p1.id
      prop2Id = p2.id
    })

    await reporter.runTest('New Lead creation from property interest enquiry (POST /api/enquiries)', async () => {
      const req = new NextRequest('http://localhost:3000/api/enquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.30.1' },
        body: JSON.stringify({
          name: 'Alice Buyer',
          email: TEST_EMAIL_1,
          phone: '+971 50-777 8899',
          country: 'UAE',
          propertyId: prop1Id,
          source: 'PROJECT_SHOWCASE',
          service: 'Luxury Villas',
          message: 'Interested in scheduling a private viewing.',
          consent: true,
        }),
      })
      const res = await submitEnquiry(req)
      assert.strictEqual(res.status, 200)

      const lead = await db.lead.findFirst({
        where: { email: TEST_EMAIL_1 },
        include: { propertyInterests: true, enquiries: true },
      })
      assert(lead, 'Lead must be created for buyer property interest')
      createdLeadId = lead.id
      assert(/^LEAD-[A-Z0-9]{8}$/.test(lead.leadRef))
      assert.strictEqual(lead.status, 'NEW')
      assert.strictEqual(lead.source, 'PROPERTY_INTEREST')
      assert.strictEqual(lead.phone, TEST_PHONE_1)
      assert.strictEqual(lead.propertyInterests.length, 1)
      assert.strictEqual(lead.propertyInterests[0].propertyId, prop1Id)
      assert.strictEqual(lead.enquiries.length, 1)
      assert.strictEqual(lead.enquiries[0].messageStatus, 'NEW_INTEREST')
    })

    await reporter.runTest('Deduplication on repeat email (case-insensitive) + multi-property interest', async () => {
      const req = new NextRequest('http://localhost:3000/api/enquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.30.2' },
        body: JSON.stringify({
          name: 'Alice Buyer',
          email: TEST_EMAIL_1.toUpperCase(),
          phone: '+971507778899',
          propertyId: prop2Id,
          source: 'PROJECT_SHOWCASE',
          message: 'Also interested in the Abu Dhabi penthouse.',
          consent: true,
        }),
      })
      const res = await submitEnquiry(req)
      assert.strictEqual(res.status, 200)

      const matchingLeads = await db.lead.findMany({ where: { email: TEST_EMAIL_1 } })
      assert.strictEqual(matchingLeads.length, 1, 'Repeat email must not create a duplicate Lead')

      const hydrated = await db.lead.findUniqueOrThrow({
        where: { id: createdLeadId },
        include: { propertyInterests: true, enquiries: true },
      })
      assert.strictEqual(hydrated.propertyInterests.length, 2, 'Lead must link both interested properties')
      assert.strictEqual(hydrated.enquiries.length, 2, 'Lead must link both enquiries')
    })

    await reporter.runTest('Deduplication on repeat normalized phone with different email', async () => {
      const req = new NextRequest('http://localhost:3000/api/enquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.30.3' },
        body: JSON.stringify({
          name: 'Alice Buyer',
          email: TEST_EMAIL_ALT,
          phone: '+971 50 777 8899',
          message: 'Following up from my secondary email.',
          consent: true,
        }),
      })
      const res = await submitEnquiry(req)
      assert.strictEqual(res.status, 200)

      const altLead = await db.lead.findFirst({ where: { email: TEST_EMAIL_ALT } })
      assert.strictEqual(altLead, null, 'Phone match must attach to existing Lead instead of creating a new one')

      const enquiry = await db.enquiry.findFirst({ where: { email: TEST_EMAIL_ALT } })
      assert(enquiry, 'Enquiry must still be saved')
      assert.strictEqual(enquiry.leadId, createdLeadId, 'Enquiry must link to existing Lead via phone match')
    })

    await reporter.runTest('General contact enquiry creates Lead with WEBSITE_CONTACT source', async () => {
      const req = new NextRequest('http://localhost:3000/api/enquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.30.4' },
        body: JSON.stringify({
          name: 'Bob Contact',
          email: TEST_EMAIL_CONTACT,
          phone: '+971502223344',
          source: 'WEBSITE_CONTACT',
          message: 'Looking for investment opportunities in Dubai.',
          consent: true,
        }),
      })
      const res = await submitEnquiry(req)
      assert.strictEqual(res.status, 200)

      const lead = await db.lead.findFirst({ where: { email: TEST_EMAIL_CONTACT } })
      assert(lead, 'Lead must be created for general contact enquiry')
      assert.strictEqual(lead.source, 'WEBSITE_CONTACT')
    })

    await reporter.runTest('Agent listing mandate isolation: does NOT create buyer Lead', async () => {
      const req = new NextRequest('http://localhost:3000/api/enquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.20.30.5' },
        body: JSON.stringify({
          name: 'Charlie Owner',
          email: TEST_EMAIL_AGENT,
          phone: '+971503334455',
          subject: 'Private Mandate: List Property with Apex Pacific Holdings',
          message: 'Private Property Listing Mandate inquiry submitted by Charlie Owner. Owner wishes to list/market premier real estate through Apex Pacific Holdings.',
          source: 'WEBSITE_PRIVATE_MANDATE',
          consent: true,
        }),
      })
      const res = await submitEnquiry(req)
      assert.strictEqual(res.status, 200)

      const enquiry = await db.enquiry.findFirst({ where: { email: TEST_EMAIL_AGENT } })
      assert(enquiry, 'Agent mandate enquiry must still be saved in Enquiry')
      assert.strictEqual(enquiry.leadId, null, 'Agent listing mandate must NOT link to a buyer Lead')

      const lead = await db.lead.findFirst({ where: { email: TEST_EMAIL_AGENT } })
      assert.strictEqual(lead, null, 'Agent listing mandate must NOT create a buyer Lead')
    })
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runLeadsPhase2Tests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

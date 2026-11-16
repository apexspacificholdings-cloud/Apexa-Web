import { NextRequest } from 'next/server'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { POST as submitEnquiry } from '../../src/app/api/enquiries/route'
import { db } from '../../src/lib/db'

export async function runClientEnquiriesTests(): Promise<boolean> {
  await enforceTestSafety('Client Enquiries Suite')
  const reporter = new SuiteReporter('CLIENT-FACING: ENQUIRIES & CONTACT')

  let createdEnquiryRef: string | null = null

  await reporter.runTest('Validation: Rejection of invalid email format (400)', async () => {
    const req = new NextRequest('http://localhost:3000/api/enquiries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Client',
        email: 'invalid-email-address',
        phone: '+971501234567',
        message: 'Interested in Sky Residences',
        consent: true,
      }),
    })
    const res = await submitEnquiry(req)
    if (res.status !== 400) {
      throw new Error(`Expected HTTP 400 Bad Request, got ${res.status}`)
    }
  })

  await reporter.runTest('Validation: Rejection of missing phone number (400)', async () => {
    const req = new NextRequest('http://localhost:3000/api/enquiries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Client',
        email: 'client@example.com',
        phone: 'invalid-phone',
        message: 'Interested in Sky Residences',
        consent: true,
      }),
    })
    const res = await submitEnquiry(req)
    if (res.status !== 400) {
      throw new Error(`Expected HTTP 400 Bad Request, got ${res.status}`)
    }
  })

  await reporter.runTest('Submission: Valid enquiry creates database record (200/201)', async () => {
    const req = new NextRequest('http://localhost:3000/api/enquiries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Automated User',
        email: 'automated-test@apexpacificholdings.com',
        phone: '+971509998877',
        service: 'Luxury Villas',
        message: '[TEST] Automated suite enquiry verification',
        consent: true,
      }),
    })
    const res = await submitEnquiry(req)
    if (res.status !== 200 && res.status !== 201) {
      const err = await res.json().catch(() => ({}))
      throw new Error(`Failed to submit enquiry: HTTP ${res.status} - ${err.error || 'Unknown'}`)
    }
    const data = await res.json()
    createdEnquiryRef = data.enquiryRef || data.ref
  })

  // Cleanup test enquiry from database
  if (createdEnquiryRef) {
    await db.enquiry.deleteMany({
      where: { email: 'automated-test@apexpacificholdings.com' },
    }).catch(() => {})
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runClientEnquiriesTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

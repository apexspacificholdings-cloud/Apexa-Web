import { NextRequest } from 'next/server'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'

// Handlers
import { GET as getEnquiries } from '../../src/app/api/admin/enquiries/route'
import { GET as getUsers } from '../../src/app/api/admin/users/route'
import { GET as getRoles } from '../../src/app/api/admin/roles/route'
import { GET as getMe } from '../../src/app/api/admin/auth/me/route'

export async function runOperationsTests(): Promise<boolean> {
  await enforceTestSafety('Admin Operations Suite')
  const session = await getTestAdminSession()
  const reporter = new SuiteReporter('ADMIN PANEL: OPERATIONS MODULE')

  await reporter.runTest('GET /api/admin/enquiries (Messages & customer inquiries)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/enquiries?page=1&limit=20', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getEnquiries(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!data.enquiries || !Array.isArray(data.enquiries)) {
      throw new Error('Expected enquiries array in response')
    }
  })

  await reporter.runTest('GET /api/admin/users (Team management & staff accounts)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/users', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getUsers(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('Expected non-empty list of users')
    }
  })

  await reporter.runTest('GET /api/admin/roles (RBAC roles & permission matrix)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/roles', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getRoles(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('Expected non-empty list of roles')
    }
  })

  await reporter.runTest('GET /api/admin/auth/me (Account profile & live session)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/auth/me', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getMe(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!data.id || !data.email) {
      throw new Error('Current user profile missing id or email')
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runOperationsTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

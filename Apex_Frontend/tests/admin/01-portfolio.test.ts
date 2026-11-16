import { NextRequest } from 'next/server'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'
import { db } from '../../src/lib/db'

// Handlers
import { GET as getDashboardAnalytics } from '../../src/app/api/admin/analytics/dashboard/route'
import { GET as getProjects, POST as createProject } from '../../src/app/api/admin/projects/route'
import { GET as getProperties } from '../../src/app/api/admin/properties/route'
import { GET as getDeals } from '../../src/app/api/admin/deals/route'
import { POST as archiveProject } from '../../src/app/api/admin/projects/[id]/archive/route'

export async function runPortfolioTests(): Promise<boolean> {
  await enforceTestSafety('Admin Portfolio Suite')
  const session = await getTestAdminSession()
  const reporter = new SuiteReporter('ADMIN PANEL: PORTFOLIO MODULE')

  let createdProjectId: string | null = null

  await reporter.runTest('Security: Rejection of unauthenticated request (401)', async () => {
    const unauthReq = new NextRequest('http://localhost:3000/api/admin/projects')
    const res = await getProjects(unauthReq)
    if (res.status !== 401) {
      throw new Error(`Expected HTTP 401 Unauthorized, got HTTP ${res.status}`)
    }
  })

  await reporter.runTest('GET /api/admin/analytics/dashboard (Executive stats)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/analytics/dashboard?range=30d', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getDashboardAnalytics(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (typeof data.totalProjects !== 'number' || typeof data.spacesInRoundCount !== 'number') {
      throw new Error('Dashboard response missing required metrics (totalProjects, spacesInRoundCount)')
    }
  })

  await reporter.runTest('GET /api/admin/projects (List projects with filters)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/projects?status=all', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getProjects(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!Array.isArray(data)) {
      throw new Error('Expected array of projects in response')
    }
  })

  await reporter.runTest('GET /api/admin/properties (List properties inventory)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/properties', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getProperties(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!Array.isArray(data)) {
      throw new Error('Expected array of properties in response')
    }
  })

  await reporter.runTest('GET /api/admin/deals (Completed & pending deals pipeline)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/deals', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getDeals(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  await reporter.runTest('POST /api/admin/projects (Create draft test project)', async () => {
    const country = await db.country.findFirst()
    if (!country) throw new Error('No country found in test DB to associate project')

    const newProjectPayload = {
      name: '[TEST] Automated Suite Penthouse',
      slug: `test-suite-penthouse-${Date.now()}`,
      countryId: country.id,
      cityName: 'Dubai Marina',
      askingPriceNumeric: 5500000,
      askingCurrency: 'AED',
      isPOA: false,
      bedroomsCount: 4,
      bathroomsCount: 4,
      areaNumeric: 5200,
      areaUnit: 'SQFT',
      description: 'Automated test suite verification project',
      isPublished: false,
    }

    const req = new NextRequest('http://localhost:3000/api/admin/projects', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: session.cookieHeader,
      },
      body: JSON.stringify(newProjectPayload),
    })

    const res = await createProject(req)
    if (res.status !== 201 && res.status !== 200) {
      const err = await res.json().catch(() => ({}))
      throw new Error(`Failed to create project: HTTP ${res.status} - ${err.error || 'Unknown'}`)
    }
    const data = await res.json()
    createdProjectId = data.id
    if (!createdProjectId) {
      throw new Error('Project created but no ID returned')
    }
  })

  await reporter.runTest('POST /api/admin/projects/:id/archive (Archive test project)', async () => {
    if (!createdProjectId) throw new Error('No test project ID to archive')

    const req = new NextRequest(`http://localhost:3000/api/admin/projects/${createdProjectId}/archive`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: session.cookieHeader,
      },
      body: JSON.stringify({ reason: 'Automated test lifecycle cleanup' }),
    })

    const res = await archiveProject(req, { params: Promise.resolve({ id: createdProjectId }) })
    if (res.status !== 200) {
      const err = await res.json().catch(() => ({}))
      throw new Error(`Failed to archive project: HTTP ${res.status} - ${err.error || 'Unknown'}`)
    }
  })

  // Cleanup test entity from database
  if (createdProjectId) {
    await db.property.delete({ where: { id: createdProjectId } }).catch(() => {})
  }

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPortfolioTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

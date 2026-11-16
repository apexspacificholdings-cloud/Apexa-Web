import { NextRequest } from 'next/server'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { getTestAdminSession } from '../helpers/auth'

// Handlers
import { GET as getHomepageCms } from '../../src/app/api/admin/homepage/route'
import { GET as getOneTeamCms } from '../../src/app/api/admin/one-team/route'
import { GET as getCollectionMedia } from '../../src/app/api/admin/collection-media/route'
import { GET as getCountries } from '../../src/app/api/admin/countries/route'
import { GET as getServices } from '../../src/app/api/admin/services/route'
import { GET as getSpacesInRound } from '../../src/app/api/public/space-in-round/route'
import { GET as getMediaLibrary } from '../../src/app/api/admin/media/route'
import { POST as presignMediaUpload } from '../../src/app/api/admin/media/presign/route'

export async function runCmsTests(): Promise<boolean> {
  await enforceTestSafety('Admin Website CMS Suite')
  const session = await getTestAdminSession()
  const reporter = new SuiteReporter('ADMIN PANEL: WEBSITE CMS MODULE')

  await reporter.runTest('GET /api/admin/homepage (Homepage CMS configuration)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/homepage', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getHomepageCms(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  await reporter.runTest('GET /api/admin/one-team (One Team, End-to-End cards)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/one-team', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getOneTeamCms(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  await reporter.runTest('GET /api/admin/collection-media (Collection Portals & Covers)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/collection-media', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getCollectionMedia(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  await reporter.runTest('GET /api/admin/countries (Destination Countries directory)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/countries', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getCountries(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('Expected non-empty list of countries')
    }
  })

  await reporter.runTest('GET /api/admin/services (Services & sectors list)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/services', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getServices(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  await reporter.runTest('GET /api/public/space-in-round (Spaces in the Round 3D list)', async () => {
    const req = new NextRequest('http://localhost:3000/api/public/space-in-round')
    const res = await (getSpacesInRound as any)(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  await reporter.runTest('GET /api/admin/media (Media Library synced assets)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/media', {
      headers: { cookie: session.cookieHeader },
    })
    const res = await getMediaLibrary(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  await reporter.runTest('POST /api/admin/media/presign (Cloudflare R2 Direct Upload URL)', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/media/presign', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: session.cookieHeader,
      },
      body: JSON.stringify({
        filename: 'test-architectural-shot.jpg',
        contentType: 'image/jpeg',
        size: 204800,
        category: 'properties',
      }),
    })
    const res = await presignMediaUpload(req)
    if (res.status !== 200) {
      const err = await res.json().catch(() => ({}))
      throw new Error(`Failed to generate presigned URL: HTTP ${res.status} - ${err.error || 'Unknown'}`)
    }
    const data = await res.json()
    if (!data.uploadUrl || !data.key) {
      throw new Error('Presigned response missing uploadUrl or key')
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runCmsTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

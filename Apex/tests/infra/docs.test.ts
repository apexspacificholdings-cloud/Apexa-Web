import { NextRequest } from 'next/server'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { GET as getOpenApi } from '../../src/app/api/openapi/route'
import { GET as getDocs } from '../../src/app/docs/route'

export async function runDocsTests(): Promise<boolean> {
  await enforceTestSafety('OpenAPI & Scalar Documentation Suite')
  const reporter = new SuiteReporter('DOCUMENTATION: OPENAPI & SCALAR API REFERENCE')

  await reporter.runTest('GET /api/openapi (Generate valid OpenAPI 3.1.0 spec)', async () => {
    const req = new NextRequest('http://localhost:3000/api/openapi')
    const res = await getOpenApi(req)
    if (res.status !== 200) {
      const err = await res.json().catch(() => ({}))
      throw new Error(`Expected HTTP 200, got ${res.status}: ${JSON.stringify(err)}`)
    }
    const spec = await res.json()
    if (spec.openapi !== '3.1.0') {
      throw new Error(`Expected OpenAPI 3.1.0, got ${spec.openapi}`)
    }
    if (!spec.paths || Object.keys(spec.paths).length === 0) {
      throw new Error('OpenAPI specification has no paths')
    }
    if (!spec.tags || spec.tags.length === 0) {
      throw new Error('OpenAPI specification has no business tags')
    }
  })

  await reporter.runTest('GET /docs (Scalar API Reference interface HTML)', async () => {
    const req = new NextRequest('http://localhost:3000/docs')
    const res = await getDocs(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const text = await res.text()
    if (!text.includes('scalar') && !text.includes('api-reference')) {
      throw new Error('HTML response does not contain Scalar API Reference assets')
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runDocsTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

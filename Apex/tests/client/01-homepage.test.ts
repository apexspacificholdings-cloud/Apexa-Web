import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { GET as getPublicHomepage } from '../../src/app/api/public/homepage/route'

export async function runClientHomepageTests(): Promise<boolean> {
  await enforceTestSafety('Client Homepage Suite')
  const reporter = new SuiteReporter('CLIENT-FACING: HOMEPAGE API')

  await reporter.runTest('GET /api/public/homepage (Fetch full landing payload)', async () => {
    const res = await getPublicHomepage()
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!data.services || !Array.isArray(data.services)) {
      throw new Error('Homepage response missing services array')
    }
    if (!data.countries || !Array.isArray(data.countries)) {
      throw new Error('Homepage response missing countries array')
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runClientHomepageTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

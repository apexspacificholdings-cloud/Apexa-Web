import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { GET as getPublicServices } from '../../src/app/api/public/services/route'

export async function runClientServicesTests(): Promise<boolean> {
  await enforceTestSafety('Client Services Suite')
  const reporter = new SuiteReporter('CLIENT-FACING: SERVICES DIRECTORY')

  await reporter.runTest('GET /api/public/services (Public services & sectors)', async () => {
    const res = await getPublicServices()
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('Expected array of services in response')
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runClientServicesTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { GET } from '../../src/app/api/health/route'

export async function runHealthCheckTests(): Promise<boolean> {
  await enforceTestSafety('Health API Suite')
  const reporter = new SuiteReporter('INFRASTRUCTURE: HEALTH PROBE API')

  await reporter.runTest('GET /api/health (Should return healthy and 200 OK)', async () => {
    const res = await GET()
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (data.status !== 'healthy') {
      throw new Error(`Expected health status 'healthy', got '${data.status}'`)
    }
    if (data.checks?.database?.status !== 'CONNECTED') {
      throw new Error(`Database check failed: ${data.checks?.database?.error || 'Not connected'}`)
    }
    if (data.checks?.r2Storage?.status !== 'CONNECTED') {
      throw new Error(`R2 storage check failed: ${data.checks?.r2Storage?.error || 'Not connected'}`)
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runHealthCheckTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

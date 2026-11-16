import { NextRequest } from 'next/server'
import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { GET as getCollectionCountries } from '../../src/app/api/public/collection-countries/route'
import { GET as getPublicProperties } from '../../src/app/api/public/properties/route'

export async function runClientPortfolioTests(): Promise<boolean> {
  await enforceTestSafety('Client Portfolio Suite')
  const reporter = new SuiteReporter('CLIENT-FACING: PORTFOLIO & DESTINATIONS')

  await reporter.runTest('GET /api/public/collection-countries (Destinations with properties count)', async () => {
    const res = await getCollectionCountries()
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
    const data = await res.json()
    if (!Array.isArray(data)) {
      throw new Error('Expected array of collection countries')
    }
  })

  await reporter.runTest('GET /api/public/properties (Public catalog filtering)', async () => {
    const req = new NextRequest('http://localhost:3000/api/public/properties?limit=10')
    const res = await (getPublicProperties as any)(req)
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200, got ${res.status}`)
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runClientPortfolioTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

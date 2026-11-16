import { enforceTestSafety } from '../helpers/safety-guard'
import { isDirectExecution } from '../helpers/reporter'
import { runClientHomepageTests } from './01-homepage.test'
import { runClientPortfolioTests } from './02-portfolio.test'
import { runClientServicesTests } from './03-services.test'
import { runClientEnquiriesTests } from './04-enquiries.test'

export async function runAllClientTests(): Promise<boolean> {
  await enforceTestSafety('All Client-Facing Tests')
  console.log('\n\x1b[36m\x1b[1m=== EXECUTING CLIENT-FACING TEST SUITE ===\x1b[0m')
  const ok1 = await runClientHomepageTests()
  const ok2 = await runClientPortfolioTests()
  const ok3 = await runClientServicesTests()
  const ok4 = await runClientEnquiriesTests()
  return ok1 && ok2 && ok3 && ok4
}

if (isDirectExecution(import.meta.url)) {
  runAllClientTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

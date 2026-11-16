import { enforceTestSafety } from '../helpers/safety-guard'
import { isDirectExecution } from '../helpers/reporter'
import { runPortfolioTests } from './01-portfolio.test'
import { runCmsTests } from './02-cms.test'
import { runOperationsTests } from './03-operations.test'

export async function runAllAdminTests(): Promise<boolean> {
  await enforceTestSafety('All Admin Tests')
  console.log('\n\x1b[34m\x1b[1m=== EXECUTING COMPLETE ADMIN PANEL SUITE (PORTFOLIO → CMS → OPERATIONS) ===\x1b[0m')
  const ok1 = await runPortfolioTests()
  const ok2 = await runCmsTests()
  const ok3 = await runOperationsTests()
  return ok1 && ok2 && ok3
}

if (isDirectExecution(import.meta.url)) {
  runAllAdminTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

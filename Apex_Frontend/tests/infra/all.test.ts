import { enforceTestSafety } from '../helpers/safety-guard'
import { isDirectExecution } from '../helpers/reporter'
import { runDbIntegrityTests } from './db-integrity.test'
import { runR2StorageTests } from './r2-storage.test'
import { runHealthCheckTests } from './health.test'
import { runDocsTests } from './docs.test'

export async function runAllInfraTests(): Promise<boolean> {
  await enforceTestSafety('All Infrastructure Tests')
  console.log('\n\x1b[35m\x1b[1m=== EXECUTING INFRASTRUCTURE TEST SUITE ===\x1b[0m')
  const ok1 = await runDbIntegrityTests()
  const ok2 = await runR2StorageTests()
  const ok3 = await runHealthCheckTests()
  const ok4 = await runDocsTests()
  return ok1 && ok2 && ok3 && ok4
}

if (isDirectExecution(import.meta.url)) {
  runAllInfraTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

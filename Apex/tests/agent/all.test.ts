import { enforceTestSafety } from '../helpers/safety-guard'
import { runAgentSchemaAndIdTests } from './01-schema-and-id.test'
import { runAdminAgentCreationTests } from './02-admin-agent-creation.test'

async function runAllAgentTests() {
  await enforceTestSafety('Agent CRM Master Test Suite')

  console.log(`
\x1b[36m\x1b[1m========================================================================\x1b[0m
\x1b[36m\x1b[1m               APEX AGENT CRM MASTER VERIFICATION SUITE                 \x1b[0m
\x1b[36m\x1b[1m========================================================================\x1b[0m
`)

  let allPassed = true

  // Phase 1: Schema & Unique ID Engine
  const phase1Passed = await runAgentSchemaAndIdTests()
  if (!phase1Passed) allPassed = false

  // Phase 2: Admin Creation & Inquiry Conversion
  const phase2Passed = await runAdminAgentCreationTests()
  if (!phase2Passed) allPassed = false

  console.log(`
\x1b[36m\x1b[1m========================================================================\x1b[0m
\x1b[1m  FINAL STATUS: ${allPassed ? '\x1b[32mALL AGENT SUITES PASSED' : '\x1b[31mSOME AGENT SUITES FAILED'}\x1b[0m
\x1b[36m\x1b[1m========================================================================\x1b[0m
`)

  process.exit(allPassed ? 0 : 1)
}

runAllAgentTests().catch((err) => {
  console.error(err)
  process.exit(1)
})

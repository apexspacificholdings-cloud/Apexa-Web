import { enforceTestSafety } from './helpers/safety-guard'
import { runAllInfraTests } from './infra/all.test'
import { runAllAdminTests } from './admin/all.test'
import { runAllClientTests } from './client/all.test'

async function runMasterSuite() {
  console.log(`
\x1b[36m\x1b[1m┌────────────────────────────────────────────────────────────────────────┐
│               APEX PACIFIC HOLDINGS — COMPLETE TEST SUITE              │
│               LOCAL DISPOSABLE TEST ENVIRONMENT ONLY                   │
└────────────────────────────────────────────────────────────────────────┘\x1b[0m`)

  const safety = await enforceTestSafety('Master Test Suite')
  console.log(`  \x1b[32m\x1b[1m[SAFETY VERIFIED]\x1b[0m Active Test Database: \x1b[36m\x1b[1m${safety.databaseName}\x1b[0m\n`)

  const start = performance.now()

  // 1. Infrastructure Tests
  const infraPassed = await runAllInfraTests()

  // 2. Admin Panel Tests (Portfolio -> CMS -> Operations)
  const adminPassed = await runAllAdminTests()

  // 3. Client Facing Tests (Homepage -> Portfolio -> Services -> Enquiries)
  const clientPassed = await runAllClientTests()

  const totalTime = Math.round(performance.now() - start)
  const allPassed = infraPassed && adminPassed && clientPassed

  console.log(`
\x1b[1m========================================================================\x1b[0m
  \x1b[1mMASTER TEST RUN RESULTS\x1b[0m
  Infrastructure Suite : ${infraPassed ? '\x1b[32m✓ PASSED\x1b[0m' : '\x1b[31m✗ FAILED\x1b[0m'}
  Admin Panel Suite    : ${adminPassed ? '\x1b[32m✓ PASSED\x1b[0m' : '\x1b[31m✗ FAILED\x1b[0m'}
  Client Facing Suite  : ${clientPassed ? '\x1b[32m✓ PASSED\x1b[0m' : '\x1b[31m✗ FAILED\x1b[0m'}
  Total Execution Time : ${totalTime}ms
  Overall Status       : ${allPassed ? '\x1b[32m\x1b[1m✓ ALL SUITES PASSED (100% HEALTHY)\x1b[0m' : '\x1b[31m\x1b[1m✗ SOME SUITES FAILED\x1b[0m'}
\x1b[1m========================================================================\x1b[0m
`)

  process.exit(allPassed ? 0 : 1)
}

runMasterSuite().catch((err) => {
  console.error('\x1b[31m[FATAL TEST RUNNER ERROR]\x1b[0m', err)
  process.exit(1)
})

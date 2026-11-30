import { enforceTestSafety } from '../helpers/safety-guard'
import { runAgentSchemaAndIdTests } from './01-schema-and-id.test'
import { runAdminAgentCreationTests } from './02-admin-agent-creation.test'
import { runAgentAuthAndKycTests } from './03-agent-auth-and-kyc.test'
import { runAgentDashboardIsolationTests } from './04-agent-dashboard-isolation.test'
import { runPropertySubmissionAndMathTests } from './05-property-submission-and-math.test'
import { runAdminApprovalGateTests } from './06-admin-approval-gate.test'
import { runExtendedAgentCrmTests } from './07-extended-agent-crm.test'
import { runAttachRequestAndGateTests } from './08-attach-request-and-gate.test'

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

  // Phase 3: Agent Authentication & KYC Verification Gate
  const phase3Passed = await runAgentAuthAndKycTests()
  if (!phase3Passed) allPassed = false

  // Phase 4: Agent Dashboard & Strict Data Isolation
  const phase4Passed = await runAgentDashboardIsolationTests()
  if (!phase4Passed) allPassed = false

  // Phase 5: Multi-Step Property Submission Wizard & Financial Math
  const phase5Passed = await runPropertySubmissionAndMathTests()
  if (!phase5Passed) allPassed = false

  // Phase 6: Admin Review Gate & Due Diligence Audit
  const phase6Passed = await runAdminApprovalGateTests()
  if (!phase6Passed) allPassed = false

  // Phase 7: Extended Agent CRM Features (Profile, Reset, Documents, Support, Commissions)
  const phase7Passed = await runExtendedAgentCrmTests()
  if (!phase7Passed) allPassed = false

  // Phase 8: Document Audit, Attach Request & Verification Gate
  const phase8Passed = await runAttachRequestAndGateTests()
  if (!phase8Passed) allPassed = false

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

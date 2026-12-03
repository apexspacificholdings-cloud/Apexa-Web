import { enforceTestSafety } from '../helpers/safety-guard'
import { runLeadsPhase1Tests } from './01-schema-and-rbac.test'
import { runLeadsPhase2Tests } from './02-enquiry-capture-and-dedup.test'
import { runLeadsPhase3Tests } from './03-leads-and-followups-api.test'
import { runLeadsPhase4Tests } from './04-lead-messages-inbox.test'
import { runLeadsPhase5Tests } from './05-close-deal-and-reports.test'
import { runLeadsPhase6UiAndE2eTests } from './06-ui-and-close-deal-e2e.test'
import { runLeadsAgentAssignmentTests } from './07-agent-lead-assignment.test'
import { runAgentCrmPhase1Tests } from './08-agent-crm-schema-and-status.test'
import { runAgentCrmPhase2Tests } from './09-agent-lead-actions-api.test'
import { runAgentCrmPhase3Tests } from './10-agent-recommendations-and-deal-submission.test'
import { runAgentCrmEnhancementsTests } from './11-agent-crm-enhancements.test'

async function runAllLeadsTests() {
  await enforceTestSafety('Leads CRM Master Test Suite')

  console.log(`
\x1b[36m\x1b[1m========================================================================\x1b[0m
\x1b[36m\x1b[1m               APEX LEADS CRM MASTER VERIFICATION SUITE                 \x1b[0m
\x1b[36m\x1b[1m========================================================================\x1b[0m
`)

  let allPassed = true

  const p1 = await runLeadsPhase1Tests()
  if (!p1) allPassed = false

  const p2 = await runLeadsPhase2Tests()
  if (!p2) allPassed = false

  const p3 = await runLeadsPhase3Tests()
  if (!p3) allPassed = false

  const p4 = await runLeadsPhase4Tests()
  if (!p4) allPassed = false

  const p5 = await runLeadsPhase5Tests()
  if (!p5) allPassed = false

  const p6 = await runLeadsPhase6UiAndE2eTests()
  if (!p6) allPassed = false

  const p7 = await runLeadsAgentAssignmentTests()
  if (!p7) allPassed = false

  const p8 = await runAgentCrmPhase1Tests()
  if (!p8) allPassed = false

  const p9 = await runAgentCrmPhase2Tests()
  if (!p9) allPassed = false

  const p10 = await runAgentCrmPhase3Tests()
  if (!p10) allPassed = false

  const p11 = await runAgentCrmEnhancementsTests()
  if (!p11) allPassed = false

  console.log(`
\x1b[36m\x1b[1m========================================================================\x1b[0m
\x1b[1m  FINAL STATUS: ${allPassed ? '\x1b[32mALL LEADS CRM SUITES PASSED' : '\x1b[31mSOME LEADS CRM SUITES FAILED'}\x1b[0m
\x1b[36m\x1b[1m========================================================================\x1b[0m
`)

  process.exit(allPassed ? 0 : 1)
}

runAllLeadsTests().catch((err) => {
  console.error(err)
  process.exit(1)
})

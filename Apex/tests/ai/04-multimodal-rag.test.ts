import assert from 'assert'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  assertAttachmentOwnership,
  formatAttachmentHistoryNote,
} from '../../src/lib/ai/ragEngine'
import { AI_TASKS } from '../../src/lib/ai/observability'

export async function runPhase4MultimodalRagTests(): Promise<boolean> {
  const reporter = new SuiteReporter('AI PHASE 4: ATTACHMENT OWNERSHIP, MEMORY NOTES & AUDIT TASKS')

  const futureExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const pastExpiry = new Date(Date.now() - 60 * 1000)

  const validAgentAttachment = {
    ownerRole: 'AGENT',
    ownerId: 'agt_1',
    scope: 'AGENT',
    r2Key: 'ai-verified/AGENT/AGENT/agt_1/att_1.png',
    status: 'VERIFIED',
    expiresAt: futureExpiry,
  }

  await reporter.runTest('AI_TASKS includes canonical multimodal audit task names', async () => {
    assert.strictEqual(AI_TASKS.VISION_ATTACHMENT, 'vision_attachment')
    assert.strictEqual(AI_TASKS.KB_OCR_INGEST, 'kb_ocr_ingest')
    assert.strictEqual(AI_TASKS.PROPERTY_IMAGE_INDEX, 'property_image_index')
  })

  await reporter.runTest('assertAttachmentOwnership allows matching owner with VERIFIED or READY status', async () => {
    assertAttachmentOwnership(validAgentAttachment, {
      userRole: 'AGENT',
      userId: 'agt_1',
      scope: 'AGENT',
    })
    assertAttachmentOwnership(
      { ...validAgentAttachment, status: 'READY' },
      { userRole: 'AGENT', userId: 'agt_1', scope: 'AGENT' }
    )
  })

  await reporter.runTest('assertAttachmentOwnership blocks cross-agent and cross-scope access with 403', async () => {
    assert.throws(
      () =>
        assertAttachmentOwnership(validAgentAttachment, {
          userRole: 'AGENT',
          userId: 'agt_2',
          scope: 'AGENT',
        }),
      /do not own this attachment/
    )

    assert.throws(
      () =>
        assertAttachmentOwnership(validAgentAttachment, {
          userRole: 'ADMIN',
          userId: 'agt_1',
          scope: 'ADMIN',
        }),
      /do not own this attachment/
    )

    assert.throws(
      () =>
        assertAttachmentOwnership(validAgentAttachment, {
          userRole: 'AGENT',
          userId: null,
          scope: 'AGENT',
        }),
      /User identity required/
    )
  })

  await reporter.runTest('assertAttachmentOwnership rejects expired, unverified, and wrong-prefix keys', async () => {
    assert.throws(
      () =>
        assertAttachmentOwnership(
          { ...validAgentAttachment, expiresAt: pastExpiry },
          { userRole: 'AGENT', userId: 'agt_1', scope: 'AGENT' }
        ),
      /expired/
    )

    assert.throws(
      () =>
        assertAttachmentOwnership(
          { ...validAgentAttachment, status: 'EXPIRED' },
          { userRole: 'AGENT', userId: 'agt_1', scope: 'AGENT' }
        ),
      /expired/
    )

    assert.throws(
      () =>
        assertAttachmentOwnership(
          { ...validAgentAttachment, status: 'PENDING_UPLOAD', r2Key: null },
          { userRole: 'AGENT', userId: 'agt_1', scope: 'AGENT' }
        ),
      /must be verified/
    )

    assert.throws(
      () =>
        assertAttachmentOwnership(
          { ...validAgentAttachment, r2Key: 'ai-staging/AGENT/AGENT/agt_1/raw.png' },
          { userRole: 'AGENT', userId: 'agt_1', scope: 'AGENT' }
        ),
      /does not match your access scope/
    )
  })

  await reporter.runTest('formatAttachmentHistoryNote produces concise multi-turn memory context', async () => {
    const note = formatAttachmentHistoryNote([
      { fileName: 'dashboard.png', summary: 'Agent Dashboard showing Assigned Leads Overview (3 leads).' },
      { fileName: 'blank.txt', summary: null },
      { fileName: 'brochure.pdf', summary: '  Luxury Marina villa specs and pricing.  ' },
    ])

    assert.strictEqual(
      note,
      '[Previous attachment: dashboard.png — Agent Dashboard showing Assigned Leads Overview (3 leads).]\n[Previous attachment: brochure.pdf — Luxury Marina villa specs and pricing.]'
    )
    assert.strictEqual(formatAttachmentHistoryNote([]), '')
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPhase4MultimodalRagTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

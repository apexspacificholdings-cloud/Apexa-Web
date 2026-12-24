import assert from 'assert'
import sharp from 'sharp'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  assertKeyHasPrefix,
  buildKbSourceKey,
  buildStagingKey,
  buildVerifiedKey,
  createPresignedPrivateGetUrl,
  sanitizeAttachmentFileName,
} from '../../src/lib/ai/r2Attachments'
import {
  MAX_IMAGE_ATTACHMENT_BYTES,
  MAX_TEXT_ATTACHMENT_BYTES,
  validatePresignHint,
  validateUploadedBuffer,
} from '../../src/lib/ai/fileValidation'

export async function runPhase1AttachmentsTests(): Promise<boolean> {
  const reporter = new SuiteReporter('AI PHASE 1: R2 STAGING KEYS & STRICT FILE VALIDATION')

  await reporter.runTest('sanitizeAttachmentFileName strips traversal, slashes, and control chars', async () => {
    assert.strictEqual(sanitizeAttachmentFileName('../../etc/passwd'), 'passwd')
    assert.strictEqual(sanitizeAttachmentFileName('C:\\Windows\\system32\\cmd.exe'), 'cmd.exe')
    assert.strictEqual(sanitizeAttachmentFileName('my photo (1).png'), 'my-photo-1-.png')
    assert.strictEqual(sanitizeAttachmentFileName('\x00\x01...'), 'file')
  })

  await reporter.runTest('R2 key builders isolate staging, verified, and permanent KB prefixes', async () => {
    const staging = buildStagingKey({
      scope: 'AGENT',
      ownerRole: 'AGENT',
      ownerId: 'agt_1',
      uploadId: 'uuid-123',
    })
    assert.strictEqual(staging, 'ai-staging/AGENT/AGENT/agt_1/uuid-123')

    const verified = buildVerifiedKey({
      scope: 'AGENT',
      ownerRole: 'AGENT',
      ownerId: 'agt_1',
      attachmentId: 'att_1',
      ext: '.png',
    })
    assert.strictEqual(verified, 'ai-verified/AGENT/AGENT/agt_1/att_1.png')

    const kb = buildKbSourceKey({
      scope: 'ADMIN',
      documentId: 'doc_1',
      fileName: '../secret guide.pdf',
    })
    assert.strictEqual(kb, 'ai-kb/ADMIN/doc_1-secret-guide.pdf')
  })

  await reporter.runTest('assertKeyHasPrefix blocks traversal and cross-tenant keys', async () => {
    assertKeyHasPrefix('ai-staging/AGENT/AGENT/agt_1/abc', 'ai-staging/AGENT/AGENT/agt_1')
    assert.throws(() => assertKeyHasPrefix('ai-staging/AGENT/AGENT/agt_2/abc', 'ai-staging/AGENT/AGENT/agt_1'))
    assert.throws(() => assertKeyHasPrefix('ai-staging/../ai-kb/doc.pdf', 'ai-staging'))
    assert.throws(() => assertKeyHasPrefix('ai-staging\\AGENT\\x', 'ai-staging'))
  })

  await reporter.runTest('createPresignedPrivateGetUrl refuses staging keys', async () => {
    const prevAcct = process.env.R2_ACCOUNT_ID
    const prevKey = process.env.R2_ACCESS_KEY_ID
    const prevSecret = process.env.R2_SECRET_ACCESS_KEY
    process.env.R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || 'test_acct'
    process.env.R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || 'test_key'
    process.env.R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || 'test_secret'
    try {
      await assert.rejects(
        () => createPresignedPrivateGetUrl({ r2Key: 'ai-staging/AGENT/AGENT/agt_1/file.png' }),
        /Only verified private objects/
      )
    } finally {
      if (prevAcct === undefined) delete process.env.R2_ACCOUNT_ID
      else process.env.R2_ACCOUNT_ID = prevAcct
      if (prevKey === undefined) delete process.env.R2_ACCESS_KEY_ID
      else process.env.R2_ACCESS_KEY_ID = prevKey
      if (prevSecret === undefined) delete process.env.R2_SECRET_ACCESS_KEY
      else process.env.R2_SECRET_ACCESS_KEY = prevSecret
    }
  })

  await reporter.runTest('validatePresignHint enforces extensions and per-type limits', async () => {
    const imgHint = validatePresignHint({ fileName: 'view.png', sizeBytes: 1024 })
    assert.strictEqual(imgHint.category, 'IMAGE')
    assert.strictEqual(imgHint.maxBytes, MAX_IMAGE_ATTACHMENT_BYTES)

    assert.throws(() => validatePresignHint({ fileName: 'shell.exe', sizeBytes: 100 }))
    assert.throws(() => validatePresignHint({ fileName: 'vector.svg', sizeBytes: 100 }))
    assert.throws(() =>
      validatePresignHint({ fileName: 'huge.txt', sizeBytes: MAX_TEXT_ATTACHMENT_BYTES + 1 })
    )
    assert.throws(() => validatePresignHint({ fileName: 'empty.pdf', sizeBytes: 0 }))
  })

  await reporter.runTest('validateUploadedBuffer accepts real PNG image and computes SHA-256', async () => {
    const pngBuffer = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 20, g: 40, b: 80 } },
    })
      .png()
      .toBuffer()

    const result = await validateUploadedBuffer({ buffer: pngBuffer, fileName: 'sample.png' })
    assert.strictEqual(result.category, 'IMAGE')
    assert.strictEqual(result.detectedMime, 'image/png')
    assert.strictEqual(result.ext, '.png')
    assert.strictEqual(result.sha256.length, 64)
  })

  await reporter.runTest('validateUploadedBuffer rejects spoofed executable renamed to .png', async () => {
    const fakeExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]) // MZ header
    await assert.rejects(
      () => validateUploadedBuffer({ buffer: fakeExe, fileName: 'photo.png' }),
      /does not match an allowed format/
    )
  })

  await reporter.runTest('validateUploadedBuffer validates UTF-8 text and rejects binary/invalid UTF-8', async () => {
    const validMd = Buffer.from('# Apex Pacific\nLuxury properties in Dubai.', 'utf-8')
    const ok = await validateUploadedBuffer({ buffer: validMd, fileName: 'notes.md' })
    assert.strictEqual(ok.category, 'TEXT')
    assert.strictEqual(ok.detectedMime, 'text/markdown')

    const nullByteBuf = Buffer.from([0x41, 0x42, 0x00, 0x43])
    await assert.rejects(
      () => validateUploadedBuffer({ buffer: nullByteBuf, fileName: 'notes.txt' }),
      /Binary content/
    )

    const badUtf8 = Buffer.from([0xff, 0xfe, 0xfd])
    await assert.rejects(
      () => validateUploadedBuffer({ buffer: badUtf8, fileName: 'notes.txt' }),
      /valid UTF-8/
    )
  })

  await reporter.runTest('validateUploadedBuffer rejects fake PDF header disguised as .pdf', async () => {
    const fakePdf = Buffer.from('not really a pdf file at all')
    await assert.rejects(
      () => validateUploadedBuffer({ buffer: fakePdf, fileName: 'brochure.pdf' }),
      /does not match an allowed format/
    )
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPhase1AttachmentsTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

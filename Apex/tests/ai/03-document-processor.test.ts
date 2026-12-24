import assert from 'assert'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  extractDocumentText,
  isSparsePdfText,
  selectRelevantChunksForChat,
} from '../../src/lib/ai/documentProcessor'

export async function runPhase3DocumentProcessorTests(): Promise<boolean> {
  const reporter = new SuiteReporter('AI PHASE 3: DOCUMENT EXTRACTION, SPARSE PDF & CHAT CHUNKING')

  await reporter.runTest('isSparsePdfText detects scanned/empty PDFs vs normal text PDFs', async () => {
    assert.strictEqual(isSparsePdfText('', 1), true)
    assert.strictEqual(isSparsePdfText('   \n\t  ', 5), true)
    assert.strictEqual(isSparsePdfText('Page 1', 1), true) // 6 chars/page < 50
    assert.strictEqual(isSparsePdfText('A'.repeat(120), 3), true) // 40 chars/page < 50
    assert.strictEqual(isSparsePdfText('A'.repeat(200), 2), false) // 100 chars/page >= 50
    assert.strictEqual(isSparsePdfText('A'.repeat(60), null), false) // defaults to 1 page
  })

  await reporter.runTest('extractDocumentText extracts UTF-8 TXT and Markdown locally', async () => {
    const md = Buffer.from('# Commission Rules\r\nAdmin sets both Agent and Company commission.\r\n', 'utf-8')
    const result = await extractDocumentText({
      buffer: md,
      mimeType: 'text/markdown',
      fileName: 'commission.md',
    })
    assert.strictEqual(result.ingestionMode, 'TEXT_EXTRACTION')
    assert.strictEqual(result.ocrUsage, null)
    assert(result.text.includes('Admin sets both Agent and Company commission.'))
    assert(!result.text.includes('\r\n'), 'Should normalize CRLF to LF')
  })

  await reporter.runTest('extractDocumentText rejects empty text and unsupported formats', async () => {
    await assert.rejects(
      () =>
        extractDocumentText({
          buffer: Buffer.from('   \n  ', 'utf-8'),
          mimeType: 'text/plain',
          fileName: 'empty.txt',
        }),
      /no readable text/
    )

    await assert.rejects(
      () =>
        extractDocumentText({
          buffer: Buffer.from('hello'),
          mimeType: 'application/octet-stream',
          fileName: 'unknown.bin',
        }),
      /Unsupported document format/
    )
  })

  await reporter.runTest('selectRelevantChunksForChat returns full text when under limit', async () => {
    const shortDoc = 'Apex Pacific Holdings operates in Dubai, Georgia, Thailand, and Australia.'
    const res = await selectRelevantChunksForChat({
      text: shortDoc,
      query: 'Where does Apex operate?',
      maxTotalChars: 5000,
    })
    assert.strictEqual(res.truncated, false)
    assert.strictEqual(res.text, shortDoc)
    assert.strictEqual(res.totalChunks, 1)
  })

  await reporter.runTest('selectRelevantChunksForChat selects matching chunks and preserves reading order', async () => {
    const filler = (label: string) =>
      `Section ${label}. General luxury real estate market commentary about architecture, interior finishes, glass facades, gardens, and lifestyle amenities. `.repeat(15)

    const longDoc = [
      filler('Intro'),
      filler('Amenities'),
      'UNIQUE_COMMISSION_SECTION: Admin verifies documents first and then assigns Agent Commission and Company Commission percentages before publishing the listing.',
      filler('Location'),
      filler('Gallery'),
    ].join('\n\n')

    const res = await selectRelevantChunksForChat({
      text: longDoc,
      query: 'How does Admin assign Agent Commission?',
      maxTotalChars: 3000,
      chunkSize: 1000,
      chunkOverlap: 100,
    })

    assert.strictEqual(res.truncated, true, 'Long document should be truncated to budget')
    assert(res.selectedCount < res.totalChunks)
    assert(
      res.text.includes('UNIQUE_COMMISSION_SECTION'),
      'Must select the chunk matching the user query'
    )
    assert(
      res.text.indexOf('Section Intro') < res.text.indexOf('UNIQUE_COMMISSION_SECTION'),
      'Selected chunks must stay in original document order'
    )
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPhase3DocumentProcessorTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

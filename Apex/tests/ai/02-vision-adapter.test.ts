import assert from 'assert'
import sharp from 'sharp'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  assertVisionCapable,
  extractModelText,
  getVisionCapabilities,
  invokeVisionText,
  normalizeImageBuffer,
  parseJsonSafely,
} from '../../src/lib/ai/visionAdapter'

export async function runPhase2VisionAdapterTests(): Promise<boolean> {
  const reporter = new SuiteReporter('AI PHASE 2: VISION CAPABILITIES, NORMALIZATION & JSON FALLBACK')

  await reporter.runTest('Capability matrix accurately defines gemini, openai, and groq', async () => {
    const gemini = getVisionCapabilities('gemini')
    assert.strictEqual(gemini.imageInput, true)
    assert.strictEqual(gemini.nativePdf, true)
    assert.strictEqual(gemini.structuredJson, true)
    assert.strictEqual(gemini.maxImagesPerTurn, 5)

    const openai = getVisionCapabilities('openai')
    assert.strictEqual(openai.imageInput, true)
    assert.strictEqual(openai.nativePdf, false)
    assert.strictEqual(openai.maxImagesPerTurn, 5)

    const groq = getVisionCapabilities('groq')
    assert.strictEqual(groq.imageInput, true)
    assert.strictEqual(groq.nativePdf, false)
    assert.strictEqual(groq.structuredJson, false)
    assert.strictEqual(groq.maxImagesPerTurn, 1)
  })

  await reporter.runTest('assertVisionCapable enforces model allowlist, PDF support, and image limits', async () => {
    // Valid Gemini with native PDF and 3 images
    const caps = assertVisionCapable(
      { provider: 'gemini', model: 'gemini-3.5-flash-lite' },
      { imageCount: 3, requireNativePdf: true }
    )
    assert.strictEqual(caps.provider, 'gemini')

    // Reject non-vision text model on Groq
    assert.throws(
      () => assertVisionCapable({ provider: 'groq', model: 'llama-3.3-70b-versatile' }),
      /not recognized as vision-capable/
    )

    // Allow Llama-4 vision model on Groq for 1 image, reject 2 images
    assertVisionCapable(
      { provider: 'groq', model: 'meta-llama/llama-4-scout-17b-16e-instruct' },
      { imageCount: 1 }
    )
    assert.throws(
      () =>
        assertVisionCapable(
          { provider: 'groq', model: 'meta-llama/llama-4-scout-17b-16e-instruct' },
          { imageCount: 2 }
        ),
      /supports at most 1 image/
    )

    // Reject native PDF on OpenAI and Groq
    assert.throws(
      () =>
        assertVisionCapable(
          { provider: 'openai', model: 'gpt-4o-mini' },
          { requireNativePdf: true }
        ),
      /does not support direct native PDF input/
    )
    assert.throws(
      () =>
        assertVisionCapable(
          { provider: 'groq', model: 'meta-llama/llama-4-scout-17b-16e-instruct' },
          { requireNativePdf: true }
        ),
      /does not support direct native PDF input/
    )
  })

  await reporter.runTest('normalizeImageBuffer shrinks large PNG to <=1568px JPEG and preserves aspect ratio', async () => {
    const bigPng = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: { r: 10, g: 50, b: 100 } },
    })
      .png()
      .toBuffer()

    const norm = await normalizeImageBuffer(bigPng)
    assert.strictEqual(norm.mimeType, 'image/jpeg')
    assert.strictEqual(norm.width, 1568)
    assert.strictEqual(norm.height, 1045) // 2000 * (1568 / 3000) ≈ 1045
    assert(norm.dataUrl.startsWith('data:image/jpeg;base64,'))
    assert(norm.bytes > 0)
  })

  await reporter.runTest('normalizeImageBuffer does not enlarge small images', async () => {
    const smallPng = await sharp({
      create: { width: 200, height: 100, channels: 3, background: { r: 200, g: 200, b: 200 } },
    })
      .png()
      .toBuffer()

    const norm = await normalizeImageBuffer(smallPng)
    assert.strictEqual(norm.width, 200)
    assert.strictEqual(norm.height, 100)
  })

  await reporter.runTest('normalizeImageBuffer respects custom maxDimension and rejects empty buffer', async () => {
    const png = await sharp({
      create: { width: 1600, height: 800, channels: 3, background: { r: 100, g: 120, b: 140 } },
    })
      .png()
      .toBuffer()

    const norm = await normalizeImageBuffer(png, { maxDimension: 800 })
    assert.strictEqual(norm.width, 800)
    assert.strictEqual(norm.height, 400)

    await assert.rejects(() => normalizeImageBuffer(Buffer.alloc(0)), /empty/)
  })

  await reporter.runTest('extractModelText handles string and array content formats', async () => {
    assert.strictEqual(extractModelText('  hello world  '), 'hello world')
    assert.strictEqual(
      extractModelText([{ type: 'text', text: 'Part 1 ' }, { type: 'text', text: 'Part 2' }]),
      'Part 1 Part 2'
    )
  })

  await reporter.runTest('parseJsonSafely handles pure JSON, fenced JSON, prose-wrapped objects/arrays', async () => {
    assert.deepStrictEqual(parseJsonSafely('{"style":"Modern","rooms":4}'), {
      style: 'Modern',
      rooms: 4,
    })

    const fenced = 'Here is your output:\n```json\n{"hasPool": true, "tier": "ultra"}\n```\nDone!'
    assert.deepStrictEqual(parseJsonSafely(fenced), { hasPool: true, tier: 'ultra' })

    const proseObj = 'Result: {"city":"Dubai","beds":5} — let me know!'
    assert.deepStrictEqual(parseJsonSafely(proseObj), { city: 'Dubai', beds: 5 })

    const proseArr = 'Features found: ["Pool","Sea View","Marble"] end.'
    assert.deepStrictEqual(parseJsonSafely(proseArr), ['Pool', 'Sea View', 'Marble'])

    assert.throws(() => parseJsonSafely(''), /empty JSON response/)
    assert.throws(() => parseJsonSafely('no json here at all'), /could not be parsed/)
  })

  await reporter.runTest('invokeVisionText rejects empty images array cleanly', async () => {
    await assert.rejects(
      () => invokeVisionText({ prompt: 'Describe this', images: [] }),
      /At least one image is required/
    )
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPhase2VisionAdapterTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

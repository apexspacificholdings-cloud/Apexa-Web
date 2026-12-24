import assert from 'assert'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import {
  DESCRIPTOR_VERSION,
  formatDescriptorForEmbedding,
  getActiveEmbeddingModelName,
  groupMatchesByProperty,
  sanitizeDescriptor,
  type RawSimilarityRow,
} from '../../src/lib/ai/imageSimilarity'

export async function runPhase6ImageSimilarityTests(): Promise<boolean> {
  const reporter = new SuiteReporter('AI PHASE 6: SEMANTIC PROPERTY IMAGE SIMILARITY')

  await reporter.runTest('sanitizeDescriptor fills missing fields safely and caps array lengths', async () => {
    const clean = sanitizeDescriptor({
      roomType: '  infinity pool terrace ',
      keyFeatures: ['Pool', 'Deck', 'Ocean', 'Cabana', 'Glass', 'Lights', 'EXTRA_DROPPED'],
      materials: ['Marble', 'Wood'],
      // missing colorPalette, lighting, setting, summary
    })

    assert.strictEqual(clean.roomType, 'infinity pool terrace')
    assert.strictEqual(clean.architecturalStyle, 'unspecified')
    assert.strictEqual(clean.keyFeatures.length, 6)
    assert.deepStrictEqual(clean.colorPalette, [])
    assert.strictEqual(clean.luxuryTier, 'luxury')
    assert(clean.summary.length > 0)
  })

  await reporter.runTest('formatDescriptorForEmbedding generates deterministic structured text', async () => {
    const desc = sanitizeDescriptor({
      roomType: 'living room',
      architecturalStyle: 'ultra-modern minimalist',
      keyFeatures: ['floor-to-ceiling glass', 'double-height ceiling'],
      materials: ['white marble', 'warm oak'],
      colorPalette: ['white', 'beige'],
      lighting: 'natural daylight',
      setting: 'waterfront',
      luxuryTier: 'ultra-prime',
      summary: 'Bright waterfront living space with marble floors.',
    })
    const text = formatDescriptorForEmbedding(desc)
    assert(text.includes('Room / View: living room'))
    assert(text.includes('Architectural Style: ultra-modern minimalist'))
    assert(text.includes('Key Features: floor-to-ceiling glass, double-height ceiling'))
    assert(text.includes('Visual Summary: Bright waterfront living space'))
  })

  await reporter.runTest('groupMatchesByProperty keeps highest-scoring image per property and sorts desc', async () => {
    const rows: RawSimilarityRow[] = [
      {
        propertyId: 'prop_A',
        propertyName: 'Villa Alpha',
        slug: 'villa-alpha',
        cityName: 'Dubai',
        countrySlug: 'dubai',
        price: 'AED 12M',
        propertyType: 'Villa',
        matchedImageId: 'img_A1',
        matchedImageUrl: 'https://r2.test/a1.jpg',
        similarity: 0.71,
      },
      {
        propertyId: 'prop_A',
        propertyName: 'Villa Alpha',
        slug: 'villa-alpha',
        cityName: 'Dubai',
        countrySlug: 'dubai',
        price: 'AED 12M',
        propertyType: 'Villa',
        matchedImageId: 'img_A2',
        matchedImageUrl: 'https://r2.test/a2.jpg',
        similarity: 0.9234,
      },
      {
        propertyId: 'prop_B',
        propertyName: 'Penthouse Beta',
        slug: 'penthouse-beta',
        cityName: 'London',
        countrySlug: 'united-kingdom',
        price: 'GBP 8M',
        propertyType: 'Penthouse',
        matchedImageId: 'img_B1',
        matchedImageUrl: 'https://r2.test/b1.jpg',
        similarity: 0.8511,
      },
    ]

    const grouped = groupMatchesByProperty(rows, 5)
    assert.strictEqual(grouped.length, 2, 'Duplicate propertyId rows must be collapsed')
    assert.strictEqual(grouped[0].propertyId, 'prop_A')
    assert.strictEqual(grouped[0].matchedImageId, 'img_A2')
    assert.strictEqual(grouped[0].similarity, 0.923)
    assert.strictEqual(grouped[1].propertyId, 'prop_B')
    assert.strictEqual(grouped[1].similarity, 0.851)
  })

  await reporter.runTest('descriptor version and active embedding model name are non-empty', async () => {
    assert.strictEqual(DESCRIPTOR_VERSION, 'v1')
    const model = getActiveEmbeddingModelName()
    assert(model.length > 0)
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPhase6ImageSimilarityTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}

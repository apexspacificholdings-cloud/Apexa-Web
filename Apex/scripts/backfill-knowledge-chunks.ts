import 'dotenv/config'
import { db } from '../src/lib/db'
import {
  syncPropertyChunks,
  syncCountryChunks,
  syncServiceChunks,
  syncInsightChunks,
  syncLlmsTxtChunks,
  searchKnowledgeChunks,
} from '../src/lib/ai/knowledgeSync'

async function main() {
  console.log('=== PHASE 1 FULL BACKFILL & SEMANTIC ACCURACY TEST ===')

  const [countries, services, properties, insights] = await Promise.all([
    db.country.findMany({ where: { isPublished: true }, select: { id: true, slug: true } }),
    db.serviceCategory.findMany({ where: { isPublished: true }, select: { id: true, slug: true } }),
    db.property.findMany({
      where: { isPublished: true, isPubliclyVisible: true, isArchived: false },
      select: { id: true, slug: true },
    }),
    db.insightArticle.findMany({ where: { isPublished: true }, select: { id: true, slug: true } }),
  ])

  console.log(
    `Found published records -> Countries: ${countries.length}, Services: ${services.length}, Properties: ${properties.length}, Insights: ${insights.length}`
  )

  for (const c of countries) {
    await syncCountryChunks(c.id)
  }
  console.log(`✓ Synced ${countries.length} countries`)

  for (const s of services) {
    await syncServiceChunks(s.id)
  }
  console.log(`✓ Synced ${services.length} services`)

  for (const a of insights) {
    await syncInsightChunks(a.id)
  }
  console.log(`✓ Synced ${insights.length} insights`)

  await syncLlmsTxtChunks()
  console.log('✓ Synced public/llms.txt')

  let propOk = 0
  for (let i = 0; i < properties.length; i++) {
    await syncPropertyChunks(properties[i].id)
    propOk++
    if (propOk % 25 === 0 || propOk === properties.length) {
      console.log(`✓ Synced properties: ${propOk}/${properties.length}`)
    }
  }

  const summary = await db.knowledgeChunk.groupBy({
    by: ['sourceType'],
    _count: true,
  })
  console.log('\nKnowledgeChunk counts by sourceType:', JSON.stringify(summary))

  // Semantic search accuracy checks
  const queries = [
    'luxury waterfront residence in Dubai',
    'private architectural villas and bespoke interior services',
    'real estate investment opportunities in Thailand or Malaysia',
  ]

  console.log('\n=== SEMANTIC SEARCH ACCURACY CHECKS ===')
  for (const q of queries) {
    const hits = await searchKnowledgeChunks(q, { visibility: 'PUBLIC', limit: 3 })
    console.log(`\nQuery: "${q}"`)
    for (const h of hits) {
      console.log(
        `  - [${h.sourceType}] sim=${h.similarity.toFixed(4)} | ${(h.metadata as any)?.title || h.sourceId} (${(h.metadata as any)?.url || ''})`
      )
    }
  }

  console.log('\nSUCCESS: Phase 1 full backfill & semantic search checks completed!')
}

main()
  .catch((err) => {
    console.error('BACKFILL FAILED:', err)
    process.exit(1)
  })
  .finally(() => db.$disconnect())

import 'dotenv/config'
import { listR2Objects } from '../src/lib/mediaStorage'

async function main() {
  console.log('Fetching objects from R2...')
  const items = await listR2Objects('properties/')
  console.log('Total property items in R2:', items.length)
  const prefixes = new Set<string>()
  for (const item of items) {
    const parts = item.key.split('/')
    if (parts.length >= 3) {
      prefixes.add(parts[0] + '/' + parts[1] + '/' + parts[2])
    }
  }
  console.log('Folders in R2 properties/:', Array.from(prefixes))
}

main().catch(console.error)

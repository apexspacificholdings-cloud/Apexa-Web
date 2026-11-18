import 'dotenv/config'
import { listR2Objects } from '../src/lib/mediaStorage'

async function main() {
  const items = await listR2Objects('properties/')
  const map: Record<string, string[]> = {}
  for (const item of items) {
    const parts = item.key.split('/')
    if (parts.length >= 3) {
      const folder = parts[0] + '/' + parts[1] + '/' + parts[2]
      map[folder] = map[folder] || []
      map[folder].push(item.key)
    }
  }

  for (const [folder, keys] of Object.entries(map)) {
    console.log(`Folder: ${folder} (${keys.length} files)`)
    keys.forEach((k) => console.log('   -', k))
  }
}

main().catch(console.error)

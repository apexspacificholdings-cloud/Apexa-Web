import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { listR2Objects, deleteR2Object } from '../src/lib/mediaStorage'

const prisma = new PrismaClient()

async function main() {
  const isExecute = process.argv.includes('--execute') || process.argv.includes('--delete')

  console.log('--- CLOUDFLARE R2 ORPHANED STORAGE PRUNER ---')
  console.log(`Mode: ${isExecute ? 'EXECUTE (DELETING ORPHANS)' : 'DRY RUN (NO FILES WILL BE DELETED)'}`)

  // 1. Fetch valid properties from the current database
  const properties = await prisma.property.findMany({
    select: {
      slug: true,
      country: { select: { slug: true } },
    },
  })

  const validPrefixes = new Set<string>()
  for (const p of properties) {
    if (p.slug && p.country?.slug) {
      validPrefixes.add(`properties/${p.country.slug}/${p.slug}/`)
    }
  }

  console.log(`Active properties in database: ${validPrefixes.size}`)
  for (const vp of validPrefixes) {
    console.log(`  ✓ Valid: ${vp}`)
  }

  // 2. Scan all objects in R2 under properties/
  console.log('\nScanning Cloudflare R2 bucket...')
  const r2Objects = await listR2Objects('properties/')
  console.log(`Found ${r2Objects.length} total files under "properties/" in R2.`)

  // 3. Identify orphaned folders and files
  const orphanedFiles: string[] = []
  const orphanedFolders = new Set<string>()

  for (const obj of r2Objects) {
    const parts = obj.key.split('/')
    if (parts.length >= 3) {
      const folderPrefix = `${parts[0]}/${parts[1]}/${parts[2]}/`
      if (!validPrefixes.has(folderPrefix)) {
        orphanedFolders.add(folderPrefix)
        orphanedFiles.push(obj.key)
      }
    }
  }

  console.log(`\nIdentified ${orphanedFolders.size} orphaned folders (${orphanedFiles.length} files):`)
  for (const folder of orphanedFolders) {
    console.log(`  ✗ Orphaned: ${folder}`)
  }

  if (orphanedFiles.length === 0) {
    console.log('\nNo orphaned files found! R2 bucket is already in sync with the database.')
    return
  }

  // 4. Delete if in execute mode
  if (isExecute) {
    console.log(`\nDeleting ${orphanedFiles.length} orphaned files from R2...`)
    let deletedCount = 0
    let failedCount = 0

    for (const key of orphanedFiles) {
      try {
        await deleteR2Object(key)
        deletedCount++
        console.log(`  ✓ Deleted: ${key}`)
      } catch (err: any) {
        failedCount++
        console.error(`  ✗ Failed to delete ${key}:`, err?.message || err)
      }
    }

    console.log(`\nPrune complete: ${deletedCount} files deleted, ${failedCount} failures.`)
    console.log('The orphaned folders will no longer appear in Cloudflare R2.')
  } else {
    console.log('\nDry run complete. No files were deleted.')
    console.log('To permanently delete these orphaned files from R2, run:')
    console.log('  npx tsx scripts/prune_orphaned_r2.ts --execute')
  }
}

main()
  .catch((e) => {
    console.error('Prune error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

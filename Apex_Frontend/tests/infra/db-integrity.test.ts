import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { db } from '../../src/lib/db'

export async function runDbIntegrityTests(): Promise<boolean> {
  await enforceTestSafety('Database Integrity Suite')
  const reporter = new SuiteReporter('INFRASTRUCTURE: DATABASE INTEGRITY')

  await reporter.runTest('Database Target Check (Must be apex_disposable_test)', async () => {
    const raw = await db.$queryRawUnsafe<Array<{ db: string }>>('SELECT current_database() AS db')
    if (raw[0]?.db !== 'apex_disposable_test') {
      throw new Error(`Expected apex_disposable_test, got ${raw[0]?.db}`)
    }
  })

  await reporter.runTest('AdminUser Table & Super Admin Verification', async () => {
    const admin = await db.adminUser.findFirst({
      where: { role: { name: 'SUPER_ADMIN' } },
    })
    if (!admin) {
      throw new Error('No SUPER_ADMIN found in database')
    }
    if (!admin.passwordHash || admin.passwordHash.length < 20) {
      throw new Error('Super admin password is not securely hashed')
    }
  })

  await reporter.runTest('Country Records & Slugs', async () => {
    const countries = await db.country.findMany()
    if (!countries || countries.length === 0) {
      throw new Error('No countries found in database')
    }
    for (const c of countries) {
      if (!c.slug) throw new Error(`Country ${c.name} has no slug`)
    }
  })

  await reporter.runTest('Service Categories', async () => {
    const services = await db.serviceCategory.findMany()
    if (!services || services.length === 0) {
      throw new Error('No service categories found in database')
    }
  })

  await reporter.runTest('Media Assets Table & Schema Availability', async () => {
    const count = await db.mediaAsset.count()
    if (typeof count !== 'number') {
      throw new Error('Unable to query mediaAsset table count')
    }
  })

  return reporter.printSummary()
}

// Standalone runner execution
if (isDirectExecution(import.meta.url)) {
  runDbIntegrityTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}

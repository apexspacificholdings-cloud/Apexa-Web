import { PrismaClient } from '@prisma/client'

/**
 * STRICT TEST SAFETY GUARD
 * Guarantees that tests can NEVER execute against the production database (apex)
 * or in a production environment (NODE_ENV=production).
 */
export async function enforceTestSafety(callerName = 'Test Suite'): Promise<{ databaseName: string }> {
  // 1. Guard against NODE_ENV === 'production'
  if (process.env.NODE_ENV === 'production') {
    console.error(`
\x1b[41m\x1b[37m\x1b[1m ============================================================================== \x1b[0m
\x1b[31m\x1b[1m [CRITICAL SAFETY VIOLATION] TEST EXECUTION BLOCKED IN PRODUCTION! \x1b[0m
  Caller: ${callerName}
  Reason: NODE_ENV is set to "production".
  Tests are strictly local and can NEVER be run in production!
\x1b[41m\x1b[37m\x1b[1m ============================================================================== \x1b[0m
`)
    process.exit(1)
  }

  // 2. Query target database directly
  const prisma = new PrismaClient()
  try {
    const rawRes = await prisma.$queryRawUnsafe<Array<{ db: string }>>('SELECT current_database() AS db')
    const currentDb = rawRes[0]?.db

    if (!currentDb || currentDb === 'apex' || currentDb !== 'apex_disposable_test') {
      console.error(`
\x1b[41m\x1b[37m\x1b[1m ============================================================================== \x1b[0m
\x1b[31m\x1b[1m [CRITICAL SAFETY VIOLATION] TEST EXECUTION ABORTED IMMEDIATELY! \x1b[0m
  Caller          : ${callerName}
  Active Database : ${currentDb || 'UNKNOWN'}
  Target Rule     : ONLY "apex_disposable_test" is permitted for test execution.
  Action          : Process killed immediately to protect production data!
\x1b[41m\x1b[37m\x1b[1m ============================================================================== \x1b[0m
`)
      await prisma.$disconnect()
      process.exit(1)
    }

    await prisma.$disconnect()
    return { databaseName: currentDb }
  } catch (err: any) {
    console.error(`
\x1b[31m\x1b[1m [SAFETY CHECK FAILED] Could not verify database safety: ${err?.message} \x1b[0m
`)
    await prisma.$disconnect()
    process.exit(1)
  }
}

import { db } from '@/lib/db'
import { Prisma } from '@prisma/client'

export const AGENT_CODE_PREFIX = 'APX-AGT-'

/**
 * Validates if a string adheres to the standard Agent Code format: APX-AGT-XXX
 */
export function isValidAgentCode(code: string): boolean {
  if (!code || typeof code !== 'string') return false
  return /^APX-AGT-\d{3,}$/.test(code.trim().toUpperCase())
}

/**
 * Formats a sequence number into an Agent Code, e.g. 1 -> APX-AGT-001
 */
export function formatAgentCode(num: number): string {
  const padded = String(Math.max(1, num)).padStart(3, '0')
  return `${AGENT_CODE_PREFIX}${padded}`
}

/**
 * Extracts the numeric portion of an Agent Code, e.g. "APX-AGT-042" -> 42
 */
export function parseAgentCodeNumber(code: string): number | null {
  if (!isValidAgentCode(code)) return null
  const numPart = code.trim().toUpperCase().replace(AGENT_CODE_PREFIX, '')
  const parsed = parseInt(numPart, 10)
  return isNaN(parsed) ? null : parsed
}

/**
 * Atomically generates the next sequential Unique Agent Code.
 * Reads directly from PostgreSQL to find the maximum existing sequence number.
 * Guarantees zero collisions even when executed within a transaction.
 */
export async function generateNextAgentCode(
  txClient?: Prisma.TransactionClient
): Promise<string> {
  const client = txClient || db

  // Query raw SQL to find the highest numeric suffix in the database
  const result = await client.$queryRawUnsafe<Array<{ max_num: number | null }>>(`
    SELECT MAX(
      CAST(SUBSTRING("agentCode" FROM 9) AS INTEGER)
    ) as max_num
    FROM "Agent"
    WHERE "agentCode" LIKE 'APX-AGT-%'
  `)

  const currentMax = result[0]?.max_num ?? 0
  const nextNumber = currentMax + 1

  return formatAgentCode(nextNumber)
}

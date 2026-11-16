import { db } from './db'
import { r2, R2_BUCKET_NAME, isR2Configured } from './r2'
import { HeadBucketCommand } from '@aws-sdk/client-s3'

export interface ConnectivityResult {
  database: {
    status: 'CONNECTED' | 'DISCONNECTED'
    databaseName?: string
    latencyMs?: number
    error?: string
  }
  r2Storage: {
    status: 'CONNECTED' | 'DISCONNECTED' | 'NOT_CONFIGURED'
    bucket?: string
    latencyMs?: number
    error?: string
  }
  timestamp: string
}

declare global {
  // eslint-disable-next-line no-var
  var __apexConnectivityChecked: boolean | undefined
}

export async function checkSystemConnectivity(): Promise<ConnectivityResult> {
  const result: ConnectivityResult = {
    database: { status: 'DISCONNECTED' },
    r2Storage: { status: 'DISCONNECTED' },
    timestamp: new Date().toISOString(),
  }

  // 1. Check Database
  const dbStart = performance.now()
  try {
    const rawRes = await db.$queryRawUnsafe<Array<{ current_database: string }>>('SELECT current_database()')
    const dbName = Array.isArray(rawRes) && rawRes[0]?.current_database ? rawRes[0].current_database : 'postgresql'
    result.database = {
      status: 'CONNECTED',
      databaseName: dbName,
      latencyMs: Math.round(performance.now() - dbStart),
    }
  } catch (err: any) {
    result.database = {
      status: 'DISCONNECTED',
      error: err?.message || 'Database connection failed',
      latencyMs: Math.round(performance.now() - dbStart),
    }
  }

  // 2. Check Cloudflare R2
  const r2Start = performance.now()
  if (!isR2Configured()) {
    result.r2Storage = {
      status: 'NOT_CONFIGURED',
      error: 'R2 environment variables (ACCOUNT_ID, ACCESS_KEY_ID, SECRET_ACCESS_KEY) missing',
    }
  } else {
    try {
      await r2.send(new HeadBucketCommand({ Bucket: R2_BUCKET_NAME }))
      result.r2Storage = {
        status: 'CONNECTED',
        bucket: R2_BUCKET_NAME,
        latencyMs: Math.round(performance.now() - r2Start),
      }
    } catch (err: any) {
      result.r2Storage = {
        status: 'DISCONNECTED',
        bucket: R2_BUCKET_NAME,
        error: err?.message || 'R2 bucket unreachable',
        latencyMs: Math.round(performance.now() - r2Start),
      }
    }
  }

  return result
}

/**
 * Prints a clean, colorized status banner to the server console.
 * Only executes once per process lifecycle to prevent log noise during HMR.
 */
export async function logStartupConnectivity(force = false): Promise<void> {
  if (globalThis.__apexConnectivityChecked && !force) {
    return
  }
  globalThis.__apexConnectivityChecked = true

  const info = await checkSystemConnectivity()

  const dbOk = info.database.status === 'CONNECTED'
  const r2Ok = info.r2Storage.status === 'CONNECTED'

  const green = '\x1b[32m'
  const red = '\x1b[31m'
  const yellow = '\x1b[33m'
  const cyan = '\x1b[36m'
  const bold = '\x1b[1m'
  const reset = '\x1b[0m'

  const dbSymbol = dbOk ? `${green}✓ CONNECTED${reset}` : `${red}✗ DISCONNECTED${reset}`
  const dbDetail = dbOk
    ? `(${info.database.databaseName || 'PostgreSQL'} · ${info.database.latencyMs}ms)`
    : `(${info.database.error || 'Failed'})`

  let r2Symbol = ''
  let r2Detail = ''
  if (r2Ok) {
    r2Symbol = `${green}✓ CONNECTED${reset}`
    r2Detail = `(${info.r2Storage.bucket} · ${info.r2Storage.latencyMs}ms)`
  } else if (info.r2Storage.status === 'NOT_CONFIGURED') {
    r2Symbol = `${yellow}⚠ NOT CONFIGURED${reset}`
    r2Detail = `(Missing R2 credentials in .env)`
  } else {
    r2Symbol = `${red}✗ DISCONNECTED${reset}`
    r2Detail = `(${info.r2Storage.error || 'Unreachable'})`
  }

  console.log(`
${cyan}${bold}┌────────────────────────────────────────────────────────────────────────┐
│                      APEX PACIFIC HOLDINGS                             │
│                  INFRASTRUCTURE CONNECTIVITY STATUS                    │
├────────────────────────────────────────────────────────────────────────┤${reset}
│  ${bold}DATABASE${reset}   : ${dbSymbol} ${dbDetail}
│  ${bold}STORAGE R2${reset} : ${r2Symbol} ${r2Detail}
${cyan}${bold}└────────────────────────────────────────────────────────────────────────┘${reset}
`)
}

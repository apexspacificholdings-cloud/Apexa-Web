import { db } from './db'
import { r2, R2_BUCKET_NAME, isR2Configured } from './r2'
import { HeadBucketCommand } from '@aws-sdk/client-s3'
import nodemailer from 'nodemailer'
import { resolveConfig, resolveBotConfig } from './ai/modelFactory'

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
  smtp: {
    status: 'CONNECTED' | 'DISCONNECTED' | 'NOT_CONFIGURED'
    host?: string
    latencyMs?: number
    error?: string
  }
  adminAgentAi: {
    status: 'CONNECTED' | 'DISCONNECTED' | 'NOT_CONFIGURED'
    provider?: string
    model?: string
    latencyMs?: number
    error?: string
  }
  adminAgentBot: {
    status: 'CONNECTED' | 'DISCONNECTED' | 'NOT_CONFIGURED'
    provider?: string
    model?: string
    latencyMs?: number
    error?: string
  }
  tavily: {
    status: 'CONFIGURED' | 'NOT_CONFIGURED'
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
    smtp: { status: 'NOT_CONFIGURED' },
    adminAgentAi: { status: 'NOT_CONFIGURED' },
    adminAgentBot: { status: 'NOT_CONFIGURED' },
    tavily: {
      status: process.env.TAVILY_API_KEY?.trim() ? 'CONFIGURED' : 'NOT_CONFIGURED',
    },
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

  // 3. Check SMTP_HOST
  const smtpHost = process.env.SMTP_HOST?.trim()
  const smtpUser = process.env.SMTP_USER?.trim()
  const smtpPass = process.env.SMTP_PASS?.trim()
  if (smtpHost && smtpUser && smtpPass) {
    const smtpStart = performance.now()
    try {
      const port = Number(process.env.SMTP_PORT || 587)
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 3000,
        greetingTimeout: 3000,
      })
      await transporter.verify()
      result.smtp = {
        status: 'CONNECTED',
        host: smtpHost,
        latencyMs: Math.round(performance.now() - smtpStart),
      }
    } catch (err: any) {
      result.smtp = {
        status: 'DISCONNECTED',
        host: smtpHost,
        error: err?.message || 'SMTP unreachable',
        latencyMs: Math.round(performance.now() - smtpStart),
      }
    }
  }

  // 4. Check ADMIN_AGENT_AI (free 0-token metadata ping)
  const aiStart = performance.now()
  try {
    const cfg = resolveConfig('text')
    const pingUrl =
      cfg.provider === 'gemini'
        ? `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}?key=${cfg.apiKey}`
        : cfg.provider === 'openai'
          ? 'https://api.openai.com/v1/models'
          : 'https://api.groq.com/openai/v1/models'
    const headers: Record<string, string> =
      cfg.provider === 'gemini' ? {} : { Authorization: `Bearer ${cfg.apiKey}` }
    const res = await fetch(pingUrl, { headers, signal: AbortSignal.timeout(3000) })
    result.adminAgentAi = res.ok
      ? {
          status: 'CONNECTED',
          provider: cfg.provider,
          model: cfg.model,
          latencyMs: Math.round(performance.now() - aiStart),
        }
      : {
          status: 'DISCONNECTED',
          provider: cfg.provider,
          model: cfg.model,
          error: `HTTP ${res.status}`,
          latencyMs: Math.round(performance.now() - aiStart),
        }
  } catch (err: any) {
    if (err?.code === 'AI_NOT_CONFIGURED' || err?.status === 503) {
      result.adminAgentAi = { status: 'NOT_CONFIGURED' }
    } else {
      result.adminAgentAi = {
        status: 'DISCONNECTED',
        error: err?.message || 'AI check failed',
        latencyMs: Math.round(performance.now() - aiStart),
      }
    }
  }

  // 5. Check ADMIN_AGENT_BOT (free 0-token metadata ping, no fallback to ADMIN_AGENT_AI)
  if (process.env.ADMIN_AGENT_BOT?.trim()) {
    const botStart = performance.now()
    try {
      const botCfg = resolveBotConfig('AGENT')
      const botPingUrl =
        botCfg.provider === 'gemini'
          ? `https://generativelanguage.googleapis.com/v1beta/models/${botCfg.model}?key=${botCfg.apiKey}`
          : botCfg.provider === 'openai'
            ? 'https://api.openai.com/v1/models'
            : 'https://api.groq.com/openai/v1/models'
      const botHeaders: Record<string, string> =
        botCfg.provider === 'gemini' ? {} : { Authorization: `Bearer ${botCfg.apiKey}` }
      const botRes = await fetch(botPingUrl, {
        headers: botHeaders,
        signal: AbortSignal.timeout(3000),
      })
      result.adminAgentBot = botRes.ok
        ? {
            status: 'CONNECTED',
            provider: botCfg.provider,
            model: botCfg.model,
            latencyMs: Math.round(performance.now() - botStart),
          }
        : {
            status: 'DISCONNECTED',
            provider: botCfg.provider,
            model: botCfg.model,
            error: `HTTP ${botRes.status}`,
            latencyMs: Math.round(performance.now() - botStart),
          }
    } catch (err: any) {
      result.adminAgentBot = {
        status: 'DISCONNECTED',
        error: err?.message || 'Bot AI check failed',
        latencyMs: Math.round(performance.now() - botStart),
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

  const formatLine = (
    status: string,
    okText: string,
    detail: string,
    errDetail: string
  ) => {
    if (status === 'CONNECTED' || status === 'CONFIGURED') {
      return `${green}✓ ${okText}${reset} ${detail}`
    }
    if (status === 'NOT_CONFIGURED') {
      return `${yellow}⚠ NOT CONFIGURED${reset} ${detail}`
    }
    return `${red}✗ DISCONNECTED${reset} ${errDetail}`
  }

  const smtpLine = formatLine(
    info.smtp.status,
    'CONNECTED',
    info.smtp.status === 'CONNECTED'
      ? `(${info.smtp.host} · ${info.smtp.latencyMs}ms)`
      : '(Missing SMTP credentials)',
    `(${info.smtp.error || 'Failed'})`
  )

  const aiLine = formatLine(
    info.adminAgentAi.status,
    'CONNECTED',
    info.adminAgentAi.status === 'CONNECTED'
      ? `(${info.adminAgentAi.provider} / ${info.adminAgentAi.model} · ${info.adminAgentAi.latencyMs}ms)`
      : '(Missing ADMIN_AGENT_AI_API_KEY)',
    `(${info.adminAgentAi.provider || 'AI'} · ${info.adminAgentAi.error || 'Failed'})`
  )

  const botLine = formatLine(
    info.adminAgentBot.status,
    'CONNECTED',
    info.adminAgentBot.status === 'CONNECTED'
      ? `(${info.adminAgentBot.provider} / ${info.adminAgentBot.model} · ${info.adminAgentBot.latencyMs}ms)`
      : '(Missing ADMIN_AGENT_BOT)',
    `(${info.adminAgentBot.provider || 'BOT'} · ${info.adminAgentBot.error || 'Failed'})`
  )

  const tavilyLine = formatLine(
    info.tavily.status,
    'ACTIVE',
    info.tavily.status === 'CONFIGURED'
      ? '(Web Research Ready)'
      : '(Missing TAVILY_API_KEY)',
    '(Invalid)'
  )

  console.log(`
${cyan}${bold}┌────────────────────────────────────────────────────────────────────────┐
│                      APEX PACIFIC HOLDINGS                             │
│                  INFRASTRUCTURE CONNECTIVITY STATUS                    │
├────────────────────────────────────────────────────────────────────────┤${reset}
│  ${bold}DATABASE${reset}        : ${dbSymbol} ${dbDetail}
│  ${bold}STORAGE R2${reset}      : ${r2Symbol} ${r2Detail}
│  ${bold}SMTP_HOST${reset}       : ${smtpLine}
│  ${bold}ADMIN_AGENT_AI${reset}  : ${aiLine}
│  ${bold}ADMIN_AGENT_BOT${reset} : ${botLine}
│  ${bold}TAVILY_API_KEY${reset}  : ${tavilyLine}
${cyan}${bold}└────────────────────────────────────────────────────────────────────────┘${reset}
`)
}

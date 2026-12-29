import type { BaseChatModel } from '@langchain/core/language_models/chat_models'
import { AiError } from './errors'

export type Provider = 'gemini' | 'openai' | 'groq'
export type Task = 'text' | 'vision'

const PRIORITY: Provider[] = ['gemini', 'openai', 'groq']

const KEY_ENVS: Record<Provider, string[]> = {
  gemini: ['GEMINI_API_KEY', 'GEMINI_CREATIVE_API_KEY', 'GOOGLE_API_KEY'],
  openai: ['OPENAI_API_KEY'],
  groq: ['GROQ_API_KEY'],
}

const DEFAULT_MODEL: Record<Task, Record<Provider, string>> = {
  text: {
    gemini: 'gemini-3.5-flash-lite',
    openai: 'gpt-4o-mini',
    groq: 'llama-3.3-70b-versatile',
  },
  vision: {
    gemini: 'gemini-3.5-flash-lite',
    openai: 'gpt-4o-mini',
    groq: 'meta-llama/llama-4-scout-17b-16e-instruct',
  },
}

const VISION_OK: Record<Provider, RegExp> = {
  gemini: /^gemini-/,
  openai: /^(gpt-4o|gpt-4\.1|gpt-5|o4)/,
  groq: /(llama-4|vision)/i,
}

const FIXED_TEMP_OPENAI = /^(o\d|gpt-5)/

function detectProviderFromKey(key: string): Provider | undefined {
  const k = key.trim()
  if (k.startsWith('AIza') || k.startsWith('AQ.')) return 'gemini'
  if (k.startsWith('gsk_')) return 'groq'
  if (k.startsWith('sk-') && !k.startsWith('sk-ant-')) return 'openai'
  return undefined
}

function keyFor(p: Provider): string | undefined {
  return KEY_ENVS[p].map((k) => process.env[k]?.trim()).find(Boolean)
}

export type ResolvedModelConfig = {
  provider: Provider
  model: string
  apiKey: string
}

/**
 * Resolves the active AI provider, model, and API key for a given task ("text" | "vision").
 * Resolution order:
 * 1. Task-specific env overrides (AI_TEXT_* / AI_VISION_*)
 * 2. Role-based env vars (ADMIN_AGENT_AI_PROVIDER / ADMIN_AGENT_AI_MODEL / ADMIN_AGENT_AI_API_KEY)
 * 3. Auto-detect provider from key prefix or provider-named env vars (GEMINI_API_KEY / OPENAI_API_KEY / GROQ_API_KEY)
 */
export function resolveConfig(task: Task): ResolvedModelConfig {
  const T = task.toUpperCase()
  const taskProvider = process.env[`AI_${T}_PROVIDER`]?.trim().toLowerCase()
  const taskKey = process.env[`AI_${T}_API_KEY`]?.trim()
  const taskModel = process.env[`AI_${T}_MODEL`]?.trim()

  const roleProvider = process.env.ADMIN_AGENT_AI_PROVIDER?.trim().toLowerCase()
  const roleKey = process.env.ADMIN_AGENT_AI_API_KEY?.trim()
  const roleModel = process.env.ADMIN_AGENT_AI_MODEL?.trim()

  const pEnv = taskProvider || roleProvider
  const kEnv = taskKey || roleKey
  const mEnv = taskModel || roleModel

  let provider: Provider | undefined
  if (pEnv) {
    if (!PRIORITY.includes(pEnv as Provider)) {
      throw new AiError(500, `Unknown AI provider "${pEnv}".`, {
        code: 'AI_INVALID_PROVIDER',
      })
    }
    provider = pEnv as Provider
  } else if (kEnv) {
    provider = detectProviderFromKey(kEnv)
    if (!provider) {
      throw new AiError(
        500,
        'ADMIN_AGENT_AI_API_KEY is set, but provider could not be auto-detected. Set ADMIN_AGENT_AI_PROVIDER.',
        { code: 'AI_MISSING_PROVIDER' }
      )
    }
  } else {
    provider = PRIORITY.find((p) => Boolean(keyFor(p)))
  }

  if (!provider) {
    throw new AiError(503, 'AI assistant is not configured.', {
      code: 'AI_NOT_CONFIGURED',
    })
  }

  const apiKey = kEnv || keyFor(provider)
  if (!apiKey) {
    throw new AiError(503, `No API key configured for provider "${provider}".`, {
      code: 'AI_MISSING_KEY',
    })
  }

  const model = mEnv || DEFAULT_MODEL[task][provider]

  if (
    task === 'vision' &&
    process.env.AI_VISION_ASSUME_CAPABLE !== 'true' &&
    !VISION_OK[provider].test(model)
  ) {
    throw new AiError(
      422,
      `The configured model "${model}" cannot analyze images. Set ADMIN_AGENT_AI_MODEL or AI_VISION_MODEL to a vision-capable model.`,
      { code: 'AI_VISION_MODEL_INCOMPATIBLE' }
    )
  }

  return { provider, model, apiKey }
}

const modelCache = new Map<string, BaseChatModel>()

async function buildChatModel(
  { provider, model, apiKey }: ResolvedModelConfig,
  temperature: number
): Promise<BaseChatModel> {
  switch (provider) {
    case 'gemini': {
      const { ChatGoogleGenerativeAI } = await import('@langchain/google-genai')
      return new ChatGoogleGenerativeAI({
        model,
        apiKey,
        temperature,
        maxRetries: 1,
      })
    }
    case 'openai': {
      const { ChatOpenAI } = await import('@langchain/openai')
      return new ChatOpenAI({
        model,
        apiKey,
        maxRetries: 1,
        timeout: 60_000,
        ...(FIXED_TEMP_OPENAI.test(model) ? {} : { temperature }),
      })
    }
    case 'groq': {
      const { ChatGroq } = await import('@langchain/groq')
      return new ChatGroq({
        model,
        apiKey,
        temperature,
        maxRetries: 1,
      })
    }
  }
}

/**
 * Returns a cached LangChain BaseChatModel instance for the resolved provider and task.
 */
export async function getModel(
  task: Task,
  opts: { temperature?: number } = {}
): Promise<{ model: BaseChatModel; provider: Provider; modelName: string }> {
  const cfg = resolveConfig(task)
  const temperature = opts.temperature ?? 0.6
  const cacheKey = `${task}|${cfg.provider}|${cfg.model}|${temperature}|${cfg.apiKey.slice(0, 8)}`

  let model = modelCache.get(cacheKey)
  if (!model) {
    model = await buildChatModel(cfg, temperature)
    modelCache.set(cacheKey, model)
  }

  return { model, provider: cfg.provider, modelName: cfg.model }
}

export type BotScope = 'CLIENT' | 'AGENT' | 'ADMIN'

/**
 * Resolves the dedicated provider, model, and API key for the Apex AI Bot
 * (ADMIN_AGENT_BOT / ADMIN_AGENT_BOT_MODEL / ADMIN_AGENT_BOT_AI_MODEL).
 * Leaves existing resolveConfig() untouched so creative/vision endpoints stay isolated.
 */
export function resolveBotConfig(scope: BotScope): ResolvedModelConfig {
  if (scope === 'CLIENT') {
    const clientKey = process.env.CLIENT_BOT_KEY?.trim()
    const clientProviderRaw = process.env.CLIENT_BOT_PROVIDER?.trim().toLowerCase()
    const clientModelEnv = process.env.CLIENT_BOT_MODEL?.trim()
    const clientAiModelEnv = process.env.CLIENT_BOT_AI_MODEL?.trim()

    if (!clientKey) {
      throw new AiError(
        503,
        'Client AI assistant is not configured. Set CLIENT_BOT_KEY.',
        { code: 'AI_CLIENT_NOT_CONFIGURED' }
      )
    }

    // Match the existing ADMIN_AGENT_BOT_MODEL convention where *_BOT_MODEL may hold
    // either a provider name ("gemini" | "openai" | "groq") or an explicit model ID.
    const modelEnvIsProvider =
      Boolean(clientModelEnv) && PRIORITY.includes(clientModelEnv!.toLowerCase() as Provider)

    let provider: Provider | undefined
    if (clientProviderRaw) {
      if (!PRIORITY.includes(clientProviderRaw as Provider)) {
        throw new AiError(
          500,
          `Unknown client bot AI provider "${clientProviderRaw}" in CLIENT_BOT_PROVIDER.`,
          { code: 'AI_INVALID_PROVIDER' }
        )
      }
      provider = clientProviderRaw as Provider
    } else if (modelEnvIsProvider) {
      provider = clientModelEnv!.toLowerCase() as Provider
    } else {
      provider = detectProviderFromKey(clientKey)
    }

    if (!provider) {
      throw new AiError(
        500,
        'CLIENT_BOT_KEY is set, but provider could not be auto-detected. Set CLIENT_BOT_MODEL to "gemini", "openai", or "groq".',
        { code: 'AI_MISSING_PROVIDER' }
      )
    }

    const explicitModel =
      clientAiModelEnv || (!modelEnvIsProvider ? clientModelEnv : undefined)
    const model = explicitModel || DEFAULT_MODEL.text[provider]
    return { provider, model, apiKey: clientKey }
  }

  const botKey = process.env.ADMIN_AGENT_BOT?.trim()
  const botProviderRaw = process.env.ADMIN_AGENT_BOT_MODEL?.trim().toLowerCase()
  const botModelRaw =
    process.env.ADMIN_AGENT_BOT_AI_MODEL?.trim() ||
    process.env.ADMIN_AGENT__BOT_AI_MODEL?.trim()

  if (!botKey) {
    return resolveConfig('text')
  }

  let provider: Provider | undefined
  if (botProviderRaw) {
    if (!PRIORITY.includes(botProviderRaw as Provider)) {
      throw new AiError(
        500,
        `Unknown bot AI provider "${botProviderRaw}" in ADMIN_AGENT_BOT_MODEL.`,
        { code: 'AI_INVALID_PROVIDER' }
      )
    }
    provider = botProviderRaw as Provider
  } else {
    provider = detectProviderFromKey(botKey)
  }

  if (!provider) {
    throw new AiError(
      500,
      'ADMIN_AGENT_BOT is set, but provider could not be auto-detected. Set ADMIN_AGENT_BOT_MODEL.',
      { code: 'AI_MISSING_PROVIDER' }
    )
  }

  const model = botModelRaw || DEFAULT_MODEL.text[provider]
  return { provider, model, apiKey: botKey }
}

/**
 * Returns a cached LangChain BaseChatModel instance for the Apex AI Bot.
 */
export async function getBotModel(
  scope: BotScope,
  opts: { temperature?: number } = {}
): Promise<{ model: BaseChatModel; provider: Provider; modelName: string }> {
  const cfg = resolveBotConfig(scope)
  const temperature = opts.temperature ?? 0.3
  const cacheKey = `bot:${scope}|${cfg.provider}|${cfg.model}|${temperature}|${cfg.apiKey.slice(0, 8)}`

  let model = modelCache.get(cacheKey)
  if (!model) {
    model = await buildChatModel(cfg, temperature)
    modelCache.set(cacheKey, model)
  }

  return { model, provider: cfg.provider, modelName: cfg.model }
}

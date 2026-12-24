import type { Embeddings } from '@langchain/core/embeddings'

export const EMBEDDING_DIMENSIONS = 768

export type EmbeddingProvider = 'gemini' | 'openai'

function detectProviderFromKey(key: string): EmbeddingProvider | undefined {
  if (key.startsWith('AIza') || key.startsWith('AQ.')) return 'gemini'
  if (key.startsWith('sk-') && !key.startsWith('sk-ant-')) return 'openai'
  return undefined
}

function resolveEmbeddingConfig(useBotKey = false): {
  provider: EmbeddingProvider
  apiKey: string
  model: string
} {
  if (useBotKey) {
    const botKey = process.env.ADMIN_AGENT_BOT?.trim()
    if (botKey) {
      const botProviderRaw = (
        process.env.ADMIN_AGENT_BOT_MODEL || ''
      )
        .trim()
        .toLowerCase()
      const provider: EmbeddingProvider | undefined =
        botProviderRaw === 'gemini' || botProviderRaw === 'openai'
          ? botProviderRaw
          : detectProviderFromKey(botKey)

      if (!provider) {
        throw new Error(
          `Cannot determine bot embedding provider from "${botProviderRaw || 'auto'}". Set ADMIN_AGENT_BOT_MODEL to "gemini" or "openai".`
        )
      }

      const model =
        process.env.AI_EMBEDDING_MODEL ||
        (provider === 'gemini' ? 'gemini-embedding-001' : 'text-embedding-3-small')

      return { provider, apiKey: botKey, model }
    }
  }

  const explicitProvider = (
    process.env.AI_EMBEDDING_PROVIDER ||
    process.env.ADMIN_AGENT_AI_PROVIDER ||
    ''
  )
    .trim()
    .toLowerCase()

  const explicitKey =
    process.env.AI_EMBEDDING_API_KEY ||
    process.env.ADMIN_AGENT_AI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_CREATIVE_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.OPENAI_API_KEY

  if (!explicitKey) {
    throw new Error(
      'No embedding API key configured. Set ADMIN_AGENT_AI_API_KEY (or AI_EMBEDDING_API_KEY).'
    )
  }

  let provider: EmbeddingProvider | undefined
  if (explicitProvider === 'gemini' || explicitProvider === 'openai') {
    provider = explicitProvider
  } else {
    // If ADMIN_AGENT_AI_PROVIDER is "groq" (no embedding API), fall back to Gemini/OpenAI key if available
    if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
      provider = 'gemini'
    } else if (process.env.OPENAI_API_KEY) {
      provider = 'openai'
    } else {
      provider = detectProviderFromKey(explicitKey)
    }
  }

  if (!provider) {
    throw new Error(
      `Cannot determine embedding provider from "${explicitProvider || 'auto'}". Set AI_EMBEDDING_PROVIDER to "gemini" or "openai".`
    )
  }

  const apiKey =
    provider === 'gemini'
      ? process.env.AI_EMBEDDING_API_KEY ||
        process.env.GEMINI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        process.env.ADMIN_AGENT_AI_API_KEY!
      : process.env.AI_EMBEDDING_API_KEY ||
        process.env.OPENAI_API_KEY ||
        process.env.ADMIN_AGENT_AI_API_KEY!

  const model =
    process.env.AI_EMBEDDING_MODEL ||
    (provider === 'gemini' ? 'gemini-embedding-001' : 'text-embedding-3-small')

  return { provider, apiKey, model }
}

const cachedEmbedders = new Map<string, Embeddings>()

async function getEmbedder(useBotKey = false): Promise<Embeddings> {
  const cfg = resolveEmbeddingConfig(useBotKey)
  const cacheKey = `${useBotKey ? 'bot' : 'default'}|${cfg.provider}|${cfg.model}|${cfg.apiKey.slice(0, 8)}`
  const existing = cachedEmbedders.get(cacheKey)
  if (existing) {
    return existing
  }

  let client: Embeddings
  if (cfg.provider === 'gemini') {
    const { GoogleGenerativeAIEmbeddings } = await import('@langchain/google-genai')
    client = new GoogleGenerativeAIEmbeddings({
      apiKey: cfg.apiKey,
      model: cfg.model,
      outputDimensionality: EMBEDDING_DIMENSIONS,
    })
  } else {
    const { OpenAIEmbeddings } = await import('@langchain/openai')
    client = new OpenAIEmbeddings({
      apiKey: cfg.apiKey,
      model: cfg.model,
      dimensions: EMBEDDING_DIMENSIONS,
    })
  }

  cachedEmbedders.set(cacheKey, client)
  return client
}

/**
 * Generates a normalized 768-dimensional embedding vector for a single text string.
 * Pass { useBotKey: true } to strictly use ADMIN_AGENT_BOT for bot RAG queries.
 */
export async function embedText(
  text: string,
  opts: { useBotKey?: boolean } = {}
): Promise<number[]> {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) {
    throw new Error('Cannot generate embedding for empty text.')
  }
  const embedder = await getEmbedder(Boolean(opts.useBotKey))
  const vector = await embedder.embedQuery(cleaned)
  if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS}-dim embedding, got ${Array.isArray(vector) ? vector.length : typeof vector}`
    )
  }
  return vector
}

/**
 * Generates 768-dimensional embedding vectors for multiple documents in one batch.
 * Pass { useBotKey: true } to strictly use ADMIN_AGENT_BOT for bot KB uploads/crawling.
 */
export async function embedBatch(
  texts: string[],
  opts: { useBotKey?: boolean } = {}
): Promise<number[][]> {
  const cleaned = texts.map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (cleaned.length === 0) return []
  const embedder = await getEmbedder(Boolean(opts.useBotKey))
  const vectors = await embedder.embedDocuments(cleaned)
  for (const v of vectors) {
    if (!Array.isArray(v) || v.length !== EMBEDDING_DIMENSIONS) {
      throw new Error(
        `Expected ${EMBEDDING_DIMENSIONS}-dim embedding in batch, got ${Array.isArray(v) ? v.length : typeof v}`
      )
    }
  }
  return vectors
}

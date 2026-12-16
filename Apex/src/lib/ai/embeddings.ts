import type { Embeddings } from '@langchain/core/embeddings'

export const EMBEDDING_DIMENSIONS = 768

export type EmbeddingProvider = 'gemini' | 'openai'

function detectProviderFromKey(key: string): EmbeddingProvider | undefined {
  if (key.startsWith('AIza') || key.startsWith('AQ.')) return 'gemini'
  if (key.startsWith('sk-') && !key.startsWith('sk-ant-')) return 'openai'
  return undefined
}

function resolveEmbeddingConfig(): {
  provider: EmbeddingProvider
  apiKey: string
  model: string
} {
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

let cachedEmbedder: { key: string; client: Embeddings } | null = null

async function getEmbedder(): Promise<Embeddings> {
  const cfg = resolveEmbeddingConfig()
  const cacheKey = `${cfg.provider}|${cfg.model}|${cfg.apiKey.slice(0, 8)}`
  if (cachedEmbedder && cachedEmbedder.key === cacheKey) {
    return cachedEmbedder.client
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

  cachedEmbedder = { key: cacheKey, client }
  return client
}

/**
 * Generates a normalized 768-dimensional embedding vector for a single text string.
 */
export async function embedText(text: string): Promise<number[]> {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) {
    throw new Error('Cannot generate embedding for empty text.')
  }
  const embedder = await getEmbedder()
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
 */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const cleaned = texts.map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (cleaned.length === 0) return []
  const embedder = await getEmbedder()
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

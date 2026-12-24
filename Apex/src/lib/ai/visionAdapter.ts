import sharp from 'sharp'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import {
  getBotModel,
  getModel,
  resolveBotConfig,
  resolveConfig,
  type BotScope,
  type Provider,
  type ResolvedModelConfig,
} from '@/lib/ai/modelFactory'
import { AiError } from '@/lib/ai/errors'
import { estimateTokens } from '@/lib/ai/observability'

/**
 * Explicit capability rules per AI provider.
 * We NEVER assume that swapping an API key/env var gives identical multimodal features.
 */
export interface VisionCapabilities {
  provider: Provider
  imageInput: boolean
  nativePdf: boolean
  structuredJson: boolean
  maxImagesPerTurn: number
  imageFormat: 'dataUrl'
}

export const PROVIDER_CAPABILITIES: Record<Provider, VisionCapabilities> = {
  gemini: {
    provider: 'gemini',
    imageInput: true,
    nativePdf: true,
    structuredJson: true,
    maxImagesPerTurn: 5,
    imageFormat: 'dataUrl',
  },
  openai: {
    provider: 'openai',
    imageInput: true,
    nativePdf: false,
    structuredJson: true,
    maxImagesPerTurn: 5,
    imageFormat: 'dataUrl',
  },
  groq: {
    provider: 'groq',
    imageInput: true,
    nativePdf: false,
    structuredJson: false,
    maxImagesPerTurn: 1,
    imageFormat: 'dataUrl',
  },
}

/**
 * Model-name allowlist confirming a specific model ID supports image/vision input.
 * Matches the verified checks inside src/lib/ai/modelFactory.ts.
 */
const VISION_MODEL_PATTERNS: Record<Provider, RegExp> = {
  gemini: /^gemini-/,
  openai: /^(gpt-4o|gpt-4\.1|gpt-5|o4)/,
  groq: /(llama-4|vision)/i,
}

/**
 * Returns the capability record for a given provider.
 */
export function getVisionCapabilities(provider: Provider): VisionCapabilities {
  return PROVIDER_CAPABILITIES[provider]
}

/**
 * Checks whether a specific (provider, model) pair is allowed to handle vision input.
 * Note: resolveBotConfig() does NOT run this check by itself, so we enforce it explicitly here.
 */
export function assertVisionCapable(
  cfg: Pick<ResolvedModelConfig, 'provider' | 'model'>,
  opts?: { imageCount?: number; requireNativePdf?: boolean }
): VisionCapabilities {
  const caps = getVisionCapabilities(cfg.provider)

  if (!caps.imageInput) {
    throw new AiError(
      422,
      `Provider "${cfg.provider}" does not support image/vision input.`,
      { code: 'AI_VISION_UNSUPPORTED' }
    )
  }

  const assumeCapable = process.env.AI_VISION_ASSUME_CAPABLE === 'true'
  if (!assumeCapable && !VISION_MODEL_PATTERNS[cfg.provider].test(cfg.model)) {
    throw new AiError(
      422,
      `Model "${cfg.model}" on provider "${cfg.provider}" is not recognized as vision-capable. Set AI_VISION_MODEL to a supported vision model.`,
      { code: 'AI_VISION_MODEL_INCOMPATIBLE' }
    )
  }

  if (opts?.requireNativePdf && !caps.nativePdf) {
    throw new AiError(
      422,
      `Provider "${cfg.provider}" does not support direct native PDF input. Use text extraction or switch AI_VISION_PROVIDER to "gemini".`,
      { code: 'AI_PDF_VISION_UNSUPPORTED' }
    )
  }

  if (opts?.imageCount !== undefined && opts.imageCount > caps.maxImagesPerTurn) {
    throw new AiError(
      400,
      `Provider "${cfg.provider}" supports at most ${caps.maxImagesPerTurn} image(s) per turn (received ${opts.imageCount}).`,
      { code: 'AI_TOO_MANY_IMAGES' }
    )
  }

  return caps
}

/**
 * Resolves the active vision model configuration and validates its capabilities.
 * - If `scope` is passed and no explicit AI_VISION_* override is set, checks resolveBotConfig(scope).
 * - Otherwise uses resolveConfig('vision') (which checks AI_VISION_* -> ADMIN_AGENT_AI_* -> provider keys).
 */
export function resolveValidatedVisionConfig(opts?: {
  scope?: BotScope
  imageCount?: number
  requireNativePdf?: boolean
}): { config: ResolvedModelConfig; capabilities: VisionCapabilities } {
  const hasExplicitVisionOverride = Boolean(
    process.env.AI_VISION_PROVIDER?.trim() ||
      process.env.AI_VISION_API_KEY?.trim() ||
      process.env.AI_VISION_MODEL?.trim()
  )

  const config =
    !hasExplicitVisionOverride && opts?.scope
      ? resolveBotConfig(opts.scope)
      : resolveConfig('vision')

  const capabilities = assertVisionCapable(config, {
    imageCount: opts?.imageCount,
    requireNativePdf: opts?.requireNativePdf,
  })

  return { config, capabilities }
}

// ==========================================
// SUB-PHASE 2.2: IMAGE NORMALIZATION (sharp)
// ==========================================

export const DEFAULT_VISION_MAX_DIMENSION = 1568
export const DEFAULT_VISION_JPEG_QUALITY = 82
const MAX_VISION_INPUT_PIXELS = 40_000_000 // ~40 MP decompression-bomb guard

export interface NormalizedImage {
  dataUrl: string
  buffer: Buffer
  bytes: number
  width: number
  height: number
  mimeType: 'image/jpeg'
}

/**
 * Normalizes any supported image buffer (JPEG/PNG/WebP/AVIF) for vision APIs:
 * 1. Guards against pixel decompression bombs via limitInputPixels.
 * 2. Auto-rotates sideways phone photos using EXIF orientation metadata (.rotate()).
 * 3. Shrinks large images to fit inside maxDimension x maxDimension without enlarging small ones.
 * 4. Compresses to lightweight JPEG (default quality 82) and encodes as a base64 data URL.
 */
export async function normalizeImageBuffer(
  input: Buffer,
  opts?: {
    maxDimension?: number
    quality?: number
  }
): Promise<NormalizedImage> {
  if (!input || input.byteLength === 0) {
    throw new AiError(400, 'Image buffer is empty.', {
      code: 'AI_IMAGE_EMPTY',
    })
  }

  const maxDimension =
    opts?.maxDimension && opts.maxDimension > 0
      ? Math.floor(opts.maxDimension)
      : DEFAULT_VISION_MAX_DIMENSION
  const quality =
    opts?.quality && opts.quality >= 30 && opts.quality <= 100
      ? Math.floor(opts.quality)
      : DEFAULT_VISION_JPEG_QUALITY

  try {
    const { data, info } = await sharp(input, {
      limitInputPixels: MAX_VISION_INPUT_PIXELS,
    })
      .rotate()
      .resize({
        width: maxDimension,
        height: maxDimension,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality })
      .toBuffer({ resolveWithObject: true })

    return {
      dataUrl: `data:image/jpeg;base64,${data.toString('base64')}`,
      buffer: data,
      bytes: data.byteLength,
      width: info.width,
      height: info.height,
      mimeType: 'image/jpeg',
    }
  } catch {
    throw new AiError(400, 'Image file could not be normalized for vision analysis.', {
      code: 'AI_IMAGE_PROCESSING_FAILED',
    })
  }
}

// ==========================================
// SUB-PHASE 2.3: MULTIMODAL INVOKERS & SAFE JSON FALLBACK
// ==========================================

export interface VisionCallResult {
  text: string
  provider: Provider
  model: string
  promptTokens: number
  completionTokens: number
  latencyMs: number
}

/**
 * Safely extracts plain text from a LangChain AIMessage.content (string or content-part array).
 */
export function extractModelText(content: unknown): string {
  if (typeof content === 'string') return content.trim()
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as { text?: unknown }).text || '')
        }
        return ''
      })
      .join('')
      .trim()
  }
  return String(content ?? '').trim()
}

/**
 * Defensively extracts a JSON object or array from an LLM response.
 * Handles:
 * - Pure JSON strings
 * - Markdown fenced blocks (```json ... ```)
 * - Extra prose before/after the JSON payload
 */
export function parseJsonSafely<T = Record<string, unknown>>(raw: string): T {
  const trimmed = String(raw || '').trim()
  if (!trimmed) {
    throw new AiError(502, 'AI model returned an empty JSON response.', {
      code: 'AI_INVALID_JSON',
    })
  }

  // 1. Direct parse attempt
  try {
    return JSON.parse(trimmed) as T
  } catch {
    // continue to fallback strategies
  }

  // 2. Strip ```json ... ``` markdown code fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim()) as T
    } catch {
      // continue to bracket scan
    }
  }

  // 3. Extract outermost JSON object {...} or array [...]
  const firstObj = trimmed.indexOf('{')
  const lastObj = trimmed.lastIndexOf('}')
  if (firstObj !== -1 && lastObj > firstObj) {
    try {
      return JSON.parse(trimmed.slice(firstObj, lastObj + 1)) as T
    } catch {
      // continue to array scan
    }
  }

  const firstArr = trimmed.indexOf('[')
  const lastArr = trimmed.lastIndexOf(']')
  if (firstArr !== -1 && lastArr > firstArr) {
    try {
      return JSON.parse(trimmed.slice(firstArr, lastArr + 1)) as T
    } catch {
      // fall through
    }
  }

  throw new AiError(502, 'AI model response could not be parsed as valid JSON.', {
    code: 'AI_INVALID_JSON',
  })
}

async function resolveVisionModelInstance(opts: {
  scope?: BotScope
  imageCount?: number
  requireNativePdf?: boolean
  temperature?: number
}) {
  const hasExplicitVisionOverride = Boolean(
    process.env.AI_VISION_PROVIDER?.trim() ||
      process.env.AI_VISION_API_KEY?.trim() ||
      process.env.AI_VISION_MODEL?.trim()
  )

  const { capabilities } = resolveValidatedVisionConfig({
    scope: opts.scope,
    imageCount: opts.imageCount,
    requireNativePdf: opts.requireNativePdf,
  })

  const temperature = opts.temperature ?? 0.2
  const instance =
    !hasExplicitVisionOverride && opts.scope
      ? await getBotModel(opts.scope, { temperature })
      : await getModel('vision', { temperature })

  return { ...instance, capabilities }
}

function buildUsage(
  aiResponse: any,
  promptFallback: string,
  replyText: string,
  startedAt: number
) {
  const usageMeta = aiResponse?.usage_metadata || {}
  const promptTokens =
    typeof usageMeta.input_tokens === 'number'
      ? usageMeta.input_tokens
      : estimateTokens(promptFallback)
  const completionTokens =
    typeof usageMeta.output_tokens === 'number'
      ? usageMeta.output_tokens
      : estimateTokens(replyText)
  return {
    promptTokens,
    completionTokens,
    latencyMs: Math.max(0, Date.now() - startedAt),
  }
}

/**
 * Invokes the validated vision model with a text prompt and one or more normalized images.
 */
export async function invokeVisionText(params: {
  prompt: string
  images: Array<Pick<NormalizedImage, 'dataUrl'>>
  systemPrompt?: string
  scope?: BotScope
  temperature?: number
}): Promise<VisionCallResult> {
  if (!params.images || params.images.length === 0) {
    throw new AiError(400, 'At least one image is required for vision analysis.', {
      code: 'AI_IMAGE_EMPTY',
    })
  }

  const startedAt = Date.now()
  const { model, provider, modelName } = await resolveVisionModelInstance({
    scope: params.scope,
    imageCount: params.images.length,
    temperature: params.temperature,
  })

  const contentParts: Array<Record<string, unknown>> = [
    { type: 'text', text: params.prompt },
    ...params.images.map((img) => ({
      type: 'image_url',
      image_url: { url: img.dataUrl },
    })),
  ]

  const messages = [
    ...(params.systemPrompt ? [new SystemMessage(params.systemPrompt)] : []),
    new HumanMessage({ content: contentParts as any }),
  ]

  const aiResponse = await model.invoke(messages)
  const text = extractModelText(aiResponse.content)
  const usage = buildUsage(
    aiResponse,
    `${params.systemPrompt || ''}\n${params.prompt}`,
    text,
    startedAt
  )

  return {
    text,
    provider,
    model: modelName,
    ...usage,
  }
}

/**
 * Invokes the validated vision model and safely extracts a JSON object/array.
 * Works consistently even on providers without strict structured JSON output mode.
 */
export async function invokeVisionJson<T = Record<string, unknown>>(params: {
  prompt: string
  images: Array<Pick<NormalizedImage, 'dataUrl'>>
  systemPrompt?: string
  scope?: BotScope
  temperature?: number
}): Promise<VisionCallResult & { data: T }> {
  const jsonInstruction =
    `${params.prompt}\n\nRespond with ONLY valid JSON. Do not include markdown fences or commentary.`

  const result = await invokeVisionText({
    ...params,
    prompt: jsonInstruction,
    temperature: params.temperature ?? 0.1,
  })

  const data = parseJsonSafely<T>(result.text)
  return { ...result, data }
}

/**
 * Sends a raw PDF buffer directly to a provider supporting native PDF vision (currently Gemini).
 * Throws 422 AI_PDF_VISION_UNSUPPORTED cleanly on providers that do not support native PDFs.
 */
export async function invokeNativePdfVision(params: {
  buffer: Buffer
  prompt: string
  systemPrompt?: string
  scope?: BotScope
  temperature?: number
}): Promise<VisionCallResult> {
  if (!params.buffer || params.buffer.byteLength === 0) {
    throw new AiError(400, 'PDF buffer is empty.', {
      code: 'AI_ATTACHMENT_EMPTY',
    })
  }

  const startedAt = Date.now()
  const { model, provider, modelName } = await resolveVisionModelInstance({
    scope: params.scope,
    requireNativePdf: true,
    temperature: params.temperature ?? 0.1,
  })

  const base64Pdf = params.buffer.toString('base64')
  const messages = [
    ...(params.systemPrompt ? [new SystemMessage(params.systemPrompt)] : []),
    new HumanMessage({
      content: [
        { type: 'text', text: params.prompt },
        {
          type: 'media',
          mimeType: 'application/pdf',
          data: base64Pdf,
        },
      ] as any,
    }),
  ]

  const aiResponse = await model.invoke(messages)
  const text = extractModelText(aiResponse.content)
  const usage = buildUsage(
    aiResponse,
    `${params.systemPrompt || ''}\n${params.prompt}`,
    text,
    startedAt
  )

  return {
    text,
    provider,
    model: modelName,
    ...usage,
  }
}

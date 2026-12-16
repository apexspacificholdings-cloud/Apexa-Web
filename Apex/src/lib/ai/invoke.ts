import {
  HumanMessage,
  SystemMessage,
  type BaseMessage,
  type MessageContent,
} from '@langchain/core/messages'
import type { z } from 'zod'
import { getModel, type Task } from './modelFactory'
import { AiError } from './errors'
import {
  buildAiCacheKey,
  getCachedAiResponse,
  setCachedAiResponse,
} from './cache'
import { assertNoOutputLeaks } from './guardrails'
import { recordAiAudit } from './observability'

const isParseError = (e: any) =>
  e?.name === 'OutputParserException' ||
  e?.lc_error_code === 'OUTPUT_PARSING_FAILURE'

export interface GenerateStructuredOptions<T> {
  task: Task
  auditTask: string
  userId?: string | null
  userRole: 'ADMIN' | 'AGENT' | 'PUBLIC'
  name: string
  system: string
  content: MessageContent
  modelSchema: z.ZodTypeAny
  final: z.ZodType<T>
  temperature?: number
  skipCache?: boolean
  cacheTtlMs?: number
  allowInternalTerms?: boolean
  useWebSearch?: boolean
  webSearchQuery?: string
}

/**
 * Central structured AI invocation pipeline:
 * 1. Resolves provider/model via modelFactory
 * 2. Checks short-TTL cache (if enabled)
 * 3. Invokes model.withStructuredOutput(modelSchema) with 1 automatic retry on validation failure
 * 4. Enforces output leak guardrails (assertNoOutputLeaks)
 * 5. Records latency, token usage, cacheHit, and status in AiAuditLog
 */
export async function generateStructured<T>(
  opts: GenerateStructuredOptions<T>
): Promise<T> {
  const startedAt = Date.now()
  const { model, provider, modelName } = await getModel(opts.task, {
    temperature: opts.temperature,
  })

  const cacheKey = opts.skipCache
    ? null
    : buildAiCacheKey({
        task: opts.auditTask,
        name: opts.name,
        provider,
        modelName,
        system: opts.system,
        content: { content: opts.content, useWebSearch: Boolean(opts.useWebSearch) },
      })

  if (cacheKey) {
    const cached = getCachedAiResponse<T>(cacheKey)
    if (cached !== null) {
      await recordAiAudit({
        userId: opts.userId,
        userRole: opts.userRole,
        task: opts.auditTask,
        provider,
        model: modelName,
        cacheHit: true,
        latencyMs: Date.now() - startedAt,
        status: 'SUCCESS',
      })
      return cached
    }
  }

  const structured = model.withStructuredOutput(opts.modelSchema as any, {
    name: opts.name,
    includeRaw: true,
  })

  const messages: BaseMessage[] = [
    new SystemMessage(opts.system),
    new HumanMessage({ content: opts.content }),
  ]

  let issue = ''
  let totalPromptTokens = 0
  let totalCompletionTokens = 0

  try {
    // Optional Web Search Grounding pass (Tavily first, then Gemini Google Search fallback)
    if (opts.useWebSearch) {
      let researchText = ''
      const tavilyKey = process.env.TAVILY_API_KEY?.trim()
      const searchQuery = (opts.webSearchQuery || '').trim()

      if (tavilyKey && searchQuery) {
        const tavilyCacheKey = buildAiCacheKey({
          task: 'tavily_search',
          name: 'tavily',
          provider: 'tavily',
          modelName: 'basic',
          system: '',
          content: searchQuery.toLowerCase(),
        })
        const cachedSearch = getCachedAiResponse<string>(tavilyCacheKey)
        if (cachedSearch) {
          researchText = cachedSearch
        } else {
          try {
            const tRes = await fetch('https://api.tavily.com/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(12_000),
              body: JSON.stringify({
                api_key: tavilyKey,
                query: searchQuery,
                search_depth: 'basic',
                max_results: 5,
              }),
            })
            if (tRes.ok) {
              const tData: any = await tRes.json()
              const results = Array.isArray(tData?.results) ? tData.results : []
              researchText = results
                .map(
                  (r: any, idx: number) =>
                    `[${idx + 1}] ${r.title || ''}\n${String(r.content || '').slice(0, 600)}`
                )
                .join('\n\n')
                .trim()
              if (researchText) {
                setCachedAiResponse(tavilyCacheKey, researchText, 30 * 60 * 1000)
              }
            }
          } catch (tavilyErr) {
            console.warn('[ai] Tavily web search skipped:', tavilyErr)
          }
        }
      }

      if (!researchText && provider === 'gemini' && typeof model.bindTools === 'function') {
        try {
          const groundedModel = model.bindTools([{ googleSearch: {} } as any])
          const researchPrompt = `Research the real estate development or property described below using Google Search.
Summarize ONLY verified architectural features, amenities, developer details, and neighborhood highlights as concise factual bullet points. Do not invent prices or yields.

${typeof opts.content === 'string' ? opts.content : JSON.stringify(opts.content)}`

          const researchRes: any = await groundedModel.invoke([
            new SystemMessage(
              'You are a real estate research analyst. Use Google Search to gather factual, verified details.'
            ),
            new HumanMessage(researchPrompt),
          ])

          const rUsage = researchRes?.usage_metadata
          if (typeof rUsage?.input_tokens === 'number') totalPromptTokens += rUsage.input_tokens
          if (typeof rUsage?.output_tokens === 'number') totalCompletionTokens += rUsage.output_tokens

          researchText =
            typeof researchRes?.content === 'string'
              ? researchRes.content.trim()
              : Array.isArray(researchRes?.content)
                ? researchRes.content
                    .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
                    .join('\n')
                    .trim()
                : ''
        } catch (searchErr) {
          console.warn('[ai] Web search grounding skipped, falling back to model context:', searchErr)
        }
      }

      if (researchText) {
        messages.push(
          new HumanMessage(
            `<web_research>\n${researchText}\n</web_research>\nUse ONLY verified facts from <web_research> and <context>. Match the true property type (e.g. apartment vs villa) and community tier; do NOT invent unverified finishes or amenities.`
          )
        )
      }
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res: any = await structured.invoke(messages)
        const usage = res?.raw?.usage_metadata
        if (typeof usage?.input_tokens === 'number') {
          totalPromptTokens += usage.input_tokens
        }
        if (typeof usage?.output_tokens === 'number') {
          totalCompletionTokens += usage.output_tokens
        }

        if (res?.parsed) {
          const check = opts.final.safeParse(res.parsed)
          if (check.success) {
            assertNoOutputLeaks(JSON.stringify(check.data), {
              allowInternalTerms: opts.allowInternalTerms,
            })

            if (cacheKey) {
              setCachedAiResponse(cacheKey, check.data, opts.cacheTtlMs)
            }

            await recordAiAudit({
              userId: opts.userId,
              userRole: opts.userRole,
              task: opts.auditTask,
              provider,
              model: modelName,
              cacheHit: false,
              latencyMs: Date.now() - startedAt,
              promptTokens: totalPromptTokens || null,
              completionTokens: totalCompletionTokens || null,
              status: 'SUCCESS',
            })

            return check.data
          }
          issue = check.error.issues
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; ')
        } else {
          issue = 'output did not match the required schema'
        }
      } catch (e) {
        if (!isParseError(e)) throw e
        issue = 'output was not valid structured data'
      }

      messages.push(
        new HumanMessage(
          `Your previous answer was rejected: ${issue}. Return a corrected answer that respects every length limit.`
        )
      )
    }

    throw new AiError(
      502,
      'The AI model returned an unusable answer. Please try again.',
      { code: 'AI_INVALID_STRUCTURED_OUTPUT' }
    )
  } catch (err) {
    const code =
      err instanceof AiError ? err.code : 'AI_UPSTREAM_ERROR'
    const status =
      err instanceof AiError && err.status === 502 ? 'REJECTED' : 'ERROR'

    await recordAiAudit({
      userId: opts.userId,
      userRole: opts.userRole,
      task: opts.auditTask,
      provider,
      model: modelName,
      cacheHit: false,
      latencyMs: Date.now() - startedAt,
      promptTokens: totalPromptTokens || null,
      completionTokens: totalCompletionTokens || null,
      status,
      errorCode: code,
    })

    throw err
  }
}

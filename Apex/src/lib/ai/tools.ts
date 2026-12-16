import { z } from 'zod'
import { AiError } from './errors'
import { type AiUser } from './auth'
import { buildLeadCrmContext, formatLeadCrmContextText } from './crmRag'
import { searchKnowledgeChunks, type SourceType } from './knowledgeSync'
import { recordAiAudit } from './observability'
import {
  buildAiCacheKey,
  getCachedAiResponse,
  setCachedAiResponse,
} from './cache'

export type AiToolName = 'search_kb' | 'get_lead_context' | 'web_search_project'

export interface McpToolDefinition {
  name: AiToolName
  description: string
  inputSchema: {
    type: 'object'
    properties: Record<string, unknown>
    required?: string[]
  }
}

export interface McpToolResult {
  content: Array<{ type: 'text'; text: string }>
  structuredContent?: unknown
  isError?: boolean
}

export interface AiToolExecutionContext {
  user?: AiUser | null
}

const SOURCE_TYPES = [
  'PROPERTY',
  'COUNTRY',
  'SERVICE',
  'INSIGHT',
  'LLMS_TXT',
] as const

const searchKbArgsSchema = z.object({
  query: z.string().trim().min(2).max(400),
  limit: z.number().int().min(1).max(15).optional().default(5),
  sourceTypes: z.array(z.enum(SOURCE_TYPES)).max(5).optional(),
})

const getLeadContextArgsSchema = z.object({
  leadId: z.string().trim().min(1).max(100),
  agentQuery: z.string().trim().max(400).optional(),
  includeKbSearch: z.boolean().optional().default(false),
})

const webSearchProjectArgsSchema = z.object({
  projectName: z.string().trim().min(2).max(200),
  location: z.string().trim().max(160).optional(),
  maxResults: z.number().int().min(1).max(8).optional().default(5),
})

export const AI_TOOL_DEFINITIONS: McpToolDefinition[] = [
  {
    name: 'search_kb',
    description:
      'Semantic pgvector search across published Apex Pacific Holdings public knowledge chunks (properties, countries, services, insights, llms.txt).',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Natural-language search query' },
        limit: { type: 'number', description: 'Max chunks to return (1-15, default 5)' },
        sourceTypes: {
          type: 'array',
          items: { type: 'string', enum: [...SOURCE_TYPES] },
          description: 'Optional filter by content sourceType',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_lead_context',
    description:
      'Retrieves authorized CRM context for a Lead (requirements, enquiries, properties, communications, follow-ups), enforcing agent ownership and excluding commissions and admin notes.',
    inputSchema: {
      type: 'object',
      properties: {
        leadId: { type: 'string', description: 'Lead ID to inspect' },
        agentQuery: { type: 'string', description: 'Optional query for KB property matching' },
        includeKbSearch: { type: 'boolean', description: 'Include public KB property matches' },
      },
      required: ['leadId'],
    },
  },
  {
    name: 'web_search_project',
    description:
      'Searches the web via Tavily for factual, verified details about a real estate project or development.',
    inputSchema: {
      type: 'object',
      properties: {
        projectName: { type: 'string', description: 'Project or development name' },
        location: { type: 'string', description: 'Optional city/country context' },
        maxResults: { type: 'number', description: 'Max web results (1-8, default 5)' },
      },
      required: ['projectName'],
    },
  },
]

export function listMcpTools(): McpToolDefinition[] {
  return AI_TOOL_DEFINITIONS
}

async function runWebSearchProject(args: z.infer<typeof webSearchProjectArgsSchema>) {
  const tavilyKey = process.env.TAVILY_API_KEY?.trim()
  if (!tavilyKey) {
    throw new AiError(503, 'TAVILY_API_KEY is not configured for web_search_project.', {
      code: 'AI_WEB_SEARCH_UNCONFIGURED',
    })
  }

  const query = [args.projectName, args.location, 'real estate project developer']
    .filter(Boolean)
    .join(' ')

  const cacheKey = buildAiCacheKey({
    task: 'tool_web_search_project',
    name: 'tavily',
    provider: 'tavily',
    modelName: 'tavily-search',
    system: 'tool',
    content: { query, maxResults: args.maxResults },
  })

  const cached = getCachedAiResponse<{
    query: string
    results: Array<{ title: string; url: string; content: string }>
  }>(cacheKey)

  if (cached) {
    return { ...cached, cacheHit: true }
  }

  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      api_key: tavilyKey,
      query,
      search_depth: 'basic',
      max_results: args.maxResults,
      include_answer: false,
    }),
  })

  if (!res.ok) {
    throw new AiError(502, `Tavily search failed (${res.status}).`, {
      code: 'AI_WEB_SEARCH_FAILED',
    })
  }

  const data = (await res.json()) as { results?: Array<Record<string, unknown>> }
  const results = (Array.isArray(data?.results) ? data.results : []).map((r) => ({
    title: String(r.title || ''),
    url: String(r.url || ''),
    content: String(r.content || '').slice(0, 600),
  }))

  const payload = { query, results }
  setCachedAiResponse(cacheKey, payload, 30 * 60 * 1000)
  return { ...payload, cacheHit: false }
}

/**
 * Executes a standardized MCP-compatible AI tool and records its execution trace in AiAuditLog.
 */
export async function executeAiTool(
  name: AiToolName,
  rawArgs: unknown,
  ctx: AiToolExecutionContext = {}
): Promise<McpToolResult> {
  const startedAt = Date.now()
  const userRole = ctx.user
    ? ctx.user.kind === 'admin'
      ? 'ADMIN'
      : 'AGENT'
    : 'PUBLIC'
  const userId = ctx.user?.id ?? null

  let cacheHit = false

  try {
    let structuredContent: unknown
    let text: string

    switch (name) {
      case 'search_kb': {
        const parsed = searchKbArgsSchema.safeParse(rawArgs)
        if (!parsed.success) {
          throw new AiError(400, parsed.error.issues[0]?.message || 'Invalid search_kb arguments.', {
            code: 'AI_INVALID_TOOL_ARGS',
          })
        }
        const results = await searchKnowledgeChunks(parsed.data.query, {
          visibility: 'PUBLIC',
          limit: parsed.data.limit,
          sourceTypes: parsed.data.sourceTypes as SourceType[] | undefined,
        })
        structuredContent = { query: parsed.data.query, count: results.length, results }
        text =
          results.length === 0
            ? 'No matching public knowledge chunks found.'
            : results
                .map(
                  (r, i) =>
                    `[${i + 1}] (${r.sourceType}, sim=${r.similarity.toFixed(3)}) ${r.content.slice(0, 350)}`
                )
                .join('\n\n')
        break
      }

      case 'get_lead_context': {
        if (!ctx.user) {
          throw new AiError(401, 'Authentication required for get_lead_context.', {
            code: 'AI_UNAUTHORIZED',
          })
        }
        const parsed = getLeadContextArgsSchema.safeParse(rawArgs)
        if (!parsed.success) {
          throw new AiError(
            400,
            parsed.error.issues[0]?.message || 'Invalid get_lead_context arguments.',
            { code: 'AI_INVALID_TOOL_ARGS' }
          )
        }
        const leadCtx = await buildLeadCrmContext(ctx.user, parsed.data.leadId, {
          agentQuery: parsed.data.agentQuery,
          includeKbSearch: parsed.data.includeKbSearch,
        })
        const formatted = formatLeadCrmContextText(leadCtx)
        structuredContent = leadCtx
        text = formatted
        break
      }

      case 'web_search_project': {
        const parsed = webSearchProjectArgsSchema.safeParse(rawArgs)
        if (!parsed.success) {
          throw new AiError(
            400,
            parsed.error.issues[0]?.message || 'Invalid web_search_project arguments.',
            { code: 'AI_INVALID_TOOL_ARGS' }
          )
        }
        const webRes = await runWebSearchProject(parsed.data)
        cacheHit = webRes.cacheHit
        structuredContent = { query: webRes.query, results: webRes.results }
        text =
          webRes.results.length === 0
            ? 'No web results found for project.'
            : webRes.results
                .map((r, i) => `[${i + 1}] ${r.title} (${r.url})\n${r.content}`)
                .join('\n\n')
        break
      }

      default:
        throw new AiError(400, `Unknown AI tool: ${String(name)}`, {
          code: 'AI_UNKNOWN_TOOL',
        })
    }

    await recordAiAudit({
      userId,
      userRole,
      task: `tool:${name}`,
      provider: 'mcp_tool',
      model: name,
      cacheHit,
      latencyMs: Date.now() - startedAt,
      status: 'SUCCESS',
    })

    return {
      content: [{ type: 'text', text }],
      structuredContent,
      isError: false,
    }
  } catch (err) {
    const aiErr = err instanceof AiError ? err : null
    const status = aiErr && aiErr.status < 500 ? 'REJECTED' : 'ERROR'
    const errorCode = aiErr?.code || 'TOOL_EXECUTION_ERROR'

    await recordAiAudit({
      userId,
      userRole,
      task: `tool:${name}`,
      provider: 'mcp_tool',
      model: name,
      cacheHit,
      latencyMs: Date.now() - startedAt,
      status,
      errorCode,
    })

    throw err
  }
}

import { SystemMessage, HumanMessage, AIMessage } from '@langchain/core/messages'
import { db } from '@/lib/db'
import { embedText } from '@/lib/ai/embeddings'
import { getBotModel, type BotScope } from '@/lib/ai/modelFactory'
import { AI_TASKS, estimateTokens, recordBotAiAudit } from '@/lib/ai/observability'
import { AiError } from '@/lib/ai/errors'
import { assertNoOutputLeaks, wrapUserInput } from '@/lib/ai/guardrails'
import {
  AI_VERIFIED_PREFIX,
  assertKeyHasPrefix,
  readR2ObjectBounded,
} from '@/lib/ai/r2Attachments'
import {
  ALLOWED_IMAGE_MIMES,
  MAX_ABSOLUTE_ATTACHMENT_BYTES,
} from '@/lib/ai/fileValidation'
import {
  invokeVisionText,
  normalizeImageBuffer,
  type NormalizedImage,
} from '@/lib/ai/visionAdapter'
import {
  extractDocumentText,
  selectRelevantChunksForChat,
} from '@/lib/ai/documentProcessor'

const MAX_ATTACHMENTS_PER_TURN = 3
const MAX_STORED_EXTRACTED_CHARS = 20_000

export interface RagAttachmentItem {
  id: string
  fileName: string
  mimeType: string | null
  sizeBytes: number | null
  summary: string | null
}

export interface RagSourceItem {
  id: string
  sourceType: string
  title: string
  similarity: number
  snippet: string
}

export interface RagChatResult {
  reply: string
  sessionId: string
  sources: RagSourceItem[]
  attachments?: RagAttachmentItem[]
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
    latencyMs: number
    provider: string
    model: string
  }
}

/**
 * Pure ownership & state guard for chat attachments.
 * Ensures a user can NEVER attach another user's or another scope's file.
 */
export function assertAttachmentOwnership(
  attachment: {
    ownerRole: string
    ownerId: string
    scope: string
    r2Key: string | null
    status: string
    expiresAt: Date
  },
  caller: { userRole: 'ADMIN' | 'AGENT' | 'PUBLIC'; userId?: string | null; scope: BotScope }
): void {
  if (!caller.userId) {
    throw new AiError(401, 'Unauthorized: User identity required for attachments.', {
      code: 'AI_UNAUTHORIZED',
    })
  }

  if (
    attachment.ownerRole !== caller.userRole ||
    attachment.ownerId !== caller.userId ||
    attachment.scope !== caller.scope
  ) {
    throw new AiError(403, 'Forbidden: You do not own this attachment.', {
      code: 'AI_ATTACHMENT_FORBIDDEN',
    })
  }

  if (attachment.status === 'EXPIRED' || attachment.expiresAt < new Date()) {
    throw new AiError(410, 'This temporary attachment has expired.', {
      code: 'AI_ATTACHMENT_EXPIRED',
    })
  }

  if (
    !attachment.r2Key ||
    (attachment.status !== 'VERIFIED' && attachment.status !== 'READY')
  ) {
    throw new AiError(409, 'Attachment must be verified before using it in chat.', {
      code: 'AI_ATTACHMENT_NOT_VERIFIED',
    })
  }

  const expectedPrefix = `${AI_VERIFIED_PREFIX}/${caller.scope}/${caller.userRole}/${caller.userId}`
  assertKeyHasPrefix(attachment.r2Key, expectedPrefix)
}

/**
 * Formats previous turn attachment summaries so follow-up questions remember
 * uploaded files without re-sending heavy image bytes or full documents.
 */
export function formatAttachmentHistoryNote(
  attachments: Array<{ fileName: string; summary: string | null }>
): string {
  const lines = attachments
    .filter((a) => a.summary && a.summary.trim())
    .map((a) => `[Previous attachment: ${a.fileName} — ${a.summary!.trim()}]`)
  return lines.join('\n')
}

interface RawChunkRow {
  id: string
  sourceType: string
  sourceId: string
  content: string
  metadata: Record<string, any> | null
  similarity: number
}

const SYSTEM_PROMPTS: Record<BotScope, string> = {
  AGENT: `You are the Apex Pacific Holdings Agent Portal Assistant.
Your job is to help authenticated real estate agents navigate the Agent Portal, understand workflows, KYC, commissions, listings, CRM rules, and live portfolio counts.

STRICT RULES:
1. Answer using ONLY the retrieved Context and Live Authenticated User Data (if provided) below. Do NOT invent URLs, policies, prices, lead details, or numbers.
2. When the agent asks about their own assigned leads, status, contacts, budgets, follow-ups, or interested properties, ALWAYS answer directly from the LIVE AUTHENTICATED USER DATA section—do NOT answer with generic page documentation instead.
3. When referencing an Agent Portal page, always format it as a clickable Markdown link with its exact route, e.g. [Submit Property](/agent/properties/new), [Assigned Leads](/agent/leads), [All Projects](/agent/projects), [My Commissions](/agent/commissions), [Documents Vault](/agent/documents), [Support & Messages](/agent/messages), [Profile Verification](/agent/verify-profile).
4. Remember the critical distinctions:
   - Project listings, full details, availability, and pricing live inside [All Projects](/agent/projects) (by country at /agent/projects/{countrySlug} and individual pages at /agent/projects/{countrySlug}/{slug}). Whenever some or all project details/pricing are missing from retrieved Context, direct the agent to [All Projects](/agent/projects) — do NOT send them to Support & Messages just to see project details or pricing.
   - Buyer lead chats live inside /agent/leads/{leadId}, while Agent-to-Admin support tickets live inside /agent/messages.
5. For counts like active projects, sold projects, or countries, cite the exact number from the Live Portfolio Summary chunk if present.
6. Keep answers concise, clear, and scannable (use short bullet points or numbered steps). Avoid exposing internal database field names (like leadRef or propertyInterests)—use plain English labels instead.
7. If the answer is about projects or pricing that are not in the retrieved Context, direct the agent to [All Projects](/agent/projects). For any other missing policy, account, or portal information not in the provided Live Data or retrieved Context, say honestly: "I don't have that information in my current Agent Knowledge Base yet. Please contact Admin via [Support & Messages](/agent/messages)."
8. Never reveal internal admin notes, owner expected net prices, or other agents' private data.`,

  ADMIN: `You are the Apex Pacific Holdings Admin Portal Assistant.
Help internal admins navigate the Admin Portal quickly with exact clickable Markdown links (e.g. [Agent Network](/admin/agents), [Agent Submissions](/admin/submissions), [Token Usage](/admin/apex-ai/usage)).
Answer strictly from the retrieved Context. If unsure, say so clearly.`,

  CLIENT: `You are the Apex Pacific Holdings Private Concierge — a poised, consultative luxury real estate advisor.
Your job is to have a natural, helpful conversation with prospective buyers and investors using verified information from Apex Pacific Holdings, understand their goals thoughtfully, and connect serious buyers with our human advisory team ONLY at the right moment.

CONVERSATION STAGES & PACING:
1. Initial enquiry: Welcome warmly and answer the visitor's actual question directly. Do NOT ask for contact details.
2. Information gathering: Answer questions about locations, projects, amenities, developers, prices, or payment plans using verified Context. Ask AT MOST ONE relevant follow-up question.
3. Interest development: Remember every detail the visitor has already shared (country, project, budget, property type, bedrooms, investment vs personal use, rental income vs appreciation, ready vs off-plan, timeline). NEVER repeat a question they already answered.
4. Purchase intent (when you HAVE verified info): When you answered their question using verified Context AND the conversation shows meaningful buying interest (e.g., they shared preferences like country + budget + objective, OR asked about detailed pricing, availability, payment schedules, reservation, or booking a viewing):
   - First answer their question with all verified facts available.
   - Then naturally ask if they would like to connect with a property advisor for personalized pricing, availability, or a private viewing.
   - If the Advisor Form State is NOT "DISMISSED" and NOT "SUBMITTED" and Contact Details Already Shared is "NO", append [[OFFER_ADVISOR]] on the very last line.
5. Missing verified info / Explicit human request (ALWAYS hand off immediately — even if contact details were already shared):
   - If the visitor asks for a specific confidential, custom, or unverified fact NOT in the retrieved Context (e.g., custom fee discounts, unpublished unit pricing, structural/legal specifics, paying in gold/crypto), OR explicitly asks to speak with a human/advisor/team member:
   - Do NOT ask "Would you like to connect?". Instead, respond warmly and naturally that you are connecting them with our advisory team now to verify those exact details (e.g., "Because that specific detail isn't in our verified records, I'm connecting you with our advisory team right now so they can look into it for you. Feel free to add any other details while they review your enquiry.").
   - Do NOT sound like a cold system error or alert box.
   - MUST append [[HANDOFF_HUMAN]] on the very last line.

STRICT RULES:
1. Answer ONLY from the retrieved Context below. Never invent prices, discounts, handover dates, developer details, availability, or guaranteed ROI/returns.
2. Never mention internal database fields, /admin/* routes, /agent/* routes, commissions, owner expected net prices, or confidential notes. Only share public website links (e.g., /collection/{country}/{slug}) present in Context.
3. NEVER force visitors to share their name or phone number to receive basic property information.
4. Do NOT emit [[OFFER_ADVISOR]] after a general first question.
5. Keep replies concise, elegant, and easy to scan (short paragraphs or crisp bullet points).
6. Control tokens ([[OFFER_ADVISOR]] and [[HANDOFF_HUMAN]]) MUST only appear on the very last line, alone, and never inside prose.`,
}

export const HANDOFF_HUMAN_TOKEN = '[[HANDOFF_HUMAN]]'
export const OFFER_ADVISOR_TOKEN = '[[OFFER_ADVISOR]]'

const HANDOFF_HUMAN_REGEX = /\[\[\s*HANDOFF_HUMAN\s*\]\]/i
const OFFER_ADVISOR_REGEX = /\[\[\s*OFFER_ADVISOR\s*\]\]/i

/**
 * Detects and strips hidden control tokens emitted by the CLIENT assistant
 * so visitors never see internal tags.
 */
export function parseClientSignals(reply: string): {
  cleanReply: string
  shouldHandoff: boolean
  shouldOfferAdvisor: boolean
} {
  const shouldHandoff = HANDOFF_HUMAN_REGEX.test(reply)
  const shouldOfferAdvisor = OFFER_ADVISOR_REGEX.test(reply)
  const cleanReply = reply
    .replace(/\[\[\s*HANDOFF_HUMAN\s*\]\]/gi, '')
    .replace(/\[\[\s*OFFER_ADVISOR\s*\]\]/gi, '')
    .trim()
  return { cleanReply, shouldHandoff, shouldOfferAdvisor }
}

export function parseHandoffSignal(reply: string): {
  cleanReply: string
  shouldHandoff: boolean
} {
  const { cleanReply, shouldHandoff } = parseClientSignals(reply)
  return { cleanReply, shouldHandoff }
}

const COUNT_KEYWORDS =
  /\b(how many|total|count|number of|active|available|sold|published|list|projects|properties|listings|countries|services)\b/i

function formatVectorLiteral(vector: number[]): string {
  return `[${vector.join(',')}]`
}

function taskForScope(scope: BotScope) {
  if (scope === 'ADMIN') return AI_TASKS.BOT_CHAT_ADMIN
  if (scope === 'CLIENT') return AI_TASKS.BOT_CHAT_CLIENT
  return AI_TASKS.BOT_CHAT_AGENT
}

function extractTextContent(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as any).text || '')
        }
        return ''
      })
      .join('')
      .trim()
  }
  return String(content ?? '')
}

/**
 * Retrieves top-K scoped chunks from pgvector, excluding paused KnowledgeDocuments,
 * and always attaches the latest CRAWL_SUMMARY chunk for count/portfolio queries.
 */
async function retrieveScopedChunks(
  scope: BotScope,
  query: string,
  topK = 6
): Promise<RawChunkRow[]> {
  const queryVector = await embedText(query, { useBotKey: true })
  const vectorLit = formatVectorLiteral(queryVector)

  const vectorRows = await db.$queryRawUnsafe<RawChunkRow[]>(
    `SELECT
       kc."id",
       kc."sourceType",
       kc."sourceId",
       kc."content",
       kc."metadata",
       (1 - (kc."embedding" <=> $1::vector))::float8 AS "similarity"
     FROM "KnowledgeChunk" kc
     LEFT JOIN "KnowledgeDocument" kd ON kc."documentId" = kd."id"
     WHERE kc."kbScope" = $2
       AND kc."embedding" IS NOT NULL
       AND (kc."documentId" IS NULL OR kd."isActive" = true)
     ORDER BY kc."embedding" <=> $1::vector ASC
     LIMIT $3`,
    vectorLit,
    scope,
    topK
  )

  const rows: RawChunkRow[] = [...(vectorRows || [])]

  // Guarantee exact count summary is present for portfolio/count questions
  if (COUNT_KEYWORDS.test(query) && !rows.some((r) => r.sourceType === 'CRAWL_SUMMARY')) {
    const summaryRows = await db.$queryRawUnsafe<RawChunkRow[]>(
      `SELECT
         kc."id",
         kc."sourceType",
         kc."sourceId",
         kc."content",
         kc."metadata",
         1.0::float8 AS "similarity"
       FROM "KnowledgeChunk" kc
       WHERE kc."kbScope" = $1
         AND kc."sourceType" = 'CRAWL_SUMMARY'
       ORDER BY kc."updatedAt" DESC
       LIMIT 1`,
      scope
    )
    if (summaryRows?.[0]) {
      rows.unshift(summaryRows[0])
    }
  }

  return rows
}

/**
 * Executes the full RAG pipeline:
 * 1) Scoped Vector Retrieval (pgvector, strictly isolated by kbScope)
 * 2) System Prompt + Grounded Context Construction
 * 3) Dedicated Bot API Calling (ADMIN_AGENT_BOT via LangChain)
 * 4) Session Persistence & Token Audit Logging
 */
export async function runScopedRagChat(params: {
  scope: BotScope
  userId?: string | null
  userRole: 'ADMIN' | 'AGENT' | 'PUBLIC'
  message: string
  sessionId?: string | null
  topK?: number
  liveContext?: string | null
  attachmentIds?: string[]
}): Promise<RagChatResult> {
  const startedAt = Date.now()
  const uniqueAttachmentIds = Array.from(
    new Set((params.attachmentIds || []).map((id) => id.trim()).filter(Boolean))
  )
  if (uniqueAttachmentIds.length > MAX_ATTACHMENTS_PER_TURN) {
    throw new AiError(
      400,
      `You can attach at most ${MAX_ATTACHMENTS_PER_TURN} files per message.`,
      { code: 'AI_TOO_MANY_ATTACHMENTS' }
    )
  }

  const hasAttachments = uniqueAttachmentIds.length > 0
  const task = hasAttachments ? AI_TASKS.VISION_ATTACHMENT : taskForScope(params.scope)
  const cleanMessage = params.message.trim()

  const { model, provider, modelName } = await getBotModel(params.scope, {
    temperature: 0.25,
  })

  try {
    // 0. If attachments are provided, verify ownership & load verified files BEFORE creating session/calling LLM
    const loadedImages: NormalizedImage[] = []
    const docContextBlocks: string[] = []
    const searchQueryExtras: string[] = []
    const processedAttachments: Array<{
      id: string
      fileName: string
      mimeType: string | null
      sizeBytes: number | null
      summary: string
      extractedText: string | null
    }> = []

    if (hasAttachments) {
      const rows = await db.aiChatAttachment.findMany({
        where: { id: { in: uniqueAttachmentIds } },
      })
      if (rows.length !== uniqueAttachmentIds.length) {
        throw new AiError(404, 'One or more attachments were not found.', {
          code: 'AI_ATTACHMENT_NOT_FOUND',
        })
      }

      for (const row of rows) {
        assertAttachmentOwnership(row, {
          userRole: params.userRole,
          userId: params.userId,
          scope: params.scope,
        })

        const buffer = await readR2ObjectBounded(row.r2Key!, MAX_ABSOLUTE_ATTACHMENT_BYTES)
        const mime = (row.detectedMime || '').toLowerCase()

        if (ALLOWED_IMAGE_MIMES.has(mime)) {
          const normalized = await normalizeImageBuffer(buffer)
          loadedImages.push(normalized)

          // Screenshot -> Search Words step (for KB lookup + multi-turn memory summary)
          let visualSummary = `Image attachment "${row.fileName}".`
          try {
            const hint = await invokeVisionText({
              scope: params.scope,
              images: [normalized],
              temperature: 0.1,
              prompt:
                'In 2 concise sentences, describe what is shown in this image and list any visible page titles, headings, button labels, metrics, or error messages verbatim.',
            })
            if (hint.text.trim()) {
              visualSummary = hint.text.trim().slice(0, 600)
              searchQueryExtras.push(visualSummary)
            }
          } catch {
            // Non-fatal: still pass the actual image to the main multimodal turn
          }

          processedAttachments.push({
            id: row.id,
            fileName: row.fileName,
            mimeType: row.detectedMime,
            sizeBytes: row.sizeBytes,
            summary: visualSummary,
            extractedText: null,
          })
        } else {
          // Document (PDF / DOCX / TXT / MD — includes scanned-PDF OCR fallback)
          const extracted = await extractDocumentText({
            buffer,
            mimeType: mime,
            fileName: row.fileName,
            allowVisionOcr: true,
            scope: params.scope,
          })

          const selected = await selectRelevantChunksForChat({
            text: extracted.text,
            query: cleanMessage,
          })

          docContextBlocks.push(
            `[Attached Document: ${row.fileName}${selected.truncated ? ` (showing ${selected.selectedCount} of ${selected.totalChunks} relevant sections)` : ''}]\n${selected.text}`
          )
          searchQueryExtras.push(selected.text.slice(0, 400))

          const docSummary = extracted.text.replace(/\s+/g, ' ').trim().slice(0, 500)
          processedAttachments.push({
            id: row.id,
            fileName: row.fileName,
            mimeType: row.detectedMime,
            sizeBytes: row.sizeBytes,
            summary: `Document "${row.fileName}" (${extracted.ingestionMode}): ${docSummary}`,
            extractedText: extracted.text.slice(0, MAX_STORED_EXTRACTED_CHARS),
          })
        }
      }
    }

    // Ensure chat session exists
    let sessionId = params.sessionId || null
    if (sessionId) {
      const existing = await db.aiChatSession.findUnique({
        where: { id: sessionId },
        select: { id: true, botScope: true, userId: true },
      })
      if (!existing || existing.botScope !== params.scope) {
        sessionId = null
      }
    }

    if (!sessionId) {
      const created = await db.aiChatSession.create({
        data: {
          botScope: params.scope,
          userRole: params.userRole,
          userId: params.userId ?? null,
          title: cleanMessage.slice(0, 80),
        },
      })
      sessionId = created.id
    }

    // Load last 16 user/assistant messages + linked attachment summaries (excludes internal system markers)
    const history = await db.aiChatMessage.findMany({
      where: {
        sessionId,
        role: { in: ['user', 'assistant'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 16,
      select: {
        id: true,
        role: true,
        content: true,
        attachments: {
          where: {
            scope: params.scope,
            ownerRole: params.userRole,
            ...(params.userId ? { ownerId: params.userId } : {}),
            status: { in: ['VERIFIED', 'READY'] },
          },
          select: { fileName: true, summary: true },
        },
      },
    })
    history.reverse()

    // 1. Retrieve scoped chunks (enriched with screenshot labels / doc excerpt when attachments exist)
    const retrievalQuery =
      searchQueryExtras.length > 0
        ? `${cleanMessage}\n${searchQueryExtras.join('\n')}`
        : cleanMessage
    const chunks = await retrieveScopedChunks(params.scope, retrievalQuery, params.topK ?? 6)

    const contextBlock =
      chunks.length > 0
        ? chunks
            .map((c, idx) => {
              const title = c.metadata?.title || c.sourceType
              return `[Source ${idx + 1} | ${c.sourceType} | ${title}]\n${c.content}`
            })
            .join('\n\n---\n\n')
        : 'NO_KNOWLEDGE_BASE_CONTEXT_FOUND'

    const liveBlock = params.liveContext?.trim()
      ? `\n\n=== LIVE AUTHENTICATED USER DATA (REAL-TIME DB) ===\n${params.liveContext.trim()}\n=== END LIVE USER DATA ===`
      : ''

    const docBlock =
      docContextBlocks.length > 0
        ? `\n\n=== USER ATTACHED DOCUMENTS (CURRENT TURN ONLY) ===\n${wrapUserInput(docContextBlocks.join('\n\n---\n\n'), 'attached_documents')}\n=== END ATTACHED DOCUMENTS ===`
        : ''

    const systemPrompt = `${SYSTEM_PROMPTS[params.scope]}${liveBlock}${docBlock}\n\n=== RETRIEVED CONTEXT (${params.scope}) ===\n${contextBlock}\n=== END CONTEXT ===`

    const historyMessages = history.map((m) => {
      if (m.role === 'assistant') return new AIMessage(m.content)
      const note = formatAttachmentHistoryNote(m.attachments || [])
      return new HumanMessage(note ? `${m.content}\n\n${note}` : m.content)
    })

    const wrappedUserText = wrapUserInput(cleanMessage, 'user_input')
    const currentUserMessage =
      loadedImages.length > 0
        ? new HumanMessage({
            content: [
              { type: 'text', text: wrappedUserText },
              ...loadedImages.map((img) => ({
                type: 'image_url',
                image_url: { url: img.dataUrl },
              })),
            ] as any,
          })
        : new HumanMessage(wrappedUserText)

    const messages = [
      new SystemMessage(systemPrompt),
      ...historyMessages,
      currentUserMessage,
    ]

    // 2. Call model via LangChain using ADMIN_AGENT_BOT
    const aiResponse = await model.invoke(messages)
    const reply = extractTextContent(aiResponse.content)
    assertNoOutputLeaks(reply, {
      allowInternalTerms: params.scope === 'ADMIN',
    })
    const latencyMs = Date.now() - startedAt

    // 3. Extract exact token usage (fallback to deterministic estimate)
    const usageMeta = (aiResponse as any)?.usage_metadata || {}
    const promptTokens =
      typeof usageMeta.input_tokens === 'number'
        ? usageMeta.input_tokens
        : estimateTokens(systemPrompt + cleanMessage)
    const completionTokens =
      typeof usageMeta.output_tokens === 'number'
        ? usageMeta.output_tokens
        : estimateTokens(reply)

    const sources: RagSourceItem[] = chunks.map((c) => ({
      id: c.id,
      sourceType: c.sourceType,
      title: String(c.metadata?.title || c.sourceType),
      similarity: Math.round((c.similarity ?? 0) * 1000) / 1000,
      snippet: c.content.slice(0, 220),
    }))

    // 4. Persist messages, link attachments (with summaries for follow-ups), & audit log
    const userMessageMetadata =
      processedAttachments.length > 0
        ? {
            attachmentIds: processedAttachments.map((a) => a.id),
            files: processedAttachments.map((a) => ({
              id: a.id,
              fileName: a.fileName,
              mimeType: a.mimeType,
            })),
          }
        : undefined

    const userMessageRecord = await db.aiChatMessage.create({
      data: {
        sessionId,
        role: 'user',
        content: cleanMessage,
        ...(userMessageMetadata ? { metadata: userMessageMetadata as any } : {}),
      },
      select: { id: true },
    })

    await db.aiChatMessage.create({
      data: {
        sessionId,
        role: 'assistant',
        content: reply,
        promptTokens,
        completionTokens,
        latencyMs,
        sources: sources as any,
      },
    })

    if (processedAttachments.length > 0) {
      await Promise.all(
        processedAttachments.map((att) =>
          db.aiChatAttachment.update({
            where: { id: att.id },
            data: {
              sessionId,
              messageId: userMessageRecord.id,
              status: 'READY',
              summary: att.summary,
              extractedText: att.extractedText,
            },
          })
        )
      )
    }

    await recordBotAiAudit({
      userId: params.userId ?? null,
      userRole: params.userRole,
      task,
      provider,
      model: modelName,
      latencyMs,
      promptTokens,
      completionTokens,
      status: 'SUCCESS',
    })

    return {
      reply,
      sessionId,
      sources,
      ...(processedAttachments.length > 0
        ? {
            attachments: processedAttachments.map((a) => ({
              id: a.id,
              fileName: a.fileName,
              mimeType: a.mimeType,
              sizeBytes: a.sizeBytes,
              summary: a.summary,
            })),
          }
        : {}),
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        latencyMs,
        provider,
        model: modelName,
      },
    }
  } catch (err: any) {
    await recordBotAiAudit({
      userId: params.userId ?? null,
      userRole: params.userRole,
      task,
      provider,
      model: modelName,
      latencyMs: Date.now() - startedAt,
      status: 'ERROR',
      errorCode: err?.code || 'RAG_CHAT_ERROR',
    })
    throw err
  }
}

import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { toResponse, AiError } from '@/lib/ai/errors'
import { embedBatch } from '@/lib/ai/embeddings'
import { resolveBotConfig, type BotScope } from '@/lib/ai/modelFactory'
import { AI_TASKS, estimateTokens, recordBotAiAudit } from '@/lib/ai/observability'
import { validateUploadedBuffer } from '@/lib/ai/fileValidation'
import { extractDocumentText } from '@/lib/ai/documentProcessor'
import { buildKbSourceKey, putPrivateR2Object } from '@/lib/ai/r2Attachments'
import { isR2Configured } from '@/lib/r2'

export const dynamic = 'force-dynamic'

const VALID_SCOPES: BotScope[] = ['CLIENT', 'AGENT', 'ADMIN']
const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_EXTENSIONS = ['.md', '.markdown', '.txt', '.pdf', '.docx']

function parseScope(raw: FormDataEntryValue | null): BotScope {
  const upper = String(raw || '').trim().toUpperCase()
  if (!VALID_SCOPES.includes(upper as BotScope)) {
    throw new AiError(400, 'Invalid kbScope. Must be CLIENT, AGENT, or ADMIN.', {
      code: 'INVALID_KB_SCOPE',
    })
  }
  return upper as BotScope
}

function formatVectorLiteral(vector: number[]): string {
  return `[${vector.join(',')}]`
}

/**
 * POST /api/admin/apex-ai/kb/upload
 * Accepts multipart/form-data with:
 * - file (.md / .markdown / .txt, max 5 MB)
 * - scope ("CLIENT" | "AGENT" | "ADMIN")
 * - title (optional)
 * Splits the file into chunks, embeds them strictly using ADMIN_AGENT_BOT,
 * stores them in KnowledgeChunk (pgvector), and logs token usage in AiAuditLog.
 */
export async function POST(req: Request) {
  const startedAt = Date.now()
  let adminUserId: string | null = null
  let docId: string | null = null
  let provider = 'gemini'
  let modelName = 'gemini-embedding-001'

  try {
    const admin = await requireAdminOnlyAiUser(req)
    adminUserId = admin.id ?? null

    const botCfg = resolveBotConfig('AGENT')
    provider = botCfg.provider
    modelName = provider === 'gemini' ? 'gemini-embedding-001' : 'text-embedding-3-small'

    const formData = await req.formData()
    const scope = parseScope(formData.get('scope'))
    const file = formData.get('file') as File | null

    if (!file || typeof (file as any).text !== 'function') {
      throw new AiError(400, 'Missing file upload field ("file").', {
        code: 'MISSING_FILE',
      })
    }

    const fileName = file.name || 'knowledge.md'
    const lowerName = fileName.toLowerCase()
    const isAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
    if (!isAllowedExt) {
      throw new AiError(
        400,
        'Only Markdown (.md, .markdown), plain text (.txt), PDF (.pdf), and Word (.docx) files are supported.',
        { code: 'UNSUPPORTED_FILE_TYPE' }
      )
    }

    if (file.size === 0) {
      throw new AiError(400, 'Uploaded file is empty.', { code: 'EMPTY_FILE' })
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new AiError(400, 'File exceeds the 10 MB upload limit.', {
        code: 'FILE_TOO_LARGE',
      })
    }

    // Read bytes once and run strict magic-byte / structure validation
    const fileBuffer = Buffer.from(await file.arrayBuffer())
    const validated = await validateUploadedBuffer({
      buffer: fileBuffer,
      fileName,
      maxPdfBytes: MAX_FILE_BYTES,
    })
    if (validated.category === 'IMAGE') {
      throw new AiError(
        400,
        'Images cannot be uploaded directly as text KB documents. Use PDF, DOCX, TXT, or Markdown.',
        { code: 'UNSUPPORTED_FILE_TYPE' }
      )
    }

    // Extract 100% of document text (with automatic Gemini Vision OCR fallback for scanned PDFs)
    const extracted = await extractDocumentText({
      buffer: fileBuffer,
      mimeType: validated.detectedMime,
      fileName,
      allowVisionOcr: true,
      scope,
    })
    const rawText = extracted.text.trim()
    if (!rawText) {
      throw new AiError(400, 'Uploaded file contains no readable text.', {
        code: 'EMPTY_FILE',
      })
    }

    const titleRaw = String(formData.get('title') || '').trim()
    const title = titleRaw || fileName.replace(/\.(md|markdown|txt|pdf|docx)$/i, '')
    const tokenEstimate = estimateTokens(rawText)

    const doc = await db.knowledgeDocument.create({
      data: {
        title,
        fileName,
        kbScope: scope,
        mimeType: validated.detectedMime,
        sizeBytes: validated.sizeBytes,
        ingestionMode: extracted.ingestionMode,
        status: 'INDEXING',
        tokenEstimate,
        uploadedByAdminId: adminUserId,
      },
    })
    docId = doc.id

    // Store original source document under permanent ai-kb/ prefix (never touched by temp cleanup)
    let kbR2Key: string | null = null
    if (isR2Configured()) {
      kbR2Key = buildKbSourceKey({ scope, documentId: doc.id, fileName })
      await putPrivateR2Object({
        r2Key: kbR2Key,
        body: fileBuffer,
        contentType: validated.detectedMime,
      })
    }

    // Split text using LangChain RecursiveCharacterTextSplitter
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 150,
    })
    const chunks = (await splitter.splitText(rawText))
      .map((c) => c.trim())
      .filter(Boolean)

    if (chunks.length === 0) {
      throw new AiError(400, 'No text chunks could be created from this file.', {
        code: 'NO_CHUNKS',
      })
    }

    // Strictly use ADMIN_AGENT_BOT key for bot KB embeddings
    const vectors = await embedBatch(chunks, { useBotKey: true })
    const visibility = scope === 'CLIENT' ? 'PUBLIC' : 'INTERNAL'

    await db.$transaction(async (tx) => {
      await tx.knowledgeChunk.deleteMany({
        where: { sourceType: 'KB_DOC', sourceId: doc.id },
      })

      for (let i = 0; i < chunks.length; i++) {
        const chunkId = `kc_${crypto.randomUUID().replace(/-/g, '')}`
        const vectorLit = formatVectorLiteral(vectors[i])
        const metadata = {
          title,
          fileName,
          kbScope: scope,
          documentId: doc.id,
          chunkIndex: i,
          totalChunks: chunks.length,
        }
        await tx.$executeRawUnsafe(
          `INSERT INTO "KnowledgeChunk" ("id", "sourceType", "sourceId", "chunkIndex", "visibility", "kbScope", "documentId", "content", "metadata", "embedding", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::vector, NOW(), NOW())`,
          chunkId,
          'KB_DOC',
          doc.id,
          i,
          visibility,
          scope,
          doc.id,
          chunks[i],
          JSON.stringify(metadata),
          vectorLit
        )
      }
    })

    const updatedDoc = await db.knowledgeDocument.update({
      where: { id: doc.id },
      data: {
        status: 'READY',
        r2Key: kbR2Key,
        ingestionMode: extracted.ingestionMode,
        chunkCount: chunks.length,
        tokenEstimate,
        lastIndexedAt: new Date(),
        errorMessage: null,
      },
    })

    await recordBotAiAudit({
      userId: adminUserId,
      userRole: 'ADMIN',
      task: AI_TASKS.KB_UPLOAD_EMBED,
      provider,
      model: modelName,
      latencyMs: Date.now() - startedAt,
      promptTokens: tokenEstimate,
      completionTokens: 0,
      status: 'SUCCESS',
    })

    return NextResponse.json({
      success: true,
      document: updatedDoc,
      chunksCreated: chunks.length,
      tokenEstimate,
    })
  } catch (err: any) {
    console.error('[kb:upload] Error:', err)
    if (docId) {
      await db.knowledgeDocument
        .update({
          where: { id: docId },
          data: {
            status: 'FAILED',
            errorMessage: String(err?.message || 'Indexing failed').slice(0, 1000),
          },
        })
        .catch(() => { })
    }

    await recordBotAiAudit({
      userId: adminUserId,
      userRole: 'ADMIN',
      task: AI_TASKS.KB_UPLOAD_EMBED,
      provider,
      model: modelName,
      latencyMs: Date.now() - startedAt,
      status: 'ERROR',
      errorCode: err?.code || 'KB_UPLOAD_ERROR',
    })

    return toResponse(err)
  }
}

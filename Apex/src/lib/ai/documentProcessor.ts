import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { AiError } from '@/lib/ai/errors'
import { invokeNativePdfVision, type VisionCallResult } from '@/lib/ai/visionAdapter'
import type { BotScope } from '@/lib/ai/modelFactory'
import { DOCX_MIME } from '@/lib/ai/fileValidation'

export const SPARSE_PDF_CHARS_PER_PAGE = 50
export const DEFAULT_CHAT_DOC_MAX_CHARS = 15_000

const OCR_SYSTEM_PROMPT =
  'You are a precise document OCR and transcription engine. Extract all readable text, headings, numbers, and table contents accurately in plain text/Markdown. Preserve original order and structure. Do not invent or summarize content.'

const OCR_USER_PROMPT =
  'Transcribe ALL readable text from every page of this PDF document accurately, including tables, labels, dates, amounts, and clauses.'

export type DocumentIngestionMode = 'TEXT_EXTRACTION' | 'VISION_OCR'

export interface ExtractedDocumentResult {
  text: string
  ingestionMode: DocumentIngestionMode
  pageCount: number | null
  ocrUsage: Pick<
    VisionCallResult,
    'provider' | 'model' | 'promptTokens' | 'completionTokens' | 'latencyMs'
  > | null
}

/**
 * Determines whether a PDF's extracted text is too sparse (indicating a scanned/image-only PDF).
 * Default threshold: < 50 non-whitespace characters per page.
 */
export function isSparsePdfText(
  text: string,
  pageCount: number | null | undefined,
  thresholdCharsPerPage = SPARSE_PDF_CHARS_PER_PAGE
): boolean {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim()
  if (!cleaned) return true
  const pages = pageCount && pageCount > 0 ? pageCount : 1
  return cleaned.length / pages < thresholdCharsPerPage
}

/**
 * Extracts readable text from a verified PDF, DOCX, TXT, or Markdown buffer.
 * - Normal text PDFs / DOCX / TXT / MD are extracted locally (zero AI token cost).
 * - Scanned/image-only PDFs (< 50 chars/page) automatically fall back to native PDF Vision OCR
 *   when allowVisionOcr is true and the configured provider supports native PDFs (currently Gemini).
 */
export async function extractDocumentText(params: {
  buffer: Buffer
  mimeType: string
  fileName: string
  allowVisionOcr?: boolean
  scope?: BotScope
}): Promise<ExtractedDocumentResult> {
  const { buffer, mimeType, fileName, allowVisionOcr = true, scope } = params
  const lowerMime = (mimeType || '').toLowerCase().trim()
  const lowerName = (fileName || '').toLowerCase().trim()

  // 1. PDF (text extraction first, optional Vision OCR fallback for scanned PDFs)
  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    let parsedText = ''
    let pageCount: number | null = null

    try {
      // Import lib/pdf-parse directly to avoid pdf-parse's debug-mode test file read
      const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default
      const result = await pdfParse(buffer)
      parsedText = String(result?.text || '').replace(/\r\n/g, '\n').trim()
      pageCount = typeof result?.numpages === 'number' ? result.numpages : null
    } catch {
      throw new AiError(400, 'PDF appears corrupt, encrypted, or unreadable.', {
        code: 'AI_PDF_CORRUPT',
      })
    }

    if (!isSparsePdfText(parsedText, pageCount)) {
      return {
        text: parsedText,
        ingestionMode: 'TEXT_EXTRACTION',
        pageCount,
        ocrUsage: null,
      }
    }

    if (!allowVisionOcr) {
      throw new AiError(
        400,
        'PDF appears to be scanned/image-only and contains almost no extractable text.',
        { code: 'AI_PDF_SCANNED_UNSUPPORTED' }
      )
    }

    const ocr = await invokeNativePdfVision({
      buffer,
      systemPrompt: OCR_SYSTEM_PROMPT,
      prompt: OCR_USER_PROMPT,
      scope,
      temperature: 0.1,
    })

    const ocrText = ocr.text.replace(/\r\n/g, '\n').trim()
    if (!ocrText) {
      throw new AiError(400, 'No readable text could be extracted from this scanned PDF.', {
        code: 'EMPTY_FILE',
      })
    }

    return {
      text: ocrText,
      ingestionMode: 'VISION_OCR',
      pageCount,
      ocrUsage: {
        provider: ocr.provider,
        model: ocr.model,
        promptTokens: ocr.promptTokens,
        completionTokens: ocr.completionTokens,
        latencyMs: ocr.latencyMs,
      },
    }
  }

  // 2. DOCX
  if (lowerMime === DOCX_MIME || lowerName.endsWith('.docx')) {
    try {
      const mammoth = await import('mammoth')
      const result = await mammoth.extractRawText({ buffer })
      const text = String(result?.value || '').replace(/\r\n/g, '\n').trim()
      if (!text) {
        throw new AiError(400, 'Word document contains no readable text.', {
          code: 'EMPTY_FILE',
        })
      }
      return {
        text,
        ingestionMode: 'TEXT_EXTRACTION',
        pageCount: null,
        ocrUsage: null,
      }
    } catch (err) {
      if (err instanceof AiError) throw err
      throw new AiError(400, 'Word (.docx) document could not be read.', {
        code: 'AI_DOCX_CORRUPT',
      })
    }
  }

  // 3. Plain text / Markdown
  if (
    lowerMime === 'text/plain' ||
    lowerMime === 'text/markdown' ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.markdown')
  ) {
    const text = buffer.toString('utf-8').replace(/\r\n/g, '\n').trim()
    if (!text) {
      throw new AiError(400, 'Text file contains no readable text.', {
        code: 'EMPTY_FILE',
      })
    }
    return {
      text,
      ingestionMode: 'TEXT_EXTRACTION',
      pageCount: null,
      ocrUsage: null,
    }
  }

  throw new AiError(400, `Unsupported document format: "${mimeType || fileName}".`, {
    code: 'UNSUPPORTED_FILE_TYPE',
  })
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'what', 'when', 'where', 'which', 'who', 'how', 'why',
  'can', 'could', 'would', 'should', 'about', 'into', 'your', 'our', 'their',
  'please', 'tell', 'show', 'give', 'find', 'explain', 'file', 'document', 'pdf',
])

function tokenizeForScoring(input: string): string[] {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
}

/**
 * Selects the most relevant chunks from a LARGE TEMPORARY CHAT DOCUMENT for a single user question.
 *
 * IMPORTANT: Do NOT use this for permanent Knowledge Base ingestion!
 * Permanent KB ingestion MUST always index 100% of the extracted document text.
 */
export async function selectRelevantChunksForChat(params: {
  text: string
  query: string
  maxTotalChars?: number
  chunkSize?: number
  chunkOverlap?: number
}): Promise<{ text: string; truncated: boolean; selectedCount: number; totalChunks: number }> {
  const maxTotalChars = params.maxTotalChars ?? DEFAULT_CHAT_DOC_MAX_CHARS
  const cleanText = String(params.text || '').trim()

  if (cleanText.length <= maxTotalChars) {
    return {
      text: cleanText,
      truncated: false,
      selectedCount: 1,
      totalChunks: 1,
    }
  }

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: params.chunkSize ?? 1200,
    chunkOverlap: params.chunkOverlap ?? 150,
  })
  const docs = await splitter.createDocuments([cleanText])
  const chunks = docs.map((d, index) => ({ index, content: d.pageContent.trim() }))

  const queryTerms = Array.from(new Set(tokenizeForScoring(params.query)))

  // Score each chunk by unique query-term matches + term frequency (always keep chunk 0 lightly boosted for intro/title context)
  const scored = chunks.map((chunk) => {
    const lower = chunk.content.toLowerCase()
    let score = chunk.index === 0 ? 0.5 : 0
    for (const term of queryTerms) {
      if (lower.includes(term)) {
        score += 2
      }
    }
    return { ...chunk, score }
  })

  // Rank highest score first, then fill budget up to maxTotalChars
  scored.sort((a, b) => b.score - a.score || a.index - b.index)

  const chosen: typeof scored = []
  let usedChars = 0
  for (const item of scored) {
    if (usedChars + item.content.length > maxTotalChars && chosen.length > 0) continue
    chosen.push(item)
    usedChars += item.content.length
    if (usedChars >= maxTotalChars) break
  }

  // Restore original document reading order
  chosen.sort((a, b) => a.index - b.index)

  return {
    text: chosen.map((c) => c.content).join('\n\n[...]\n\n'),
    truncated: chosen.length < chunks.length,
    selectedCount: chosen.length,
    totalChunks: chunks.length,
  }
}

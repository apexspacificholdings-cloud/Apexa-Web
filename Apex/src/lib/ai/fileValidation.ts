import crypto from 'crypto'
import sharp from 'sharp'
import yauzl from 'yauzl'
import { fileTypeFromBuffer } from 'file-type'
import { AiError } from '@/lib/ai/errors'

export const MAX_IMAGE_ATTACHMENT_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_PDF_ATTACHMENT_BYTES = 15 * 1024 * 1024 // 15 MB
export const MAX_DOCX_ATTACHMENT_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_TEXT_ATTACHMENT_BYTES = 2 * 1024 * 1024 // 2 MB
export const MAX_ABSOLUTE_ATTACHMENT_BYTES = 15 * 1024 * 1024 // hard cap for bounded reads

const MAX_IMAGE_PIXELS = 40_000_000 // ~40 MP decompression-bomb guard
const MAX_DOCX_ENTRIES = 500
const MAX_DOCX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024 // 25 MB uncompressed cap

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
])

export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const ALLOWED_HINT_EXTENSIONS = new Map<string, { category: FileCategory; maxBytes: number }>([
  ['.jpg', { category: 'IMAGE', maxBytes: MAX_IMAGE_ATTACHMENT_BYTES }],
  ['.jpeg', { category: 'IMAGE', maxBytes: MAX_IMAGE_ATTACHMENT_BYTES }],
  ['.png', { category: 'IMAGE', maxBytes: MAX_IMAGE_ATTACHMENT_BYTES }],
  ['.webp', { category: 'IMAGE', maxBytes: MAX_IMAGE_ATTACHMENT_BYTES }],
  ['.avif', { category: 'IMAGE', maxBytes: MAX_IMAGE_ATTACHMENT_BYTES }],
  ['.pdf', { category: 'PDF', maxBytes: MAX_PDF_ATTACHMENT_BYTES }],
  ['.docx', { category: 'DOCX', maxBytes: MAX_DOCX_ATTACHMENT_BYTES }],
  ['.txt', { category: 'TEXT', maxBytes: MAX_TEXT_ATTACHMENT_BYTES }],
  ['.md', { category: 'TEXT', maxBytes: MAX_TEXT_ATTACHMENT_BYTES }],
  ['.markdown', { category: 'TEXT', maxBytes: MAX_TEXT_ATTACHMENT_BYTES }],
])

export type FileCategory = 'IMAGE' | 'PDF' | 'DOCX' | 'TEXT'

export interface ValidatedFileResult {
  category: FileCategory
  detectedMime: string
  ext: string
  sizeBytes: number
  sha256: string
}

function getLowerExtension(fileName: string): string {
  const match = String(fileName || '').trim().toLowerCase().match(/(\.[a-z0-9]+)$/)
  return match ? match[1] : ''
}

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

/**
 * Preliminary check on client-provided hints BEFORE issuing a presigned PUT URL.
 * NOTE: Client hints are NEVER trusted as final validation; validateUploadedBuffer()
 * is the authoritative check executed after the bytes land in R2 staging.
 */
export function validatePresignHint(params: {
  fileName: string
  mimeType?: string
  sizeBytes: number
}): { category: FileCategory; maxBytes: number; ext: string } {
  const ext = getLowerExtension(params.fileName)
  const rule = ALLOWED_HINT_EXTENSIONS.get(ext)
  if (!rule) {
    throw new AiError(
      400,
      'Unsupported file type. Allowed: JPEG, PNG, WebP, AVIF, PDF, DOCX, TXT, MD.',
      { code: 'AI_UNSUPPORTED_FILE_TYPE' }
    )
  }

  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0) {
    throw new AiError(400, 'File size must be a positive number.', {
      code: 'AI_ATTACHMENT_EMPTY',
    })
  }

  if (params.sizeBytes > rule.maxBytes) {
    throw new AiError(
      400,
      `File exceeds maximum allowed size (${Math.round(rule.maxBytes / (1024 * 1024))} MB) for ${rule.category}.`,
      { code: 'AI_ATTACHMENT_TOO_LARGE' }
    )
  }

  return { category: rule.category, maxBytes: rule.maxBytes, ext }
}

/**
 * Validates an image buffer by decoding its real metadata with sharp
 * and guarding against decompression bombs via limitInputPixels.
 */
async function validateImageBuffer(buffer: Buffer, detectedMime: string): Promise<void> {
  if (buffer.byteLength > MAX_IMAGE_ATTACHMENT_BYTES) {
    throw new AiError(400, 'Image exceeds the 10 MB limit.', {
      code: 'AI_ATTACHMENT_TOO_LARGE',
    })
  }

  try {
    const meta = await sharp(buffer, { limitInputPixels: MAX_IMAGE_PIXELS }).metadata()
    if (!meta.width || !meta.height) {
      throw new Error('Missing image dimensions')
    }
  } catch {
    throw new AiError(
      400,
      `Corrupt or unsupported image file (${detectedMime}).`,
      { code: 'AI_IMAGE_CORRUPT' }
    )
  }
}

/**
 * Validates a PDF header and ensures the file structure is readable (not corrupt/truncated).
 */
async function validatePdfBuffer(buffer: Buffer, maxBytes: number): Promise<void> {
  if (buffer.byteLength > maxBytes) {
    throw new AiError(
      400,
      `PDF exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`,
      { code: 'AI_ATTACHMENT_TOO_LARGE' }
    )
  }

  const header = buffer.subarray(0, 5).toString('ascii')
  if (header !== '%PDF-') {
    throw new AiError(400, 'Invalid PDF header signature.', {
      code: 'AI_PDF_INVALID',
    })
  }

  try {
    // Import lib/pdf-parse directly to avoid pdf-parse's debug-mode test file read
    const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default
    await pdfParse(buffer)
  } catch {
    throw new AiError(
      400,
      'PDF appears corrupt, encrypted, or unreadable.',
      { code: 'AI_PDF_CORRUPT' }
    )
  }
}

/**
 * Inspects a DOCX ZIP archive's central directory WITHOUT extracting bytes into RAM.
 * Enforces:
 * 1. Valid ZIP structure
 * 2. Entry count <= MAX_DOCX_ENTRIES (500)
 * 3. Total uncompressed size <= MAX_DOCX_UNCOMPRESSED_BYTES (25 MB) — blocks ZIP bombs
 * 4. No path traversal entries (../ or leading /)
 * 5. Must contain word/document.xml (blocks arbitrary .zip renamed to .docx)
 */
async function validateDocxArchive(buffer: Buffer): Promise<void> {
  if (buffer.byteLength > MAX_DOCX_ATTACHMENT_BYTES) {
    throw new AiError(400, 'DOCX exceeds the 10 MB limit.', {
      code: 'AI_ATTACHMENT_TOO_LARGE',
    })
  }

  await new Promise<void>((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (openErr, zipfile) => {
      if (openErr || !zipfile) {
        return reject(
          new AiError(400, 'DOCX archive is corrupt or unreadable.', {
            code: 'AI_DOCX_CORRUPT',
          })
        )
      }

      let entryCount = 0
      let totalUncompressed = 0
      let hasDocumentXml = false
      let settled = false

      const fail = (err: AiError) => {
        if (settled) return
        settled = true
        try {
          zipfile.close()
        } catch {
          // ignore close errors
        }
        reject(err)
      }

      zipfile.on('entry', (entry) => {
        if (settled) return
        entryCount += 1
        if (entryCount > MAX_DOCX_ENTRIES) {
          return fail(
            new AiError(400, 'DOCX contains too many internal files.', {
              code: 'AI_DOCX_ZIP_BOMB',
            })
          )
        }

        const name = String(entry.fileName || '')
        if (name.includes('..') || name.startsWith('/') || name.includes('\\')) {
          return fail(
            new AiError(400, 'DOCX contains unsafe archive paths.', {
              code: 'AI_DOCX_UNSAFE_PATH',
            })
          )
        }

        totalUncompressed += Number(entry.uncompressedSize || 0)
        if (totalUncompressed > MAX_DOCX_UNCOMPRESSED_BYTES) {
          return fail(
            new AiError(400, 'DOCX uncompressed size exceeds the 25 MB safety limit.', {
              code: 'AI_DOCX_ZIP_BOMB',
            })
          )
        }

        if (name === 'word/document.xml') {
          hasDocumentXml = true
        }

        zipfile.readEntry()
      })

      zipfile.on('end', () => {
        if (settled) return
        settled = true
        if (!hasDocumentXml) {
          return reject(
            new AiError(400, 'Archive is not a valid Word (.docx) document.', {
              code: 'AI_DOCX_INVALID',
            })
          )
        }
        resolve()
      })

      zipfile.on('error', () => {
        fail(
          new AiError(400, 'DOCX archive is corrupt or unreadable.', {
            code: 'AI_DOCX_CORRUPT',
          })
        )
      })

      zipfile.readEntry()
    })
  })
}

/**
 * Validates plain text / Markdown files:
 * - Rejects null bytes (binary disguised as .txt/.md)
 * - Enforces strict UTF-8 decoding (fatal: true)
 */
function validateTextBuffer(buffer: Buffer): void {
  if (buffer.byteLength > MAX_TEXT_ATTACHMENT_BYTES) {
    throw new AiError(400, 'Text/Markdown file exceeds the 2 MB limit.', {
      code: 'AI_ATTACHMENT_TOO_LARGE',
    })
  }

  if (buffer.includes(0x00)) {
    throw new AiError(400, 'Binary content is not allowed in text/Markdown files.', {
      code: 'AI_TEXT_INVALID',
    })
  }

  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    throw new AiError(400, 'Text/Markdown file must be valid UTF-8.', {
      code: 'AI_TEXT_INVALID_UTF8',
    })
  }
}

/**
 * Authoritative server-side validator run on the ACTUAL uploaded bytes from R2 staging.
 * Never trusts browser-supplied Content-Type or file extension alone.
 */
export async function validateUploadedBuffer(params: {
  buffer: Buffer
  fileName: string
  maxPdfBytes?: number
}): Promise<ValidatedFileResult> {
  const { buffer, fileName } = params
  if (!buffer || buffer.byteLength === 0) {
    throw new AiError(400, 'Uploaded file is empty.', { code: 'AI_ATTACHMENT_EMPTY' })
  }

  const detected = await fileTypeFromBuffer(buffer)
  const extHint = getLowerExtension(fileName)

  // 1. Images (JPEG / PNG / WebP / AVIF)
  if (detected && ALLOWED_IMAGE_MIMES.has(detected.mime)) {
    await validateImageBuffer(buffer, detected.mime)
    return {
      category: 'IMAGE',
      detectedMime: detected.mime,
      ext: `.${detected.ext}`,
      sizeBytes: buffer.byteLength,
      sha256: computeSha256(buffer),
    }
  }

  // 2. PDF
  if (detected?.mime === 'application/pdf') {
    await validatePdfBuffer(buffer, params.maxPdfBytes ?? MAX_PDF_ATTACHMENT_BYTES)
    return {
      category: 'PDF',
      detectedMime: 'application/pdf',
      ext: '.pdf',
      sizeBytes: buffer.byteLength,
      sha256: computeSha256(buffer),
    }
  }

  // 3. DOCX (file-type may detect exact DOCX MIME or generic application/zip)
  if (
    detected?.mime === DOCX_MIME ||
    (detected?.mime === 'application/zip' && extHint === '.docx')
  ) {
    await validateDocxArchive(buffer)
    return {
      category: 'DOCX',
      detectedMime: DOCX_MIME,
      ext: '.docx',
      sizeBytes: buffer.byteLength,
      sha256: computeSha256(buffer),
    }
  }

  // 4. Plain text / Markdown (no binary magic-byte signature)
  if (!detected && (extHint === '.txt' || extHint === '.md' || extHint === '.markdown')) {
    validateTextBuffer(buffer)
    return {
      category: 'TEXT',
      detectedMime: extHint === '.txt' ? 'text/plain' : 'text/markdown',
      ext: extHint,
      sizeBytes: buffer.byteLength,
      sha256: computeSha256(buffer),
    }
  }

  throw new AiError(
    400,
    `File signature (${detected?.mime || 'unknown'}) does not match an allowed format.`,
    { code: 'AI_ATTACHMENT_INVALID_SIGNATURE' }
  )
}

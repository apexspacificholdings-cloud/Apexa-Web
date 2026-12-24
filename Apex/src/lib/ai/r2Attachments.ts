import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { getR2BucketName, getR2Client, isR2Configured } from '@/lib/r2'
import { AiError } from '@/lib/ai/errors'

/**
 * Isolated R2 key prefixes for AI files.
 * - ai-staging/  : Client-writable via short-lived presigned PUT URL (deleted after confirm or 24h lifecycle).
 * - ai-verified/ : Server-written ONLY after validation (client never gets a PUT URL here).
 * - ai-kb/       : Permanent Knowledge Base source documents (never touched by temp attachment cleanup).
 */
export const AI_STAGING_PREFIX = 'ai-staging'
export const AI_VERIFIED_PREFIX = 'ai-verified'
export const AI_KB_PREFIX = 'ai-kb'

export const STAGING_PUT_EXPIRES_SECONDS = 300 // 5 minutes
export const PRIVATE_GET_EXPIRES_SECONDS = 120 // 2 minutes

export type AiAttachmentScope = 'ADMIN' | 'AGENT' | 'CLIENT'
export type AiOwnerRole = 'ADMIN' | 'AGENT' | 'PUBLIC'

/**
 * Resolves the bucket used for private AI attachments.
 * Supports an optional dedicated private bucket (R2_AI_PRIVATE_BUCKET) while
 * defaulting cleanly to the existing configured R2 bucket (R2_BUCKET_NAME).
 */
export function getAiBucketName(): string {
  const dedicated = (process.env.R2_AI_PRIVATE_BUCKET || '').trim()
  return dedicated || getR2BucketName()
}

/**
 * Fails fast with 503 if R2 credentials or bucket name are missing.
 */
export function assertAiR2Configured(): { bucket: string } {
  const bucket = getAiBucketName()
  if (!isR2Configured() || !bucket) {
    throw new AiError(503, 'Private attachment storage (R2) is not configured.', {
      code: 'AI_R2_NOT_CONFIGURED',
    })
  }
  return { bucket }
}

/**
 * Sanitizes an untrusted filename into a safe ASCII segment.
 * Prevents path traversal (../), null bytes, slashes, and overly long names.
 */
export function sanitizeAttachmentFileName(rawName: string): string {
  const base = String(rawName || 'file')
    .replace(/\\/g, '/')
    .split('/')
    .pop() || 'file'

  const cleaned = base
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80)

  return cleaned || 'file'
}

/**
 * Builds a tenant-scoped staging key where the browser uploads directly via presigned PUT.
 */
export function buildStagingKey(params: {
  scope: AiAttachmentScope
  ownerRole: AiOwnerRole
  ownerId: string
  uploadId: string
}): string {
  return `${AI_STAGING_PREFIX}/${params.scope}/${params.ownerRole}/${params.ownerId}/${params.uploadId}`
}

/**
 * Builds a server-controlled verified key. The client never receives PUT permissions here.
 */
export function buildVerifiedKey(params: {
  scope: AiAttachmentScope
  ownerRole: AiOwnerRole
  ownerId: string
  attachmentId: string
  ext: string
}): string {
  const safeExt = params.ext.startsWith('.') ? params.ext.toLowerCase() : `.${params.ext.toLowerCase()}`
  return `${AI_VERIFIED_PREFIX}/${params.scope}/${params.ownerRole}/${params.ownerId}/${params.attachmentId}${safeExt}`
}

/**
 * Builds a permanent key for Knowledge Base source documents (isolated from temp cleanup).
 */
export function buildKbSourceKey(params: {
  scope: AiAttachmentScope
  documentId: string
  fileName: string
}): string {
  const safeName = sanitizeAttachmentFileName(params.fileName)
  return `${AI_KB_PREFIX}/${params.scope}/${params.documentId}-${safeName}`
}

/**
 * Verifies a key strictly starts with the expected prefix and contains no traversal segments.
 */
export function assertKeyHasPrefix(r2Key: string, expectedPrefix: string): void {
  if (!r2Key || r2Key.includes('..') || r2Key.includes('\\') || r2Key.startsWith('/')) {
    throw new AiError(400, 'Invalid attachment storage key.', { code: 'AI_INVALID_R2_KEY' })
  }
  const normalizedPrefix = expectedPrefix.endsWith('/') ? expectedPrefix : `${expectedPrefix}/`
  if (!r2Key.startsWith(normalizedPrefix)) {
    throw new AiError(403, 'Forbidden: Storage key does not match your access scope.', {
      code: 'AI_R2_KEY_FORBIDDEN',
    })
  }
}

/**
 * Generates a short-lived presigned PUT URL pointing ONLY to the staging prefix.
 * Signed locally using R2_SECRET_ACCESS_KEY (no network call to Cloudflare).
 */
export async function createPresignedStagingPutUrl(params: {
  stagingKey: string
  contentType: string
  expiresInSeconds?: number
}): Promise<{ uploadUrl: string; expiresIn: number }> {
  const { bucket } = assertAiR2Configured()
  assertKeyHasPrefix(params.stagingKey, AI_STAGING_PREFIX)

  const expiresIn = params.expiresInSeconds ?? STAGING_PUT_EXPIRES_SECONDS
  const cmd = new PutObjectCommand({
    Bucket: bucket,
    Key: params.stagingKey,
    ContentType: params.contentType || 'application/octet-stream',
  })

  const uploadUrl = await getSignedUrl(getR2Client(), cmd, { expiresIn })
  return { uploadUrl, expiresIn }
}

/**
 * Generates a short-lived private GET URL for authorized attachment previews.
 * Never constructs or exposes a public CDN URL.
 */
export async function createPresignedPrivateGetUrl(params: {
  r2Key: string
  downloadFileName?: string
  expiresInSeconds?: number
}): Promise<{ url: string; expiresIn: number }> {
  const { bucket } = assertAiR2Configured()
  if (
    !params.r2Key ||
    (!params.r2Key.startsWith(`${AI_VERIFIED_PREFIX}/`) &&
      !params.r2Key.startsWith(`${AI_KB_PREFIX}/`))
  ) {
    throw new AiError(403, 'Forbidden: Only verified private objects can be viewed.', {
      code: 'AI_R2_KEY_FORBIDDEN',
    })
  }

  const expiresIn = params.expiresInSeconds ?? PRIVATE_GET_EXPIRES_SECONDS
  const safeDownload = params.downloadFileName
    ? sanitizeAttachmentFileName(params.downloadFileName)
    : undefined

  const cmd = new GetObjectCommand({
    Bucket: bucket,
    Key: params.r2Key,
    ...(safeDownload
      ? { ResponseContentDisposition: `inline; filename="${safeDownload}"` }
      : {}),
  })

  const url = await getSignedUrl(getR2Client(), cmd, { expiresIn })
  return { url, expiresIn }
}

/**
 * Reads object metadata (actual byte size, content type, ETag) WITHOUT downloading the file.
 */
export async function headR2Object(r2Key: string): Promise<{
  contentLength: number
  contentType: string | null
  etag: string | null
} | null> {
  const { bucket } = assertAiR2Configured()
  try {
    const res = await getR2Client().send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: r2Key,
      })
    )
    return {
      contentLength: typeof res.ContentLength === 'number' ? res.ContentLength : 0,
      contentType: res.ContentType ?? null,
      etag: res.ETag ?? null,
    }
  } catch (err: any) {
    const status = err?.$metadata?.httpStatusCode
    if (status === 404 || err?.name === 'NotFound' || err?.name === 'NoSuchKey') {
      return null
    }
    throw err
  }
}

/**
 * Streams an object from R2 directly via the S3 client into a Buffer,
 * aborting immediately if the actual streamed byte count exceeds maxBytes.
 */
export async function readR2ObjectBounded(r2Key: string, maxBytes: number): Promise<Buffer> {
  const { bucket } = assertAiR2Configured()
  const res = await getR2Client().send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: r2Key,
    })
  )

  if (!res.Body) {
    throw new AiError(400, 'Uploaded object body is empty.', {
      code: 'AI_ATTACHMENT_EMPTY',
    })
  }

  const chunks: Buffer[] = []
  let totalBytes = 0

  for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += buf.byteLength
    if (totalBytes > maxBytes) {
      throw new AiError(
        400,
        `Uploaded file exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`,
        { code: 'AI_ATTACHMENT_TOO_LARGE' }
      )
    }
    chunks.push(buf)
  }

  if (totalBytes === 0) {
    throw new AiError(400, 'Uploaded file is empty.', {
      code: 'AI_ATTACHMENT_EMPTY',
    })
  }

  return Buffer.concat(chunks, totalBytes)
}

/**
 * Writes a server-verified object directly into a private R2 prefix.
 */
export async function putPrivateR2Object(params: {
  r2Key: string
  body: Buffer
  contentType: string
}): Promise<void> {
  const { bucket } = assertAiR2Configured()
  await getR2Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.r2Key,
      Body: params.body,
      ContentType: params.contentType,
    })
  )
}

/**
 * Copies an object server-side inside R2 (zero VPS bandwidth!) and sets its verified Content-Type.
 */
export async function copyPrivateR2Object(params: {
  sourceKey: string
  destKey: string
  contentType: string
}): Promise<void> {
  const { bucket } = assertAiR2Configured()
  const encodedSource = `${bucket}/${params.sourceKey.split('/').map(encodeURIComponent).join('/')}`

  await getR2Client().send(
    new CopyObjectCommand({
      Bucket: bucket,
      CopySource: encodedSource,
      Key: params.destKey,
      ContentType: params.contentType,
      MetadataDirective: 'REPLACE',
    })
  )
}

/**
 * Deletes an object from R2 safely (idempotent — ignores missing keys).
 */
export async function deletePrivateR2Object(r2Key: string | null | undefined): Promise<void> {
  if (!r2Key) return
  const { bucket } = assertAiR2Configured()
  try {
    await getR2Client().send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: r2Key,
      })
    )
  } catch (err: any) {
    const status = err?.$metadata?.httpStatusCode
    if (status === 404 || err?.name === 'NoSuchKey') return
    throw err
  }
}

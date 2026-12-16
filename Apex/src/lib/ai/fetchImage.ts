import sharp from 'sharp'
import { AiError } from './errors'
import { validateR2ImageUrl } from './guardrails'

const DEFAULT_MAX_IMAGE_BYTES = 15_000_000 // 15 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
])

function getMaxImageBytes(): number {
  const envVal = Number(process.env.AI_MAX_IMAGE_BYTES)
  if (Number.isFinite(envVal) && envVal > 0) return Math.floor(envVal)
  return DEFAULT_MAX_IMAGE_BYTES
}

/**
 * Safely downloads an image from Cloudflare R2 and converts it into a normalized
 * <= 1568px JPEG data URL for LangChain multimodal vision models.
 */
export async function fetchImageAsDataUrl(
  rawUrl: string
): Promise<{ dataUrl: string; bytes: number }> {
  const parsed = validateR2ImageUrl(rawUrl)
  const maxBytes = getMaxImageBytes()

  let res: Response
  try {
    res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
  } catch (err) {
    throw new AiError(400, 'Could not download the image from storage.', {
      code: 'AI_IMAGE_FETCH_FAILED',
    })
  }

  if (!res.ok) {
    throw new AiError(400, `Image URL returned HTTP ${res.status}.`, {
      code: 'AI_IMAGE_HTTP_ERROR',
    })
  }

  const contentType = (res.headers.get('content-type') || '')
    .split(';')[0]
    .trim()
    .toLowerCase()

  if (!ALLOWED_MIME_TYPES.has(contentType)) {
    throw new AiError(
      400,
      `Unsupported image type "${contentType || 'unknown'}". Use JPEG, PNG, WebP, or AVIF.`,
      { code: 'AI_UNSUPPORTED_IMAGE_TYPE' }
    )
  }

  const contentLength = Number(res.headers.get('content-length'))
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new AiError(
      400,
      `Image exceeds maximum allowed size (${Math.round(maxBytes / 1_000_000)} MB).`,
      { code: 'AI_IMAGE_TOO_LARGE' }
    )
  }

  const arrayBuf = await res.arrayBuffer()
  if (arrayBuf.byteLength === 0) {
    throw new AiError(400, 'Downloaded image file is empty.', {
      code: 'AI_IMAGE_EMPTY',
    })
  }
  if (arrayBuf.byteLength > maxBytes) {
    throw new AiError(
      400,
      `Image exceeds maximum allowed size (${Math.round(maxBytes / 1_000_000)} MB).`,
      { code: 'AI_IMAGE_TOO_LARGE' }
    )
  }

  try {
    const jpeg = await sharp(Buffer.from(arrayBuf))
      .rotate()
      .resize({
        width: 1568,
        height: 1568,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82 })
      .toBuffer()

    return {
      dataUrl: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
      bytes: jpeg.byteLength,
    }
  } catch {
    throw new AiError(400, 'Image file could not be processed.', {
      code: 'AI_IMAGE_PROCESSING_FAILED',
    })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { getVaultDocumentFromR2, MediaStorageError } from '@/lib/mediaStorage'

function getClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || null
  return request.headers.get('x-real-ip')
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_READ)
  if (auth instanceof Response) return auth

  try {
    const { id } = await context.params
    const { searchParams } = new URL(request.url)
    const inline = searchParams.get('inline') === '1'

    const doc = await db.vaultDocument.findUnique({ where: { id } })
    if (!doc) {
      return NextResponse.json({ error: 'Vault document not found' }, { status: 404 })
    }

    const { bytes, contentType } = await getVaultDocumentFromR2(doc.r2Key)

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'VAULT_DOCUMENT_DOWNLOADED',
        entityType: 'VaultDocument',
        entityId: doc.id,
        summary: `${inline ? 'Previewed' : 'Downloaded'} "${doc.title}" (${doc.scope})`,
        ipAddress: getClientIp(request),
      },
    })

    const safeDownloadName = doc.fileName.replace(/["\r\n]/g, '_')
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': doc.mimeType || contentType || 'application/octet-stream',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeDownloadName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'self'",
      },
    })
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    console.error('Error downloading vault document:', error)
    return NextResponse.json({ error: 'Failed to download vault document' }, { status: 500 })
  }
}

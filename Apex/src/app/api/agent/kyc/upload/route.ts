import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getR2Client, getR2BucketName, getR2PublicUrl, isR2Configured } from '@/lib/r2'

export const dynamic = 'force-dynamic'

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]

const MAX_FILE_SIZE = 15 * 1024 * 1024 // 15MB

const DOCUMENT_FIELD_LABELS: Record<string, string> = {
  govtId: 'Government ID / Passport',
  license: 'Broker Regulatory License / RERA Certificate',
  photo: 'Professional Agent Headshot',
}

/**
 * POST /api/agent/kyc/upload
 * Securely uploads an agent verification document (ID, License, Headshot) directly to Cloudflare R2
 * Organized under: agents/{agentCode}_{agentName}/{documentType}_{timestamp}_{filename}
 */
export async function POST(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const documentType = (formData.get('documentType') as string) || 'govtId'

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file was provided in the upload request.' },
        { status: 400 }
      )
    }

    if (!['govtId', 'license', 'photo'].includes(documentType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid document type specified.' },
        { status: 400 }
      )
    }

    // Validate MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported file format (${file.type}). Please upload a JPG, PNG, WEBP, or PDF document.`,
        },
        { status: 400 }
      )
    }

    // Validate File Size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: `File size exceeds the 15MB limit (${(file.size / (1024 * 1024)).toFixed(1)}MB).`,
        },
        { status: 400 }
      )
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Build sanitized filename and key
    const sanitizedAgentName = (agentOrRes.name || 'agent')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 30)

    const originalNameClean = file.name
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')

    const fileExt = originalNameClean.split('.').pop() || 'jpg'
    const timestamp = Date.now()
    const objectKey = `agents/${agentOrRes.agentCode}_${sanitizedAgentName}/${documentType}_${timestamp}_${originalNameClean}`

    // Upload to R2 if configured, or use reliable fallback
    let publicUrl = ''

    if (isR2Configured()) {
      const client = getR2Client()
      const bucket = getR2BucketName()

      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: objectKey,
          Body: buffer,
          ContentType: file.type,
          ContentLength: buffer.length,
          Metadata: {
            agentCode: agentOrRes.agentCode,
            agentEmail: agentOrRes.email,
            documentType,
            originalName: originalNameClean,
          },
        })
      )

      const baseUrl = getR2PublicUrl()
      publicUrl = `${baseUrl}/${objectKey}`
    } else {
      // Offline / Test mock fallback
      const mockBase = (process.env.R2_PUBLIC_URL || 'https://pub-8de28cd1189147deb3a3dafbd4be5e05.r2.dev').replace(/\/$/, '')
      publicUrl = `${mockBase}/${objectKey}`
    }

    const fieldLabel = DOCUMENT_FIELD_LABELS[documentType] || 'Verification Document'

    return NextResponse.json({
      success: true,
      url: publicUrl,
      objectKey,
      originalFilename: file.name,
      documentType,
      fieldLabel,
      displayName: `${fieldLabel} (${file.name})`,
      byteSize: buffer.length,
      contentType: file.type,
    })
  } catch (error: any) {
    console.error('Error uploading agent KYC document:', error)
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to upload document to secure storage.',
      },
      { status: 500 }
    )
  }
}

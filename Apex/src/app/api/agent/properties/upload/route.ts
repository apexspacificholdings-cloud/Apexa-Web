import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getR2Client, getR2BucketName, getR2PublicUrl, isR2Configured } from '@/lib/r2'

export const dynamic = 'force-dynamic'

const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  video_horizontal: [
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'video/mpeg',
  ],
  video_vertical: [
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'video/mpeg',
  ],
  photo: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
  ],
  document: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
  ],
}

const MAX_FILE_SIZES: Record<string, number> = {
  video_horizontal: 150 * 1024 * 1024, // 150MB
  video_vertical: 150 * 1024 * 1024,   // 150MB
  photo: 25 * 1024 * 1024,             // 25MB
  document: 25 * 1024 * 1024,          // 25MB
}

/**
 * POST /api/agent/properties/upload
 * Directly uploads property media assets (horizontal video, vertical video, photos, legal documents)
 * from the agent's file explorer directly to Cloudflare R2.
 */
export async function POST(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const category = (formData.get('category') as string) || 'photo'

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No media file provided for upload.' },
        { status: 400 }
      )
    }

    // Normalize category to standard buckets: 'video_horizontal' | 'video_vertical' | 'photo' | 'document'
    let categoryGroup: 'video_horizontal' | 'video_vertical' | 'photo' | 'document' = 'photo'
    if (category === 'video_horizontal') {
      categoryGroup = 'video_horizontal'
    } else if (category === 'video_vertical') {
      categoryGroup = 'video_vertical'
    } else if (category === 'photo') {
      categoryGroup = 'photo'
    } else if (
      category === 'document' ||
      category.startsWith('doc_category_') ||
      category === 'legal'
    ) {
      categoryGroup = 'document'
    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid media upload category.' },
        { status: 400 }
      )
    }

    // Determine extension and effective MIME type defensively
    const fileExt = file.name.slice((file.name.lastIndexOf('.') - 1 >>> 0) + 2).toLowerCase()
    const allowedMimes = ALLOWED_MIME_TYPES[categoryGroup] || []
    
    // Valid extensions map
    const ALLOWED_EXTENSIONS: Record<string, string[]> = {
      video_horizontal: ['mp4', 'webm', 'mov', 'avi', 'mkv', 'mpeg'],
      video_vertical: ['mp4', 'webm', 'mov', 'avi', 'mkv', 'mpeg'],
      photo: ['jpg', 'jpeg', 'png', 'webp', 'avif'],
      document: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'avif'],
    }

    const isMimeValid = allowedMimes.includes(file.type)
    const isExtValid = ALLOWED_EXTENSIONS[categoryGroup]?.includes(fileExt)

    if (!isMimeValid && !isExtValid) {
      const allowedStr = categoryGroup.startsWith('video')
        ? 'MP4, MOV, or WEBM'
        : categoryGroup === 'photo'
        ? 'JPG, PNG, or WEBP'
        : 'PDF, JPG, or PNG'
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported file format (${file.type || fileExt || 'unknown'}). Please upload a valid ${allowedStr} file.`,
        },
        { status: 400 }
      )
    }

    // Fallback effective content-type if browser provided empty/generic
    let effectiveContentType = file.type
    if (!effectiveContentType || effectiveContentType === 'application/octet-stream') {
      if (fileExt === 'pdf') effectiveContentType = 'application/pdf'
      else if (fileExt === 'jpg' || fileExt === 'jpeg') effectiveContentType = 'image/jpeg'
      else if (fileExt === 'png') effectiveContentType = 'image/png'
      else if (fileExt === 'webp') effectiveContentType = 'image/webp'
      else if (fileExt === 'mp4') effectiveContentType = 'video/mp4'
      else if (fileExt === 'webm') effectiveContentType = 'video/webm'
      else if (fileExt === 'mov') effectiveContentType = 'video/quicktime'
      else effectiveContentType = 'application/octet-stream'
    }

    // Validate File Size
    const maxSize = MAX_FILE_SIZES[categoryGroup] || 25 * 1024 * 1024
    if (file.size > maxSize) {
      const limitMb = Math.round(maxSize / (1024 * 1024))
      return NextResponse.json(
        {
          success: false,
          error: `File size exceeds the ${limitMb}MB limit (${(file.size / (1024 * 1024)).toFixed(1)}MB).`,
        },
        { status: 400 }
      )
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    const sanitizedAgentCode = agentOrRes.agentCode.replace(/[^a-zA-Z0-9_-]/g, '_')
    const originalNameClean = file.name
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')

    const timestamp = Date.now()
    const objectKey = `properties/submissions/${sanitizedAgentCode}/${category}_${timestamp}_${originalNameClean}`

    let publicUrl = ''

    if (isR2Configured()) {
      const client = getR2Client()
      const bucket = getR2BucketName()

      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: objectKey,
          Body: buffer,
          ContentType: effectiveContentType,
          ContentLength: buffer.length,
          Metadata: {
            agentCode: agentOrRes.agentCode,
            agentEmail: agentOrRes.email,
            category,
            originalName: originalNameClean,
          },
        })
      )

      const baseUrl = getR2PublicUrl()
      publicUrl = `${baseUrl}/${objectKey}`
    } else {
      // Offline fallback
      const mockBase = (process.env.R2_PUBLIC_URL || 'https://pub-8de28cd1189147deb3a3dafbd4be5e05.r2.dev').replace(/\/$/, '')
      publicUrl = `${mockBase}/${objectKey}`
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      objectKey,
      originalFilename: file.name,
      category,
      byteSize: buffer.length,
      contentType: file.type,
    })
  } catch (error: any) {
    console.error('Error in POST /api/agent/properties/upload:', error)
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to upload media asset to storage.',
      },
      { status: 500 }
    )
  }
}

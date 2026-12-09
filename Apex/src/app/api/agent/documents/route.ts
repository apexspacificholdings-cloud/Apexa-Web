import { NextRequest, NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { syncSingleAgentToVault } from '@/lib/vaultSync'
import crypto from 'crypto'

export const dynamic = 'force-dynamic'

interface SupplementaryDoc {
  id: string
  title: string
  category: string
  documentUrl: string
  uploadedAt: string
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    const agent = await db.agent.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        agentCode: true,
        govtIdUrl: true,
        licenseUrl: true,
        photoUrl: true,
        verificationStatus: true,
        additionalDocs: true,
      },
    })

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    const additionalDocs: SupplementaryDoc[] = Array.isArray(agent.additionalDocs)
      ? (agent.additionalDocs as unknown as SupplementaryDoc[])
      : []

    return NextResponse.json({
      kycDocs: {
        govtIdDocUrl: agent.govtIdUrl,
        licenseDocUrl: agent.licenseUrl,
        avatarUrl: agent.photoUrl,
        verificationStatus: agent.verificationStatus,
      },
      additionalDocs,
    })
  } catch (error) {
    console.error('Error fetching agent documents:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const { title, category, documentUrl } = body

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Document title/name is required' }, { status: 400 })
    }
    if (!documentUrl || !documentUrl.trim()) {
      return NextResponse.json({ error: 'Document file or URL is required' }, { status: 400 })
    }

    const agent = await db.agent.findUnique({
      where: { id: session.id },
      select: { additionalDocs: true },
    })

    const existingDocs: SupplementaryDoc[] = Array.isArray(agent?.additionalDocs)
      ? (agent.additionalDocs as unknown as SupplementaryDoc[])
      : []

    const newDoc: SupplementaryDoc = {
      id: `doc-${crypto.randomBytes(6).toString('hex')}`,
      title: title.trim(),
      category: category?.trim() || 'General Compliance',
      documentUrl: documentUrl.trim(),
      uploadedAt: new Date().toISOString(),
    }

    const updatedDocs = [...existingDocs, newDoc]

    await db.agent.update({
      where: { id: session.id },
      data: {
        additionalDocs: updatedDocs as any,
      },
    })

    syncSingleAgentToVault(session.id).catch((err) => {
      console.error('[AGENT_DOC_VAULT_SYNC_ERROR]', session.id, err)
    })

    return NextResponse.json({
      success: true,
      message: 'Supplementary document uploaded successfully',
      document: newDoc,
    })
  } catch (error) {
    console.error('Error uploading supplementary document:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const { kycType, documentUrl, docId, title, category } = body

    // Updating mandatory KYC document (Government ID or License)
    if (kycType) {
      if (!documentUrl || !documentUrl.trim()) {
        return NextResponse.json(
          { error: 'Complete removal of mandatory KYC documents is not permitted. You may only replace with an updated document.' },
          { status: 400 }
        )
      }

      const updateData: Record<string, string> = {}
      if (kycType === 'govtId') {
        updateData.govtIdUrl = documentUrl.trim()
      } else if (kycType === 'license') {
        updateData.licenseUrl = documentUrl.trim()
      } else {
        return NextResponse.json({ error: 'Invalid KYC document type' }, { status: 400 })
      }

      await db.agent.update({
        where: { id: session.id },
        data: updateData,
      })

      return NextResponse.json({
        success: true,
        message: 'KYC document updated and replaced successfully',
      })
    }

    // Updating supplementary document
    if (docId) {
      const agent = await db.agent.findUnique({
        where: { id: session.id },
        select: { additionalDocs: true },
      })

      const existingDocs: SupplementaryDoc[] = Array.isArray(agent?.additionalDocs)
        ? (agent.additionalDocs as unknown as SupplementaryDoc[])
        : []

      const targetIndex = existingDocs.findIndex((d) => d.id === docId)
      if (targetIndex === -1) {
        return NextResponse.json({ error: 'Document not found' }, { status: 404 })
      }

      if (!documentUrl || !documentUrl.trim()) {
        return NextResponse.json(
          { error: 'Document URL cannot be empty during replacement' },
          { status: 400 }
        )
      }

      existingDocs[targetIndex] = {
        ...existingDocs[targetIndex],
        title: title ? title.trim() : existingDocs[targetIndex].title,
        category: category ? category.trim() : existingDocs[targetIndex].category,
        documentUrl: documentUrl.trim(),
        uploadedAt: new Date().toISOString(),
      }

      await db.agent.update({
        where: { id: session.id },
        data: { additionalDocs: existingDocs as any },
      })

      return NextResponse.json({
        success: true,
        message: 'Supplementary document updated successfully',
      })
    }

    return NextResponse.json({ error: 'Missing document reference' }, { status: 400 })
  } catch (error) {
    console.error('Error updating document:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

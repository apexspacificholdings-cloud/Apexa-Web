import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { sendAgentAttachRequestEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

interface RequestDocsPayload {
  missingDocs: string[]
  instructions?: string
}

/**
 * POST /api/admin/submissions/[id]/request-docs
 * Dispatches an official Attach Request for missing legal documents:
 * 1. Updates property submissionStatus to 'CHANGES_REQUESTED'
 * 2. Saves feedback notes
 * 3. Creates an internal AgentNotification ('CHANGES_REQUESTED') with link to /agent/properties/[id]/edit
 * 4. Dispatches an elegant HTML email to the agent with direct upload link
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const { id } = await params
    const body: RequestDocsPayload = await request.json()
    const { missingDocs, instructions } = body

    if (!Array.isArray(missingDocs) || missingDocs.length === 0) {
      return NextResponse.json(
        { error: 'At least one missing document category must be specified.' },
        { status: 400 }
      )
    }

    const property = await db.property.findUnique({
      where: { id },
      include: {
        agent: {
          select: {
            id: true,
            name: true,
            email: true,
            agentCode: true,
          },
        },
      },
    })

    if (!property) {
      return NextResponse.json(
        { error: 'Property submission not found.' },
        { status: 404 }
      )
    }

    if (!property.agent || !property.agentId) {
      return NextResponse.json(
        { error: 'Property is not linked to an active agent.' },
        { status: 400 }
      )
    }

    const feedbackText = `Missing Documents Required: ${missingDocs.join(', ')}.${
      instructions ? ` Note: ${instructions.trim()}` : ''
    }`

    // 1. Update property in DB
    const updatedProperty = await db.property.update({
      where: { id },
      data: {
        submissionStatus: 'CHANGES_REQUESTED',
        isPublished: false,
        adminFeedbackNotes: feedbackText,
      },
    })

    // 2. Create in-app AgentNotification
    const editUrl = `/agent/properties/${property.id}/edit`
    await db.agentNotification.create({
      data: {
        agentId: property.agent.id,
        title: `Documents Requested: ${property.name}`,
        message: `Apex Compliance has audited your submission and requested the following missing documents: ${missingDocs.join(
          ', '
        )}.${instructions ? ` Instructions: ${instructions.trim()}` : ''}`,
        type: 'CHANGES_REQUESTED',
        linkUrl: editUrl,
      },
    })

    // 3. Log admin activity
    await logAdminActivity({
      adminId: adminOrRes.id,
      adminEmail: adminOrRes.email,
      action: 'SUBMISSION_DOCS_REQUESTED',
      entityType: 'PROPERTY',
      entityId: property.id,
      summary: `Requested missing documents (${missingDocs.join(
        ', '
      )}) for property "${property.name}" from agent ${property.agent.agentCode}`,
      metadata: {
        agentCode: property.agent.agentCode,
        missingDocs,
        instructions: instructions || null,
      },
      ipAddress: request.headers.get('x-forwarded-for') || null,
    })

    // 4. Send email to agent
    const origin =
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://191.96.25.68:3005'
    const fullEditUrl = `${origin.replace(/\/$/, '')}${editUrl}`

    await sendAgentAttachRequestEmail({
      agentName: property.agent.name,
      agentEmail: property.agent.email,
      agentCode: property.agent.agentCode,
      propertyName: property.name,
      propertyId: property.id,
      missingDocs,
      instructions: instructions || undefined,
      editUrl: fullEditUrl,
    })

    return NextResponse.json({
      success: true,
      message: `Attach request for ${missingDocs.length} document(s) dispatched to agent ${property.agent.name} via email and portal.`,
      submissionStatus: updatedProperty.submissionStatus,
      adminFeedbackNotes: updatedProperty.adminFeedbackNotes,
    })
  } catch (error: any) {
    console.error('Error requesting property documents:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to dispatch document request.' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { sendAgentPropertyPublishedEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

interface ReviewPayload {
  action: 'APPROVE' | 'REQUEST_CHANGES' | 'REJECT'
  notes?: string
  commissionRatePerSqft?: number | null
  areaSqft?: number | null
}

/**
 * POST /api/admin/submissions/[id]/review
 * Evaluates an agent property submission:
 * - APPROVE: Publishes property live to public portal with isPublished=true, submissionStatus=APPROVED
 * - REQUEST_CHANGES: Keeps unpublished, sets submissionStatus=CHANGES_REQUESTED, provides adminFeedbackNotes
 * - REJECT: Archives submission with reason, sets submissionStatus=REJECTED
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const { id } = await params
    const body: ReviewPayload = await request.json()
    const { action, notes, commissionRatePerSqft, areaSqft } = body

    if (!action || !['APPROVE', 'REQUEST_CHANGES', 'REJECT'].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid action. Must be APPROVE, REQUEST_CHANGES, or REJECT.' },
        { status: 400 }
      )
    }

    const property = await db.property.findUnique({
      where: { id },
      include: {
        country: { select: { slug: true } },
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

    if (!property.agentId) {
      return NextResponse.json(
        { error: 'Property is not linked to any agent submission.' },
        { status: 400 }
      )
    }

    let updatedProperty: any = null

    if (action === 'APPROVE') {
      const rateNum =
        commissionRatePerSqft !== undefined && commissionRatePerSqft !== null
          ? Math.max(0, Number(commissionRatePerSqft))
          : undefined
      const sqftNum =
        areaSqft !== undefined && areaSqft !== null
          ? Math.max(0, Number(areaSqft))
          : undefined

      updatedProperty = await db.property.update({
        where: { id },
        data: {
          submissionStatus: 'APPROVED',
          isPublished: true,
          isPubliclyVisible: true,
          isDraft: false,
          adminFeedbackNotes: notes?.trim() || null,
          ...(rateNum !== undefined ? { commissionRatePerSqft: rateNum } : {}),
          ...(sqftNum !== undefined ? { areaSqft: sqftNum } : {}),
        },
      })

      await logAdminActivity({
        adminId: adminOrRes.id,
        adminEmail: adminOrRes.email,
        action: 'SUBMISSION_APPROVED',
        entityType: 'PROPERTY',
        entityId: property.id,
        summary: `Approved property "${property.name}" from agent ${property.agent?.agentCode} (${property.agent?.name}) and published live`,
        metadata: {
          agentCode: property.agent?.agentCode,
          title: property.name,
          notes: notes?.trim() || null,
        },
        ipAddress: request.headers.get('x-forwarded-for') || null,
      })

      if (property.agent) {
        await db.agentNotification.create({
          data: {
            agentId: property.agent.id,
            title: 'Project Published Live',
            message: `Your property "${property.name}" has been approved and published live on Apex Pacific Holdings.`,
            type: 'PROPERTY_PUBLISHED',
            linkUrl: '/agent/properties',
          },
        }).catch(() => {})

        const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
        sendAgentPropertyPublishedEmail({
          agentName: property.agent.name,
          agentEmail: property.agent.email,
          agentCode: property.agent.agentCode,
          propertyName: property.name,
          city: property.cityName,
          propertySlug: property.slug,
          countrySlug: property.country?.slug,
          baseUrl: requestOrigin,
        }).catch((err) => {
          console.error('[AGENT_PROPERTY_PUBLISHED_EMAIL_ERROR]', property.id, err)
        })
      }
    } else if (action === 'REQUEST_CHANGES') {
      const feedback = notes?.trim()
      if (!feedback) {
        return NextResponse.json(
          { error: 'Feedback notes are required when requesting changes.' },
          { status: 400 }
        )
      }

      updatedProperty = await db.property.update({
        where: { id },
        data: {
          submissionStatus: 'CHANGES_REQUESTED',
          isPublished: false,
          adminFeedbackNotes: feedback,
        },
      })

      await logAdminActivity({
        adminId: adminOrRes.id,
        adminEmail: adminOrRes.email,
        action: 'SUBMISSION_CHANGES_REQUESTED',
        entityType: 'PROPERTY',
        entityId: property.id,
        summary: `Requested revisions on property "${property.name}" from agent ${property.agent?.agentCode}: ${feedback}`,
        metadata: {
          agentCode: property.agent?.agentCode,
          title: property.name,
          notes: feedback,
        },
        ipAddress: request.headers.get('x-forwarded-for') || null,
      })

      if (property.agent) {
        await db.agentNotification.create({
          data: {
            agentId: property.agent.id,
            title: 'Revisions Requested on Listing',
            message: `Admin requested updates on "${property.name}": ${feedback}`,
            type: 'CHANGES_REQUESTED',
            linkUrl: '/agent/properties',
          },
        }).catch(() => {})
      }
    } else if (action === 'REJECT') {
      const reason = notes?.trim() || 'Submission rejected by administrator'

      updatedProperty = await db.property.update({
        where: { id },
        data: {
          submissionStatus: 'REJECTED',
          isPublished: false,
          isArchived: true,
          archivedReason: reason,
          adminFeedbackNotes: reason,
        },
      })

      await logAdminActivity({
        adminId: adminOrRes.id,
        adminEmail: adminOrRes.email,
        action: 'SUBMISSION_REJECTED',
        entityType: 'PROPERTY',
        entityId: property.id,
        summary: `Rejected property submission "${property.name}" from agent ${property.agent?.agentCode}. Reason: ${reason}`,
        metadata: {
          agentCode: property.agent?.agentCode,
          title: property.name,
          reason,
        },
        ipAddress: request.headers.get('x-forwarded-for') || null,
      })

      if (property.agent) {
        await db.agentNotification.create({
          data: {
            agentId: property.agent.id,
            title: 'Listing Submission Declined',
            message: `Your submission "${property.name}" was declined: ${reason}`,
            type: 'SUBMISSION_REJECTED',
            linkUrl: '/agent/properties',
          },
        }).catch(() => {})
      }
    }

    return NextResponse.json({
      success: true,
      submissionStatus: updatedProperty.submissionStatus,
      isPublished: updatedProperty.isPublished,
      adminFeedbackNotes: updatedProperty.adminFeedbackNotes,
      property: {
        id: updatedProperty.id,
        title: updatedProperty.name,
        slug: updatedProperty.slug,
        submissionStatus: updatedProperty.submissionStatus,
        isPublished: updatedProperty.isPublished,
        adminFeedbackNotes: updatedProperty.adminFeedbackNotes,
        updatedAt: updatedProperty.updatedAt.toISOString(),
      },
    })
  } catch (error) {
    console.error('Error reviewing property submission:', error)
    return NextResponse.json(
      { error: 'An unexpected error occurred while reviewing submission.' },
      { status: 500 }
    )
  }
}

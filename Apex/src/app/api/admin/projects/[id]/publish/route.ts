import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { reconcileFeaturedLaunches } from '@/lib/launchesQueue'
import { revalidatePropertyCms, revalidateHomepageCms } from '@/lib/revalidate'
import { scheduleKnowledgeSync } from '@/lib/ai/knowledgeSync'
import { sendAgentPropertyPublishedEmail } from '@/lib/email'

/**
 * POST /api/admin/projects/[id]/publish
 * Transitions project to PUBLISHED state (isPublished=true, isDraft=false, isPubliclyVisible=true).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.PROPERTIES_PUBLISH)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const project = await db.property.findUnique({
      where: { id },
      include: {
        country: { select: { slug: true } },
        agent: { select: { id: true, name: true, email: true, agentCode: true } },
      },
    })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (project.isArchived) {
      return NextResponse.json(
        { error: 'Cannot publish an archived project. Restore it first.' },
        { status: 400 }
      )
    }

    const updated = await db.property.update({
      where: { id },
      data: {
        isPublished: true,
        isDraft: false,
        isPubliclyVisible: true,
        submissionStatus: project.agentId ? 'APPROVED' : project.submissionStatus,
      },
    })

    // If published project is a featured launch, ensure launches queue is synchronized
    if (updated.isFeaturedLaunch) {
      await reconcileFeaturedLaunches(updated.id, false, updated.launchOrder || 1)
    }

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'PROJECT_PUBLISHED',
      entityType: 'Property',
      entityId: updated.id,
      summary: `Project "${updated.name}" published to live customer showcase`,
      metadata: {
        projectId: updated.id,
        isPublished: true,
        isDraft: false,
        isPubliclyVisible: true,
      },
    })

    revalidatePropertyCms({
      slug: updated.slug,
      countrySlug: project.country?.slug,
    })
    revalidateHomepageCms()
    scheduleKnowledgeSync('PROPERTY', updated.id)

    if (project.agent && !project.isPublished) {
      await db.agentNotification.create({
        data: {
          agentId: project.agent.id,
          title: 'Project Published Live',
          message: `Your property "${updated.name}" has been approved and published live on Apex Pacific Holdings.`,
          type: 'PROPERTY_PUBLISHED',
          linkUrl: '/agent/properties',
        },
      }).catch(() => {})

      const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
      sendAgentPropertyPublishedEmail({
        agentName: project.agent.name,
        agentEmail: project.agent.email,
        agentCode: project.agent.agentCode,
        propertyName: updated.name,
        city: updated.cityName,
        propertySlug: updated.slug,
        countrySlug: project.country?.slug,
        baseUrl: requestOrigin,
      }).catch((err) => {
        console.error('[AGENT_PROPERTY_PUBLISHED_EMAIL_ERROR]', updated.id, err)
      })
    }

    return NextResponse.json({
      ok: true,
      message: 'Project published successfully.',
      project: updated,
    })
  } catch (error) {
    console.error('Error publishing project:', error)
    return NextResponse.json({ error: 'Failed to publish project' }, { status: 500 })
  }
}

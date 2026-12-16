import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { requireAnyPermission, requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { revalidateOneTeamAndServices } from '@/lib/revalidate'
import { scheduleKnowledgeSync, scheduleKnowledgeDelete } from '@/lib/ai/knowledgeSync'

async function ensureServiceDeliverablesColumnsExist() {
  try {
    await db.$executeRawUnsafe(`
      ALTER TABLE "ServiceCategory"
        ADD COLUMN IF NOT EXISTS "deliverablesVideoUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "deliverablesImageUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "deliverablesSubtitle" TEXT,
        ADD COLUMN IF NOT EXISTS "deliverablesBannerHeading" TEXT,
        ADD COLUMN IF NOT EXISTS "deliverablesBannerSubtext" TEXT,
        ADD COLUMN IF NOT EXISTS "deliverablesBannerEyebrow" TEXT;
    `)
  } catch (err) {
    console.warn('[ServiceCategory] ensureServiceDeliverablesColumnsExist notice:', err)
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_READ)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const service = await db.serviceCategory.findUnique({
      where: { id },
      include: {
        properties: {
          include: { property: true },
        },
      },
    })

    if (!service) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 })
    }

    return NextResponse.json(service)
  } catch (error) {
    console.error('Error fetching service:', error)
    return NextResponse.json({ error: 'Failed to fetch service' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyPermission(request, [PERMISSIONS.SERVICES_UPDATE, PERMISSIONS.CONTENT_UPDATE])
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const existing = await db.serviceCategory.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 })
    }

    await ensureServiceDeliverablesColumnsExist()

    const body = await request.json()
    const {
      name,
      slug,
      subtitle,
      tagline,
      description,
      heroDescription,
      metaTitle,
      metaDescription,
      image,
      videoUrl,
      deliverablesVideoUrl,
      deliverablesImageUrl,
      deliverablesSubtitle,
      deliverablesBannerHeading,
      deliverablesBannerSubtext,
      deliverablesBannerEyebrow,
      architecturalFocus,
      deliverables,
      displayOrder,
      isPublished,
    } = body

    if ([image, videoUrl, deliverablesVideoUrl, deliverablesImageUrl].some((u) => typeof u === 'string' && u.trim().startsWith('/uploads/'))) {
      return NextResponse.json(
        { error: 'Local /uploads/ storage is disabled. Upload media to Cloudflare R2.' },
        { status: 400 }
      )
    }

    let newSlug = existing.slug
    if (slug && slug.trim() !== existing.slug) {
      newSlug = slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
      const duplicate = await db.serviceCategory.findUnique({
        where: { slug: newSlug },
      })
      if (duplicate && duplicate.id !== id) {
        return NextResponse.json({ error: `Slug "${newSlug}" is already in use.` }, { status: 400 })
      }
    }

    const parsedFocus =
      architecturalFocus !== undefined
        ? Array.isArray(architecturalFocus)
          ? architecturalFocus.map((s) => String(s).trim()).filter(Boolean)
          : []
        : undefined

    const parsedDeliverables =
      deliverables !== undefined
        ? Array.isArray(deliverables)
          ? deliverables
              .filter((d: any) => d && (d.title || d.description || d.detail))
              .map((d: any) => ({
                title: String(d.title || '').trim(),
                description: String(d.description || d.detail || '').trim(),
              }))
          : Prisma.DbNull
        : undefined

    let updated
    try {
      updated = await db.serviceCategory.update({
        where: { id },
        data: {
          ...(name !== undefined && { name: name.trim() }),
          ...(slug !== undefined && { slug: newSlug }),
          ...(subtitle !== undefined && { subtitle: subtitle || null }),
          ...(tagline !== undefined && { tagline: tagline || null }),
          ...(description !== undefined && { description: description || null }),
          ...(heroDescription !== undefined && { heroDescription: heroDescription || null }),
          ...(metaTitle !== undefined && {
            metaTitle: typeof metaTitle === 'string' ? metaTitle.trim() || null : null,
          }),
          ...(metaDescription !== undefined && {
            metaDescription: typeof metaDescription === 'string' ? metaDescription.trim() || null : null,
          }),
          ...(image !== undefined && { image: image || null }),
          ...(videoUrl !== undefined && { videoUrl: videoUrl || null }),
          ...(deliverablesVideoUrl !== undefined && { deliverablesVideoUrl: deliverablesVideoUrl || null }),
          ...(deliverablesImageUrl !== undefined && { deliverablesImageUrl: deliverablesImageUrl || null }),
          ...(deliverablesSubtitle !== undefined && { deliverablesSubtitle: deliverablesSubtitle || null }),
          ...(deliverablesBannerHeading !== undefined && { deliverablesBannerHeading: deliverablesBannerHeading || null }),
          ...(deliverablesBannerSubtext !== undefined && { deliverablesBannerSubtext: deliverablesBannerSubtext || null }),
          ...(deliverablesBannerEyebrow !== undefined && { deliverablesBannerEyebrow: deliverablesBannerEyebrow || null }),
          ...(parsedFocus !== undefined && { architecturalFocus: parsedFocus }),
          ...(parsedDeliverables !== undefined && { deliverables: parsedDeliverables }),
          ...(displayOrder !== undefined && {
            displayOrder: displayOrder !== '' ? parseInt(displayOrder, 10) : 0,
          }),
          ...(isPublished !== undefined && { isPublished: Boolean(isPublished) }),
        } as any,
      })
    } catch (updateErr: any) {
      if (updateErr?.message?.includes('deliverables') || updateErr?.name === 'PrismaClientValidationError') {
        updated = await db.serviceCategory.update({
          where: { id },
          data: {
            ...(name !== undefined && { name: name.trim() }),
            ...(slug !== undefined && { slug: newSlug }),
            ...(subtitle !== undefined && { subtitle: subtitle || null }),
            ...(tagline !== undefined && { tagline: tagline || null }),
            ...(description !== undefined && { description: description || null }),
            ...(heroDescription !== undefined && { heroDescription: heroDescription || null }),
            ...(image !== undefined && { image: image || null }),
            ...(videoUrl !== undefined && { videoUrl: videoUrl || null }),
            ...(parsedFocus !== undefined && { architecturalFocus: parsedFocus }),
            ...(parsedDeliverables !== undefined && { deliverables: parsedDeliverables }),
            ...(displayOrder !== undefined && {
              displayOrder: displayOrder !== '' ? parseInt(displayOrder, 10) : 0,
            }),
            ...(isPublished !== undefined && { isPublished: Boolean(isPublished) }),
          },
        })
        await db.$executeRawUnsafe(
          `UPDATE "ServiceCategory" SET 
            "deliverablesVideoUrl" = COALESCE($1, "deliverablesVideoUrl"), 
            "deliverablesImageUrl" = COALESCE($2, "deliverablesImageUrl"), 
            "deliverablesSubtitle" = COALESCE($3, "deliverablesSubtitle"),
            "deliverablesBannerHeading" = COALESCE($4, "deliverablesBannerHeading"),
            "deliverablesBannerSubtext" = COALESCE($5, "deliverablesBannerSubtext"),
            "deliverablesBannerEyebrow" = COALESCE($6, "deliverablesBannerEyebrow")
           WHERE "id" = $7`,
          deliverablesVideoUrl || null,
          deliverablesImageUrl || null,
          deliverablesSubtitle || null,
          deliverablesBannerHeading || null,
          deliverablesBannerSubtext || null,
          deliverablesBannerEyebrow || null,
          id
        )
      } else {
        throw updateErr
      }
    }

    revalidateOneTeamAndServices([existing.slug, updated.slug])
    scheduleKnowledgeSync('SERVICE', updated.id)

    if (image !== undefined) {
      const slugToOneTeamField: Record<string, string> = {
        'luxury-villas': 'luxuryVillasImageUrl',
        'commercial-properties': 'commercialImageUrl',
        'sky-residences': 'skyResidencesImageUrl',
        'waterfront-residences': 'waterfrontImageUrl',
      }
      const targetField = slugToOneTeamField[updated.slug] || slugToOneTeamField[existing.slug]
      if (targetField) {
        try {
          const oneTeamRow = await db.oneTeamContent.findFirst({ orderBy: { createdAt: 'asc' } })
          if (oneTeamRow) {
            await db.oneTeamContent.update({
              where: { id: oneTeamRow.id },
              data: { [targetField]: image || null, updatedBy: auth.email },
            })
          }
        } catch {
          // Non-fatal if OneTeamContent table is absent
        }
      }
    }

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'UPDATE',
      entityType: 'ServiceCategory',
      entityId: updated.id,
      summary: `Updated service category "${updated.name}" (${updated.slug})`,
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Error updating service:', error)
    return NextResponse.json({ error: 'Failed to update service' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.CONTENT_UPDATE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const existing = await db.serviceCategory.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 })
    }

    // Cascade delete propertyServices association
    await db.propertyService.deleteMany({ where: { serviceId: id } })
    await db.serviceCategory.delete({ where: { id } })
    revalidateOneTeamAndServices([existing.slug])
    scheduleKnowledgeDelete('SERVICE', id)

    return NextResponse.json({ ok: true, message: 'Service deleted' })
  } catch (error) {
    console.error('Error deleting service:', error)
    return NextResponse.json({ error: 'Failed to delete service' }, { status: 500 })
  }
}

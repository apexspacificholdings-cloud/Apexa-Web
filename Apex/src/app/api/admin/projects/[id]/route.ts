import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { reconcileFeaturedLaunches } from '@/lib/launchesQueue'
import { hasForbiddenFinancialFields } from '@/lib/projectValidation'
import { syncProjectMediaAssets } from '@/lib/mediaAssetStore'
import { revalidatePropertyCms, revalidateHomepageCms } from '@/lib/revalidate'
import { scheduleKnowledgeSync, scheduleKnowledgeDelete } from '@/lib/ai/knowledgeSync'
import { deleteR2Object, extractR2KeyFromUrl, listR2Objects } from '@/lib/mediaStorage'
import { Prisma } from '@prisma/client'

let propertyColumnsEnsured = false
async function ensurePropertyMobileColumnsExist() {
  if (propertyColumnsEnsured) return
  try {
    await db.$executeRawUnsafe(`
      ALTER TABLE "Property"
        ADD COLUMN IF NOT EXISTS "mainVideoMobileUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "mainVideoMobileThumb" TEXT;
    `)
    propertyColumnsEnsured = true
  } catch {
    // Continue cleanly if already exists
  }
}

/**
 * GET /api/admin/projects/[id]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.PROPERTIES_READ)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const project = await db.property.findUnique({
      where: { id },
      include: {
        country: true,
        images: { orderBy: { order: 'asc' } },
        services: {
          include: { service: true },
        },
        deals: {
          include: {
            closedBy: { select: { id: true, name: true, email: true } },
          },
        },
      },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    return NextResponse.json(project)
  } catch (error) {
    console.error('Error fetching project:', error)
    return NextResponse.json({ error: 'Failed to fetch project' }, { status: 500 })
  }
}

/**
 * PATCH /api/admin/projects/[id]
 * Descriptive Updates Only. Rejects financial fields with HTTP 400.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.PROPERTIES_UPDATE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const existing = await db.property.findUnique({
      where: { id },
      include: { country: { select: { slug: true } } },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (existing.isArchived) {
      return NextResponse.json(
        { error: 'Cannot edit an archived project. Restore it first.' },
        { status: 400 }
      )
    }

    await ensurePropertyMobileColumnsExist()
    const body = await request.json()

    // Enforce strict separation: reject forbidden financial fields
    const forbidden = hasForbiddenFinancialFields(body)
    if (forbidden.length > 0) {
      return NextResponse.json(
        {
          error: 'FORBIDDEN_FINANCIAL_FIELDS',
          message: `Financial fields (${forbidden.join(', ')}) cannot be modified via descriptive updates. Use PATCH /api/admin/projects/[id]/price instead.`,
        },
        { status: 400 }
      )
    }

    const {
      name,
      slug,
      countryId,
      cardLabel,
      tagline,
      shortDescription,
      description,
      metaTitle,
      metaDescription,
      type,
      beds,
      baths,
      area,
      cityName,
      locationLine,
      mainVideoUrl,
      mainVideoThumb,
      mainVideoMobileUrl,
      mainVideoMobileThumb,
      mainImage,
      spaceRoundImage,
      highlights,
      layoutVariant,
      bedroomsCount,
      bathroomsCount,
      areaNumeric,
      areaUnit,
      latitude,
      longitude,
      mapUrl,
      isFeaturedLaunch,
      launchOrder,
      launchDate,
      isSpaceInRound,
      spaceOrder,
      serviceIds,
      images,
      ownerExpectedPrice,
      agentCommissionPct,
      apexCommissionPct,
      submissionStatus,
    } = body

    let newSlug = existing.slug
    if (slug && slug.trim() !== existing.slug) {
      newSlug = slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
      const duplicate = await db.property.findUnique({
        where: { slug: newSlug },
      })
      if (duplicate && duplicate.id !== id) {
        return NextResponse.json(
          { error: `Slug "${newSlug}" is already taken by another project.` },
          { status: 400 }
        )
      }
    }

    // Quantitative validations
    if (latitude !== undefined && latitude !== null) {
      const lat = typeof latitude === 'number' ? latitude : parseFloat(latitude)
      if (isNaN(lat) || lat < -90 || lat > 90) {
        return NextResponse.json({ error: 'Latitude must be between -90 and 90 degrees.' }, { status: 400 })
      }
    }

    if (longitude !== undefined && longitude !== null) {
      const lng = typeof longitude === 'number' ? longitude : parseFloat(longitude)
      if (isNaN(lng) || lng < -180 || lng > 180) {
        return NextResponse.json({ error: 'Longitude must be between -180 and 180 degrees.' }, { status: 400 })
      }
    }

    const updateData: any = {
      ...(name !== undefined && { name: name.trim() }),
      ...(slug !== undefined && { slug: newSlug }),
      ...(countryId !== undefined && { countryId: countryId || null }),
      ...(cardLabel !== undefined && { cardLabel: cardLabel || null }),
      ...(tagline !== undefined && { tagline: tagline || null }),
      ...(shortDescription !== undefined && { shortDescription: shortDescription || null }),
      ...(description !== undefined && { description: description || null }),
      ...(metaTitle !== undefined && {
        metaTitle: typeof metaTitle === 'string' ? metaTitle.trim() || null : null,
      }),
      ...(metaDescription !== undefined && {
        metaDescription: typeof metaDescription === 'string' ? metaDescription.trim() || null : null,
      }),
      ...(type !== undefined && { type }),
      ...(beds !== undefined && { beds: beds || null }),
      ...(baths !== undefined && { baths: baths || null }),
      ...(area !== undefined && { area: area || null }),
      ...(cityName !== undefined && { cityName: cityName || null }),
      ...(locationLine !== undefined && { locationLine: locationLine || null }),
      ...(mainVideoUrl !== undefined && { mainVideoUrl: mainVideoUrl || null }),
      ...(mainVideoThumb !== undefined && { mainVideoThumb: mainVideoThumb || null }),
      ...(mainVideoMobileUrl !== undefined && { mainVideoMobileUrl: mainVideoMobileUrl || null }),
      ...(mainVideoMobileThumb !== undefined && { mainVideoMobileThumb: mainVideoMobileThumb || null }),
      ...(mainImage !== undefined && { mainImage: mainImage || null }),
      ...(spaceRoundImage !== undefined && { spaceRoundImage: spaceRoundImage || null }),
      ...(highlights !== undefined && {
        highlights: Array.isArray(highlights) ? highlights : [],
      }),
      ...(layoutVariant !== undefined && {
        layoutVariant: typeof layoutVariant === 'number' ? layoutVariant : parseInt(layoutVariant || '1', 10),
      }),
      ...(bedroomsCount !== undefined && {
        bedroomsCount: bedroomsCount !== null && bedroomsCount !== '' ? parseInt(bedroomsCount, 10) : null,
      }),
      ...(bathroomsCount !== undefined && {
        bathroomsCount: bathroomsCount !== null && bathroomsCount !== '' ? new Prisma.Decimal(bathroomsCount.toString()) : null,
      }),
      ...(areaNumeric !== undefined && {
        areaNumeric: areaNumeric !== null && areaNumeric !== '' ? new Prisma.Decimal(areaNumeric.toString()) : null,
      }),
      ...(areaUnit !== undefined && { areaUnit: areaUnit || 'sqft' }),
      ...(latitude !== undefined && {
        latitude: latitude !== null && latitude !== '' ? parseFloat(latitude.toString()) : null,
      }),
      ...(longitude !== undefined && {
        longitude: longitude !== null && longitude !== '' ? parseFloat(longitude.toString()) : null,
      }),
      ...(mapUrl !== undefined && { mapUrl: mapUrl ? mapUrl.trim() : null }),
      ...(isFeaturedLaunch !== undefined && { isFeaturedLaunch: Boolean(isFeaturedLaunch) }),
      ...(launchOrder !== undefined && {
        launchOrder: launchOrder !== null && launchOrder !== '' ? parseInt(launchOrder, 10) : null,
      }),
      ...(launchDate !== undefined && {
        launchDate: launchDate ? new Date(launchDate) : null,
      }),
      ...(isSpaceInRound !== undefined && { isSpaceInRound: Boolean(isSpaceInRound) }),
      ...(spaceOrder !== undefined && {
        spaceOrder: spaceOrder !== null && spaceOrder !== '' ? parseInt(spaceOrder, 10) : null,
      }),
      ...(ownerExpectedPrice !== undefined && {
        ownerExpectedPrice:
          ownerExpectedPrice !== null && ownerExpectedPrice !== ''
            ? new Prisma.Decimal(ownerExpectedPrice.toString())
            : null,
      }),
      ...(agentCommissionPct !== undefined && {
        agentCommissionPct:
          agentCommissionPct !== null && agentCommissionPct !== ''
            ? new Prisma.Decimal(agentCommissionPct.toString())
            : null,
      }),
      ...(apexCommissionPct !== undefined && {
        apexCommissionPct:
          apexCommissionPct !== null && apexCommissionPct !== ''
            ? new Prisma.Decimal(apexCommissionPct.toString())
            : null,
      }),
      ...(submissionStatus !== undefined && {
        submissionStatus,
      }),
    }

    // Guard against legacy local /uploads/ paths during updates
    const candidateUrls = [
      updateData.mainImage,
      updateData.mainVideoUrl,
      updateData.mainVideoThumb,
      updateData.mainVideoMobileUrl,
      updateData.mainVideoMobileThumb,
      updateData.spaceRoundImage,
      ...(Array.isArray(images) ? images.map((img: any) => (typeof img === 'string' ? img : img?.url)) : []),
    ]
    if (candidateUrls.some((u) => typeof u === 'string' && u.trim().startsWith('/uploads/'))) {
      return NextResponse.json(
        { error: 'Local /uploads/ storage is disabled. Upload all property media to Cloudflare R2.' },
        { status: 400 }
      )
    }

    const updated = await db.$transaction(async (tx) => {
      // Reconcile services if serviceIds provided
      if (Array.isArray(serviceIds)) {
        await tx.propertyService.deleteMany({
          where: { propertyId: id },
        })
        if (serviceIds.length > 0) {
          await tx.propertyService.createMany({
            data: serviceIds.map((sid: string) => ({
              propertyId: id,
              serviceId: sid,
            })),
          })
        }
      }

      // Reconcile gallery images if images provided
      if (Array.isArray(images)) {
        await tx.propertyImage.deleteMany({
          where: { propertyId: id },
        })
        const validImages = images
          .filter((img: any) => Boolean(img?.url && String(img.url).trim()))
          .map((img: any, idx: number) => ({
            propertyId: id,
            url: String(img.url).trim(),
            alt: img.alt ? String(img.alt).trim() : (img.description ? String(img.description).trim() : null),
            description: img.description ? String(img.description).trim() : (img.alt ? String(img.alt).trim() : null),
            order: typeof img.order === 'number' ? img.order : idx,
          }))
        if (validImages.length > 0) {
          await tx.propertyImage.createMany({
            data: validImages,
          })
        }
      }

      const saved = await tx.property.update({
        where: { id },
        data: updateData,
        include: {
          country: true,
          images: { orderBy: { order: 'asc' } },
          services: { include: { service: true } },
        },
      })

      await syncProjectMediaAssets(tx, {
        propertyId: saved.id,
        mainImage: saved.mainImage,
        mainVideoUrl: saved.mainVideoUrl,
        mainVideoThumb: saved.mainVideoThumb,
        mainVideoMobileUrl: (saved as any).mainVideoMobileUrl || null,
        mainVideoMobileThumb: (saved as any).mainVideoMobileThumb || null,
        spaceRoundImage: saved.spaceRoundImage,
        galleryImages: saved.images.map((img) => ({
          url: img.url,
          description: img.description || img.alt,
          order: img.order,
        })),
      })

      return saved
    })

    // Reconcile featured launches queue if isFeaturedLaunch was modified or launchOrder was changed
    if (isFeaturedLaunch !== undefined) {
      if (Boolean(isFeaturedLaunch)) {
        const orderNum =
          launchOrder !== undefined && launchOrder !== null && launchOrder !== ''
            ? parseInt(launchOrder, 10)
            : (existing.launchOrder || 1)
        await reconcileFeaturedLaunches(id, false, orderNum)
      } else {
        await reconcileFeaturedLaunches(id, true)
      }
    } else if (launchOrder !== undefined && existing.isFeaturedLaunch) {
      const orderNum = launchOrder !== null && launchOrder !== '' ? parseInt(launchOrder, 10) : 1
      await reconcileFeaturedLaunches(id, false, orderNum)
    }

    // Audit Log entry
    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'PROJECT_UPDATED',
      entityType: 'Property',
      entityId: updated.id,
      summary: `Project "${updated.name}" updated (descriptive fields)`,
      metadata: {
        projectId: updated.id,
        updatedFields: Object.keys(updateData),
      },
    })

    revalidatePropertyCms({
      slug: updated.slug,
      previousSlug: existing.slug,
      countrySlug: updated.country?.slug,
      previousCountrySlug: existing.country?.slug,
      serviceSlugs: updated.services.map((ps) => ps.service?.slug).filter(Boolean) as string[],
    })
    revalidateHomepageCms()
    scheduleKnowledgeSync('PROPERTY', updated.id)

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Error updating project:', error)
    return NextResponse.json({ error: 'Failed to update project' }, { status: 500 })
  }
}

/**
 * DELETE /api/admin/projects/[id]
 * Non-destructive soft-delete (archiving). Permanently preserves database record and media files.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.PROPERTIES_DELETE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const project = await db.property.findUnique({
      where: { id },
      include: {
        country: { select: { slug: true } },
        images: true,
      },
    })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const { searchParams } = new URL(request.url)
    const isPermanent = searchParams.get('permanent') === 'true'

    if (isPermanent) {
      // 1. Gather all R2 media associated with this property
      const r2KeysToDelete: string[] = []
      const addKeyIfR2 = (urlOrKey?: string | null) => {
        if (!urlOrKey) return
        const k = extractR2KeyFromUrl(urlOrKey)
        if (k && !r2KeysToDelete.includes(k)) r2KeysToDelete.push(k)
      }

      addKeyIfR2(project.mainImage)
      addKeyIfR2(project.mainVideoUrl)
      addKeyIfR2(project.mainVideoThumb)
      addKeyIfR2(project.spaceRoundImage)

      for (const img of project.images || []) {
        addKeyIfR2(img.url)
      }

      try {
        const mediaAssets = await db.mediaAsset.findMany({
          where: { propertyId: id },
          select: { r2Key: true },
        })
        for (const ma of mediaAssets) {
          if (ma.r2Key && !r2KeysToDelete.includes(ma.r2Key)) r2KeysToDelete.push(ma.r2Key)
        }
      } catch {
        // MediaAsset table might not exist in old migration
      }

      // Also discover and delete all files under the property's dedicated R2 folder prefix (e.g. properties/dubai/verdant-house/)
      if (project.country?.slug && project.slug) {
        try {
          const folderPrefix = `properties/${project.country.slug}/${project.slug}/`
          const folderItems = await listR2Objects(folderPrefix)
          for (const item of folderItems) {
            if (item.key && !r2KeysToDelete.includes(item.key)) {
              r2KeysToDelete.push(item.key)
            }
          }
        } catch (prefixErr) {
          console.warn('[Permanent Delete] Could not list R2 folder prefix:', prefixErr)
        }
      }

      // 2. Delete each R2 object permanently from Cloudflare R2
      const deletedR2Keys: string[] = []
      for (const key of r2KeysToDelete) {
        try {
          await deleteR2Object(key)
          deletedR2Keys.push(key)
        } catch (err) {
          console.warn(`[Permanent Delete] Failed to delete R2 object "${key}":`, err)
        }
      }

      // 3. Delete DB relations
      try {
        await db.propertyImage.deleteMany({ where: { propertyId: id } })
      } catch {}
      try {
        await db.propertyService.deleteMany({ where: { propertyId: id } })
      } catch {}
      try {
        await db.dealFinancialAdjustment.deleteMany({ where: { deal: { propertyId: id } } })
      } catch {}
      try {
        await db.deal.deleteMany({ where: { propertyId: id } })
      } catch {}
      try {
        await db.propertyValuationSnapshot.deleteMany({ where: { propertyId: id } })
      } catch {}
      try {
        await db.mediaAsset.deleteMany({ where: { propertyId: id } })
      } catch {}

      // 4. Delete the property row
      await db.property.delete({ where: { id } })

      // 5. Reconcile space in round queue if needed
      if (project.isSpaceInRound) {
        const remainingSpaces = await db.property.findMany({
          where: { isSpaceInRound: true, isArchived: false },
          orderBy: { spaceOrder: 'asc' },
        })
        for (let i = 0; i < remainingSpaces.length; i++) {
          await db.property.update({
            where: { id: remainingSpaces[i].id },
            data: { spaceOrder: i + 1 },
          })
        }
      }

      // Reconcile featured launches queue if needed
      if (project.isFeaturedLaunch) {
        await reconcileFeaturedLaunches(id, true)
      }

      // Audit Log entry
      await logAdminActivity({
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'PROJECT_PURGED',
        entityType: 'Property',
        entityId: id,
        summary: `Project "${project.name}" permanently purged. ${deletedR2Keys.length} R2 media files deleted.`,
        metadata: {
          projectId: id,
          deletedR2Keys,
        },
      })

      revalidatePropertyCms({
        slug: project.slug,
        countrySlug: project.country?.slug,
      })
      scheduleKnowledgeDelete('PROPERTY', id)

      return NextResponse.json({
        ok: true,
        purged: true,
        message: `Project "${project.name}" permanently deleted and ${deletedR2Keys.length} Cloudflare R2 media files purged.`,
        deletedR2Count: deletedR2Keys.length,
      })
    }

    if (project.isArchived) {
      return NextResponse.json({ error: 'Project is already archived.' }, { status: 400 })
    }

    let reason = 'Administrative archive'
    try {
      await ensurePropertyMobileColumnsExist()
    const body = await request.json()
      if (body?.reason && typeof body.reason === 'string') {
        reason = body.reason.trim()
      }
    } catch {
      // Empty or absent body is acceptable
    }

    const archived = await db.property.update({
      where: { id },
      data: {
        isArchived: true,
        isPublished: false,
        isPubliclyVisible: false,
        isSpaceInRound: false,
        spaceOrder: null,
        archivedAt: new Date(),
        archivedById: auth.id,
        archivedReason: reason,
      },
    })

    // Reconcile space in round queue: re-sequence remaining slots
    if (project.isSpaceInRound) {
      const remainingSpaces = await db.property.findMany({
        where: { isSpaceInRound: true, isArchived: false },
        orderBy: { spaceOrder: 'asc' },
      })
      for (let i = 0; i < remainingSpaces.length; i++) {
        await db.property.update({
          where: { id: remainingSpaces[i].id },
          data: { spaceOrder: i + 1 },
        })
      }
    }

    // Reconcile featured launches queue: remove archived project from launches
    if (archived.isFeaturedLaunch) {
      await reconcileFeaturedLaunches(id, true)
    }

    // Audit Log entry
    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'PROJECT_ARCHIVED',
      entityType: 'Property',
      entityId: archived.id,
      summary: `Project "${archived.name}" moved to Deleted Projects archive: ${reason}`,
      metadata: {
        projectId: archived.id,
        reason,
        archivedAt: archived.archivedAt?.toISOString(),
      },
    })

    revalidatePropertyCms({
      slug: archived.slug,
      countrySlug: project.country?.slug,
    })
    scheduleKnowledgeDelete('PROPERTY', archived.id)

    return NextResponse.json({
      ok: true,
      message: 'Project safely archived to Deleted Projects section.',
      project: archived,
    })
  } catch (error) {
    console.error('Error archiving project:', error)
    return NextResponse.json({ error: 'Failed to archive project' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { sendAgentVerificationApprovedEmail } from '@/lib/email'
import { encryptVaultCredential } from '@/lib/vaultCrypto'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/agents/[id]
 * Retrieves the full agent dossier including KYC verification documents,
 * portfolio of submitted properties, and original inquiry linkage.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const { id } = await params
    const agent = await db.agent.findUnique({
      where: { id },
      include: {
        inquiry: {
          select: {
            id: true,
            enquiryRef: true,
            name: true,
            email: true,
            phone: true,
            source: true,
            submittedAt: true,
          },
        },
        properties: {
          orderBy: { createdAt: 'desc' },
          include: {
            images: {
              orderBy: { order: 'asc' },
              select: {
                id: true,
                url: true,
                isCover: true,
              },
            },
          },
        },
      },
    })

    if (!agent) {
      return NextResponse.json(
        { success: false, error: 'Agent profile not found.' },
        { status: 404 }
      )
    }

    const serializedProperties = agent.properties.map((p) => ({
      id: p.id,
      title: p.name,
      slug: p.slug,
      submissionStatus: p.submissionStatus,
      mandateType: p.mandateType,
      ownerExpectedPrice: p.ownerExpectedPrice ? Number(p.ownerExpectedPrice) : null,
      agentCommissionPct: p.agentCommissionPct ? Number(p.agentCommissionPct) : null,
      apexCommissionPct: p.apexCommissionPct ? Number(p.apexCommissionPct) : null,
      askingPriceNumeric: p.askingPriceNumeric ? Number(p.askingPriceNumeric) : null,
      askingCurrency: p.askingCurrency || 'AED',
      price: p.price,
      isPublished: p.isPublished,
      cityName: p.cityName,
      bedroomsCount: p.bedroomsCount,
      bathroomsCount: p.bathroomsCount ? Number(p.bathroomsCount) : null,
      coverImageUrl: p.images.find((img) => img.isCover)?.url || p.images[0]?.url || null,
      imagesCount: p.images.length,
      createdAt: p.createdAt.toISOString(),
    }))

    return NextResponse.json({
      success: true,
      agent: {
        id: agent.id,
        agentCode: agent.agentCode,
        name: agent.name,
        email: agent.email,
        phone: agent.phone,
        verificationStatus: agent.verificationStatus,
        locationCity: agent.locationCity,
        agencyName: agent.agencyName,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
        govtIdUrl: agent.govtIdUrl,
        licenseUrl: agent.licenseUrl,
        photoUrl: agent.photoUrl,
        tempPassword: agent.tempPassword || null,
        passwordUpdatedAt: agent.passwordUpdatedAt ? agent.passwordUpdatedAt.toISOString() : null,
        additionalDocs: agent.additionalDocs || [],
        inquiry: agent.inquiry,
        properties: serializedProperties,
        propertiesCount: serializedProperties.length,
        createdAt: agent.createdAt.toISOString(),
        updatedAt: agent.updatedAt.toISOString(),
      },
    })
  } catch (error: any) {
    console.error('Error fetching agent dossier:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve agent dossier.' },
      { status: 500 }
    )
  }
}

/**
 * PATCH /api/admin/agents/[id]
 * Updates agent verification status (e.g. one-click verify to VERIFIED, or suspend)
 * or designated commission percentage.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const { id } = await params
    const body = await request.json()
    const {
      verificationStatus,
      defaultCommissionPct,
      agencyName,
      locationCity,
      name,
      email,
      phone,
      newPassword,
    } = body

    const dataToUpdate: any = {}

    if (
      verificationStatus &&
      ['UNVERIFIED', 'PENDING_REVIEW', 'VERIFIED', 'SUSPENDED'].includes(verificationStatus)
    ) {
      dataToUpdate.verificationStatus = verificationStatus
    }

    if (defaultCommissionPct !== undefined && defaultCommissionPct !== null) {
      dataToUpdate.defaultCommissionPct = Math.max(0, Math.min(100, Number(defaultCommissionPct)))
    }

    if (agencyName !== undefined) {
      dataToUpdate.agencyName = agencyName ? String(agencyName).trim() : null
    }

    if (locationCity !== undefined) {
      dataToUpdate.locationCity = locationCity ? String(locationCity).trim() : null
    }

    if (name !== undefined) {
      const trimmedName = String(name).trim()
      if (trimmedName.length < 2) {
        return NextResponse.json(
          { success: false, error: 'Agent name must be at least 2 characters.' },
          { status: 400 }
        )
      }
      dataToUpdate.name = trimmedName
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase()
      if (!normalizedEmail.includes('@')) {
        return NextResponse.json(
          { success: false, error: 'A valid email address is required.' },
          { status: 400 }
        )
      }
      const conflict = await db.agent.findFirst({
        where: { email: normalizedEmail, id: { not: id } },
        select: { id: true },
      })
      if (conflict) {
        return NextResponse.json(
          { success: false, error: 'Another agent is already using this email address.' },
          { status: 409 }
        )
      }
      dataToUpdate.email = normalizedEmail
    }

    if (phone !== undefined) {
      dataToUpdate.phone = phone ? String(phone).trim() : null
    }

    let passwordChanged = false
    if (newPassword !== undefined && String(newPassword).trim().length > 0) {
      const pw = String(newPassword).trim()
      if (pw.length < 6) {
        return NextResponse.json(
          { success: false, error: 'New password must be at least 6 characters.' },
          { status: 400 }
        )
      }
      const vaultPayload = encryptVaultCredential(pw)
      const now = new Date()
      dataToUpdate.passwordHash = await bcrypt.hash(pw, 10)
      dataToUpdate.tempPassword = null
      dataToUpdate.encryptedCredential = vaultPayload.encryptedCredential
      dataToUpdate.credentialIv = vaultPayload.credentialIv
      dataToUpdate.credentialTag = vaultPayload.credentialTag
      dataToUpdate.credentialUpdatedAt = now
      dataToUpdate.passwordUpdatedAt = now
      passwordChanged = true
    }

    const existingAgent = await db.agent.findUnique({
      where: { id },
      select: { verificationStatus: true },
    })

    const updated = await db.agent.update({
      where: { id },
      data: dataToUpdate,
    })

    if (
      verificationStatus === 'VERIFIED' &&
      existingAgent?.verificationStatus !== 'VERIFIED'
    ) {
      await db.agentNotification.create({
        data: {
          agentId: updated.id,
          title: 'Verification Approved — Welcome to Apex',
          message:
            'Your compliance documents have been verified and approved. Your Agent Portal is now fully unlocked.',
          type: 'PROFILE_VERIFIED',
          linkUrl: '/agent/dashboard',
        },
      }).catch(() => {})

      const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
      sendAgentVerificationApprovedEmail({
        agentCode: updated.agentCode,
        name: updated.name,
        email: updated.email,
        baseUrl: requestOrigin,
      }).catch((err) => {
        console.error('[AGENT_APPROVED_EMAIL_ERROR]', updated.agentCode, err)
      })
    }

    const auditMeta = { ...dataToUpdate }
    delete auditMeta.passwordHash

    await logAdminActivity({
      adminId: (adminOrRes as any).id || null,
      adminEmail: (adminOrRes as any).email || 'admin@apexpacificholdings.com',
      action: 'AGENT_PROFILE_UPDATED',
      entityType: 'Agent',
      entityId: updated.id,
      summary: `Updated agent ${updated.agentCode} (${updated.name})${passwordChanged ? ' [password reset]' : ''}`,
      metadata: auditMeta,
    })

    return NextResponse.json({
      success: true,
      agent: {
        id: updated.id,
        agentCode: updated.agentCode,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        verificationStatus: updated.verificationStatus,
        defaultCommissionPct: Number(updated.defaultCommissionPct),
        agencyName: updated.agencyName,
        locationCity: updated.locationCity,
      },
    })
  } catch (error: any) {
    console.error('Error updating agent:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update agent details.' },
      { status: 500 }
    )
  }
}

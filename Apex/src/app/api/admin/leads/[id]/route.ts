import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { normalizeLeadEmail, normalizeLeadPhone } from '@/lib/leads'
import { computePerSqftCommission } from '@/lib/agent/financialCalculator'
import { LeadSource, LeadStatus } from '@prisma/client'

const updateLeadSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional().nullable().or(z.literal('')),
  phone: z.string().trim().min(5).optional().nullable().or(z.literal('')),
  country: z.string().trim().optional().nullable(),
  status: z.nativeEnum(LeadStatus).optional(),
  source: z.nativeEnum(LeadSource).optional(),
  notes: z.string().trim().optional().nullable(),
  assignedAdminId: z.string().trim().optional().nullable(),
  assignedAgentId: z.string().trim().optional().nullable(),
  assignedSqft: z.number().nonnegative().optional().nullable(),
  commissionRatePerSqft: z.number().nonnegative().optional().nullable(),
  commissionCurrency: z.string().trim().max(3).optional().nullable(),
  revoke: z.boolean().optional(),
  lostReason: z.string().trim().optional().nullable(),
  addPropertyId: z.string().trim().min(1).optional(),
  removePropertyId: z.string().trim().min(1).optional(),
  interestId: z.string().trim().min(1).optional(),
  interestStatus: z.nativeEnum(LeadStatus).optional(),
})

/**
 * GET /api/admin/leads/[id]
 * Returns full customer profile: interested properties, linked messages,
 * follow-ups, deals, and audit logs.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params

    const [lead, auditLogs] = await Promise.all([
      db.lead.findUnique({
        where: { id },
        include: {
          assignedAdmin: { select: { id: true, name: true, email: true } },
          assignedAgent: {
            select: { id: true, agentCode: true, name: true, email: true, verificationStatus: true },
          },
          propertyInterests: {
            include: {
              property: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  cityName: true,
                  price: true,
                  area: true,
                  areaSqft: true,
                  commissionRatePerSqft: true,
                  hasCompletedDeal: true,
                  country: { select: { name: true, slug: true } },
                },
              },
              recommendedByAgent: { select: { id: true, name: true, agentCode: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
          communications: {
            include: {
              agent: { select: { id: true, name: true, agentCode: true } },
              admin: { select: { id: true, name: true, email: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
          enquiries: {
            include: {
              property: { select: { id: true, name: true, slug: true } },
              notes: {
                include: { author: { select: { id: true, name: true, email: true } } },
                orderBy: { createdAt: 'desc' },
              },
              replies: {
                include: { sender: { select: { id: true, name: true, email: true } } },
                orderBy: { sentAt: 'desc' },
              },
            },
            orderBy: { submittedAt: 'desc' },
          },
          followUps: {
            include: {
              property: { select: { id: true, name: true, slug: true } },
              assignedAdmin: { select: { id: true, name: true, email: true } },
            },
            orderBy: { dueAt: 'asc' },
          },
          deals: {
            include: {
              property: { select: { id: true, name: true, slug: true, cityName: true } },
              submittedByAgent: { select: { id: true, name: true, agentCode: true } },
              adjustments: { orderBy: { adjustmentSequence: 'desc' } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      db.adminActivityLog.findMany({
        where: { entityType: 'LEAD', entityId: id },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ])

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
    }

    return NextResponse.json({ lead, auditLogs })
  } catch (error) {
    console.error('Error fetching lead profile:', error)
    return NextResponse.json({ error: 'Failed to load lead profile.' }, { status: 500 })
  }
}

/**
 * PATCH /api/admin/leads/[id]
 * Updates lead details, status, assignment, or property interests.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_UPDATE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const existing = await db.lead.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
    }

    const rawBody = await request.json()
    const parsed = updateLeadSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const updateData: Record<string, any> = {}

    if (data.name !== undefined) updateData.name = data.name
    if (data.email !== undefined) updateData.email = normalizeLeadEmail(data.email || null)
    if (data.phone !== undefined) updateData.phone = normalizeLeadPhone(data.phone || null)
    if (data.country !== undefined) updateData.country = data.country?.trim() || null
    if (data.source !== undefined) updateData.source = data.source
    if (data.notes !== undefined) updateData.notes = data.notes?.trim() || null
    if (data.assignedAdminId !== undefined) updateData.assignedAdminId = data.assignedAdminId || null
    if (data.lostReason !== undefined) updateData.lostReason = data.lostReason?.trim() || null

    let newlyAssignedAgent: { id: string; agentCode: string; name: string } | null = null
    if (data.assignedAgentId !== undefined) {
      const cleanAgentId = data.assignedAgentId?.trim() || null
      if (cleanAgentId) {
        const targetAgent = await db.agent.findUnique({
          where: { id: cleanAgentId },
          select: { id: true, agentCode: true, name: true },
        })
        if (!targetAgent) {
          return NextResponse.json({ error: 'Selected agent not found.' }, { status: 404 })
        }
        updateData.assignedAgentId = targetAgent.id
        if (existing.assignedAgentId !== targetAgent.id) {
          updateData.assignedAgentAt = new Date()
          newlyAssignedAgent = targetAgent
        }
      } else {
        updateData.assignedAgentId = null
        updateData.assignedAgentAt = null
      }
    }

    if (
      data.assignedSqft !== undefined ||
      data.commissionRatePerSqft !== undefined ||
      data.commissionCurrency !== undefined
    ) {
      const nextSqft =
        data.assignedSqft !== undefined
          ? data.assignedSqft
          : existing.assignedSqft !== null
          ? Number(existing.assignedSqft)
          : null
      const nextRate =
        data.commissionRatePerSqft !== undefined
          ? data.commissionRatePerSqft
          : existing.commissionRatePerSqft !== null
          ? Number(existing.commissionRatePerSqft)
          : null

      updateData.assignedSqft = nextSqft
      updateData.commissionRatePerSqft = nextRate
      updateData.commissionCurrency = (
        data.commissionCurrency ||
        existing.commissionCurrency ||
        'INR'
      ).toUpperCase()
      if (nextSqft && nextRate && nextSqft > 0 && nextRate > 0) {
        updateData.estimatedCommission = computePerSqftCommission(nextSqft, nextRate)
        updateData.commissionStatus = 'CONFIRMED'
      } else {
        updateData.estimatedCommission = null
      }
    }

    if (data.revoke) {
      updateData.isDeleted = false
      updateData.deletedAt = null
      updateData.deletedByAdminId = null
      updateData.deletedReason = null
    }

    if (data.status !== undefined) {
      updateData.status = data.status
      if (data.status === LeadStatus.CONVERTED && !existing.convertedAt) {
        updateData.convertedAt = new Date()
      } else if (data.status !== LeadStatus.CONVERTED && existing.status === LeadStatus.CONVERTED) {
        updateData.convertedAt = null
      }
    }

    const updated = await db.$transaction(async (tx) => {
      if (data.addPropertyId) {
        await tx.leadPropertyInterest.upsert({
          where: {
            leadId_propertyId: { leadId: id, propertyId: data.addPropertyId },
          },
          update: {},
          create: { leadId: id, propertyId: data.addPropertyId, source: 'ADMIN_LINKED' },
        })
      }

      if (data.removePropertyId) {
        await tx.leadPropertyInterest.deleteMany({
          where: { leadId: id, propertyId: data.removePropertyId },
        })
      }

      if (data.interestId && data.interestStatus) {
        await tx.leadPropertyInterest.updateMany({
          where: { id: data.interestId, leadId: id },
          data: { pipelineStatus: data.interestStatus },
        })
      }

      return tx.lead.update({
        where: { id },
        data: updateData,
        include: {
          assignedAdmin: { select: { id: true, name: true, email: true } },
          assignedAgent: {
            select: { id: true, agentCode: true, name: true, email: true, verificationStatus: true },
          },
          propertyInterests: {
            include: { property: { select: { id: true, name: true, slug: true } } },
          },
        },
      })
    })

    if (newlyAssignedAgent) {
      const interestedNames = updated.propertyInterests
        .map((pi) => pi.property.name)
        .filter(Boolean)
        .slice(0, 2)
        .join(', ')
      await db.agentNotification
        .create({
          data: {
            agentId: newlyAssignedAgent.id,
            title: 'New Lead Assigned to You',
            message: `Admin assigned buyer lead "${updated.name}" (${updated.leadRef})${
              interestedNames ? ` interested in ${interestedNames}` : ''
            }. Open Assigned Leads to review contact details and follow up.`,
            type: 'LEAD_ASSIGNED',
            linkUrl: '/agent/leads',
          },
        })
        .catch((err) => {
          console.error('Non-fatal: Failed to create agent lead notification:', err)
        })
    }

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: newlyAssignedAgent
        ? 'ASSIGN_LEAD_TO_AGENT'
        : data.status && data.status !== existing.status
          ? 'LEAD_STATUS_CHANGE'
          : 'UPDATE_LEAD',
      entityType: 'LEAD',
      entityId: id,
      summary: newlyAssignedAgent
        ? `Assigned lead ${existing.leadRef} to agent ${newlyAssignedAgent.name} (${newlyAssignedAgent.agentCode})`
        : `Updated lead ${existing.leadRef}${data.status ? ` (status: ${data.status})` : ''}`,
      metadata: {
        previousStatus: existing.status,
        newStatus: updated.status,
        assignedAgentId: updated.assignedAgentId,
      },
    })

    return NextResponse.json({ lead: updated })
  } catch (error) {
    console.error('Error updating lead:', error)
    return NextResponse.json({ error: 'Failed to update lead.' }, { status: 500 })
  }
}

/**
 * DELETE /api/admin/leads/[id]
 * Soft-deletes a lead (moves to Deleted Leads, preserves history for Revoke, notifies assigned agent).
 * Pass ?permanent=true only for hard deletion.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_DELETE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const permanent = request.nextUrl.searchParams.get('permanent') === 'true'
    const body = await request.json().catch(() => ({}))
    const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim() : null

    const existing = await db.lead.findUnique({
      where: { id },
      select: { id: true, leadRef: true, name: true, assignedAgentId: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
    }

    if (permanent) {
      await db.lead.delete({ where: { id } })
    } else {
      await db.lead.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedByAdminId: auth.id,
          deletedReason: reason,
        },
      })

      if (existing.assignedAgentId) {
        await db.agentNotification
          .create({
            data: {
              agentId: existing.assignedAgentId,
              title: 'Lead Removed by Apex Administrator',
              message: `Lead "${existing.name}" (${existing.leadRef}) has been removed by Apex Administrator.`,
              type: 'LEAD_REMOVED',
              linkUrl: '/agent/leads',
            },
          })
          .catch(() => {})
      }
    }

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: permanent ? 'DELETE_LEAD_PERMANENT' : 'DELETE_LEAD',
      entityType: 'LEAD',
      entityId: id,
      summary: `${permanent ? 'Permanently deleted' : 'Removed'} lead ${existing.leadRef} (${existing.name})`,
    })

    return NextResponse.json({ ok: true, deletedId: id })
  } catch (error) {
    console.error('Error deleting lead:', error)
    return NextResponse.json({ error: 'Failed to delete lead.' }, { status: 500 })
  }
}

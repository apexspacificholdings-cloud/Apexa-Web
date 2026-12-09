import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'
import { generateNextAgentCode } from '@/lib/agent/agentIdGenerator'
import { logAdminActivity } from '@/lib/activityLog'
import { sendAgentWelcomeEmail } from '@/lib/email'
import { encryptVaultCredential } from '@/lib/vaultCrypto'

/**
 * GET /api/admin/agents
 * Lists all agents with optional filtering by verificationStatus or search keyword.
 */
export async function GET(request: NextRequest) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const search = searchParams.get('search')?.trim()

    const where: any = {}

    if (status && ['UNVERIFIED', 'PENDING_REVIEW', 'VERIFIED', 'SUSPENDED'].includes(status)) {
      where.verificationStatus = status
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { agentCode: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { agencyName: { contains: search, mode: 'insensitive' } },
      ]
    }

    const agents = await db.agent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            properties: true,
          },
        },
        inquiry: {
          select: {
            id: true,
            enquiryRef: true,
            source: true,
            submittedAt: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      agents: agents.map((agent) => ({
        id: agent.id,
        agentCode: agent.agentCode,
        name: agent.name,
        email: agent.email,
        phone: agent.phone,
        verificationStatus: agent.verificationStatus,
        locationCity: agent.locationCity,
        agencyName: agent.agencyName,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
        propertiesCount: agent._count.properties,
        inquiryRef: agent.inquiry?.enquiryRef || null,
        createdAt: agent.createdAt.toISOString(),
      })),
    })
  } catch (err: any) {
    console.error('Error in GET /api/admin/agents:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error fetching agents.' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/admin/agents
 * Creates a new agent, atomically assigns the next unique agentCode,
 * and sets up a secure bcrypt temporary password.
 * Optionally links to an existing Enquiry.
 */
export async function POST(request: NextRequest) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const body = await request.json()
    const {
      name,
      email,
      phone,
      defaultCommissionPct,
      agencyName,
      locationCity,
      enquiryId,
      customPassword,
    } = body

    // 1. Validation
    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json(
        { success: false, error: 'Agent legal name is required.' },
        { status: 400 }
      )
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'A valid email address is required.' },
        { status: 400 }
      )
    }

    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return NextResponse.json(
        { success: false, error: 'Agent phone / WhatsApp number is required.' },
        { status: 400 }
      )
    }

    const normalizedEmail = email.trim().toLowerCase()

    // 2. Duplicate email check:
    // If converting from an enquiry (enquiryId present), gracefully link and return existing credentials.
    // If direct agent creation, return HTTP 400 preventing duplicates.
    const existingAgent = await db.agent.findUnique({
      where: { email: normalizedEmail },
    })

    if (existingAgent) {
      if (enquiryId) {
        await db.enquiry
          .update({
            where: { id: enquiryId },
            data: { status: 'IN_PROGRESS' },
          })
          .catch(() => {})

        if (!existingAgent.inquiryId) {
          await db.agent
            .update({
              where: { id: existingAgent.id },
              data: { inquiryId: enquiryId },
            })
            .catch(() => {})
        }

        return NextResponse.json({
          success: true,
          alreadyExists: true,
          agent: {
            id: existingAgent.id,
            agentCode: existingAgent.agentCode,
            name: existingAgent.name,
            email: existingAgent.email,
            phone: existingAgent.phone,
            verificationStatus: existingAgent.verificationStatus,
            status: (existingAgent as any).status || 'ACTIVE',
          },
          temporaryPassword:
            existingAgent.tempPassword || 'Account active (Existing credentials)',
          message: `Agent already registered under Agent ID ${existingAgent.agentCode}. Enquiry linked successfully.`,
        })
      }

      return NextResponse.json(
        {
          success: false,
          error: `An agent with email "${normalizedEmail}" already exists with Agent ID ${existingAgent.agentCode}.`,
        },
        { status: 400 }
      )
    }

    // 3. Enquiry verification (if provided)
    if (enquiryId) {
      const existingEnquiry = await db.enquiry.findUnique({
        where: { id: enquiryId },
      })
      if (!existingEnquiry) {
        return NextResponse.json(
          { success: false, error: 'Referenced enquiry was not found.' },
          { status: 404 }
        )
      }
    }

    // 4. Generate temporary password
    const temporaryPassword =
      customPassword && typeof customPassword === 'string' && customPassword.length >= 8
        ? customPassword
        : `Apex#${crypto.randomBytes(4).toString('hex').toUpperCase()}@26`

    const passwordHash = await bcrypt.hash(temporaryPassword, 10)
    const vaultPayload = encryptVaultCredential(temporaryPassword)
    const now = new Date()

    // 5. Generate atomic Agent Code and create Agent inside transaction
    const commissionNum =
      defaultCommissionPct !== undefined && defaultCommissionPct !== null
        ? Math.max(0, Math.min(100, Number(defaultCommissionPct)))
        : 2.00

    const newAgent = await db.$transaction(async (tx) => {
      const agentCode = await generateNextAgentCode(tx)

      const created = await tx.agent.create({
        data: {
          agentCode,
          name: name.trim(),
          email: normalizedEmail,
          phone: phone.trim(),
          passwordHash,
          tempPassword: null,
          encryptedCredential: vaultPayload.encryptedCredential,
          credentialIv: vaultPayload.credentialIv,
          credentialTag: vaultPayload.credentialTag,
          credentialUpdatedAt: now,
          passwordUpdatedAt: now,
          verificationStatus: 'UNVERIFIED',
          locationCity: locationCity ? String(locationCity).trim() : null,
          agencyName: agencyName ? String(agencyName).trim() : null,
          defaultCommissionPct: commissionNum,
          inquiryId: enquiryId || null,
        },
      })

      // If linked from enquiry, update enquiry status and add audit note
      if (enquiryId) {
        await tx.enquiry.update({
          where: { id: enquiryId },
          data: {
            status: 'IN_PROGRESS',
          },
        })

        await tx.enquiryNote.create({
          data: {
            enquiryId,
            authorId: (adminOrRes as any).id || null,
            note: `Converted to Agent: Assigned Agent Code ${agentCode} (${name.trim()}). Account credentials issued.`,
          },
        })
      }

      return created
    })

    // 6. Audit logging
    await logAdminActivity({
      adminId: (adminOrRes as any).id || null,
      adminEmail: (adminOrRes as any).email || 'admin@apexpacificholdings.com',
      action: 'AGENT_CREATED',
      entityType: 'Agent',
      entityId: newAgent.id,
      summary: `Created Agent ${newAgent.agentCode} (${newAgent.name}) with email ${newAgent.email}`,
      metadata: {
        agentCode: newAgent.agentCode,
        email: newAgent.email,
        enquiryId: enquiryId || null,
      },
    })

    // 7. Dispatch luxury welcome email with credentials to the agent (non-blocking)
    sendAgentWelcomeEmail({
      agentCode: newAgent.agentCode,
      name: newAgent.name,
      email: newAgent.email,
      temporaryPassword,
      defaultCommissionPct: Number(newAgent.defaultCommissionPct),
    }).catch((emailErr) => {
      console.warn('[AGENT_WELCOME_EMAIL] Could not dispatch email:', emailErr)
    })

    return NextResponse.json({
      success: true,
      agent: {
        id: newAgent.id,
        agentCode: newAgent.agentCode,
        name: newAgent.name,
        email: newAgent.email,
        phone: newAgent.phone,
        verificationStatus: newAgent.verificationStatus,
        locationCity: newAgent.locationCity,
        agencyName: newAgent.agencyName,
        defaultCommissionPct: Number(newAgent.defaultCommissionPct),
        createdAt: newAgent.createdAt.toISOString(),
      },
      temporaryPassword,
    })
  } catch (err: any) {
    console.error('Error in POST /api/admin/agents:', err)
    return NextResponse.json(
      { success: false, error: err?.message || 'Internal server error creating agent.' },
      { status: 500 }
    )
  }
}

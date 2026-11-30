import { NextRequest, NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { sendEnquiryNotification } from '@/lib/email'
import crypto from 'crypto'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    const agent = await db.agent.findUnique({
      where: { id: session.id },
      select: { email: true, agentCode: true },
    })

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    const enquiries = await db.enquiry.findMany({
      where: {
        OR: [
          { email: agent.email },
          { serviceInterest: { contains: agent.agentCode } },
        ],
      },
      include: {
        replies: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            senderEmail: true,
            body: true,
            direction: true,
            deliveryStatus: true,
            subject: true,
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
      take: 50,
    })

    return NextResponse.json({ enquiries })
  } catch (error) {
    console.error('Error fetching agent support inquiries:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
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
        name: true,
        email: true,
        phone: true,
        agencyName: true,
      },
    })

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    const body = await req.json().catch(() => ({}))
    const { subject, message, category } = body

    if (!subject || !subject.trim()) {
      return NextResponse.json({ error: 'Subject is required' }, { status: 400 })
    }
    if (!message || !message.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 })
    }

    const refSuffix = crypto.randomBytes(3).toString('hex').toUpperCase()
    const enquiryRef = `AGT-${agent.agentCode}-${refSuffix}`
    const classification = category?.trim() || 'General Advisory'

    const enquiry = await db.enquiry.create({
      data: {
        enquiryRef,
        name: agent.name,
        email: agent.email,
        phone: agent.phone || '+971 4 000 0000',
        country: 'United Arab Emirates',
        source: 'AGENT_PORTAL_SUPPORT',
        serviceInterest: `Agent Desk: ${classification} [${agent.agentCode}]`,
        subject: `[${agent.agentCode}] ${subject.trim()}`,
        message: `Agency: ${agent.agencyName || 'Independent'}\nAgent Code: ${agent.agentCode}\n\n${message.trim()}`,
        status: 'NEW',
      },
    })

    // Dispatches administrative email notification
    try {
      await sendEnquiryNotification({
        enquiryRef: enquiry.enquiryRef,
        name: agent.name,
        email: agent.email,
        phone: agent.phone || '',
        serviceInterest: enquiry.serviceInterest || 'Agent Support',
        message: enquiry.message || '',
        ipAddress: req.headers.get('x-forwarded-for') || 'Internal Agent Portal',
      })
    } catch (err) {
      console.warn('Failed to dispatch support desk email alert:', err)
    }

    // Creates instant confirmation notification in agent dashboard
    await db.agentNotification.create({
      data: {
        agentId: agent.id,
        title: `Advisory Ticket Logged: ${enquiryRef}`,
        message: `Your communication regarding "${subject.trim()}" has been received by Apex Pacific Administration. A senior advisor will review your message.`,
        type: 'SYSTEM',
        linkUrl: '/agent/messages',
      },
    })

    return NextResponse.json({
      success: true,
      message: 'Support inquiry logged and routed to Apex Pacific advisory desk.',
      enquiryRef,
    })
  } catch (error) {
    console.error('Error logging agent support ticket:', error)
    return NextResponse.json({ error: 'Internal server error logging inquiry' }, { status: 500 })
  }
}

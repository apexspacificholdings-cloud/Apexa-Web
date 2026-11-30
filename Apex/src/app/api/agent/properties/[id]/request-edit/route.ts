import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id
  const agentName = (agentOrRes as any).name || 'Agent'
  const agentEmail = (agentOrRes as any).email || 'agent@apexpaficicholdings.com'
  const { id } = await params

  try {
    const body = await request.json().catch(() => ({}))
    const notes = typeof body.notes === 'string' ? body.notes.trim() : ''

    if (!notes) {
      return NextResponse.json(
        { success: false, error: 'Please enter details describing what you would like to edit or revise.' },
        { status: 400 }
      )
    }

    const property = await db.property.findUnique({
      where: { id },
      select: { id: true, name: true, agentId: true, submissionStatus: true },
    })

    if (!property) {
      return NextResponse.json(
        { success: false, error: 'Property listing not found.' },
        { status: 404 }
      )
    }

    if (property.agentId !== agentId) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You do not have permission to modify this property.' },
        { status: 403 }
      )
    }

    const updated = await db.property.update({
      where: { id },
      data: {
        submissionStatus: 'EDIT_REQUESTED',
        agentEditNotes: notes,
      },
    })

    try {
      await db.adminActivityLog.create({
        data: {
          adminEmail: `agent:${agentEmail}`,
          action: 'AGENT_EDIT_REQUESTED',
          entityType: 'Property',
          entityId: property.id,
          summary: `Agent ${agentName} requested edits on property "${property.name}": ${notes.slice(0, 100)}`,
          metadata: {
            propertyName: property.name,
            agentId,
            agentName,
            agentEditNotes: notes,
          },
        },
      })
    } catch (logErr) {
      console.warn('Non-fatal: Could not write admin activity log for edit request:', logErr)
    }

    return NextResponse.json({
      success: true,
      message: 'Edit request submitted to Apex Administration successfully.',
      property: {
        id: updated.id,
        submissionStatus: updated.submissionStatus,
        agentEditNotes: updated.agentEditNotes,
      },
    })
  } catch (err: any) {
    console.error('Error in request-edit route:', err)
    return NextResponse.json(
      { success: false, error: 'Failed to submit edit request.' },
      { status: 500 }
    )
  }
}

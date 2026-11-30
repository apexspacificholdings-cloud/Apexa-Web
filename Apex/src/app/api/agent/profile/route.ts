import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export async function GET(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id

  try {
    const agent = await db.agent.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        agentCode: true,
        name: true,
        email: true,
        phone: true,
        verificationStatus: true,
        agencyName: true,
        locationCity: true,
        photoUrl: true,
        govtIdUrl: true,
        licenseUrl: true,
        defaultCommissionPct: true,
        additionalDocs: true,
        createdAt: true,
        passwordUpdatedAt: true,
        updatedAt: true,
      },
    })

    if (!agent) {
      return NextResponse.json({ success: false, error: 'Agent not found.' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      agent: {
        ...agent,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
        createdAt: agent.createdAt.toISOString(),
        passwordUpdatedAt: agent.passwordUpdatedAt ? agent.passwordUpdatedAt.toISOString() : null,
        updatedAt: agent.updatedAt.toISOString(),
      },
    })
  } catch (err: any) {
    console.error('Error fetching agent profile:', err)
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id

  try {
    const body = await request.json()
    const { name, phone, agencyName, locationCity, photoUrl } = body

    const dataToUpdate: any = {}
    if (typeof name === 'string' && name.trim()) dataToUpdate.name = name.trim()
    if (typeof phone === 'string' && phone.trim()) dataToUpdate.phone = phone.trim()
    if (typeof agencyName === 'string') dataToUpdate.agencyName = agencyName.trim() || null
    if (typeof locationCity === 'string') dataToUpdate.locationCity = locationCity.trim() || null
    if (typeof photoUrl === 'string') dataToUpdate.photoUrl = photoUrl.trim() || null

    const updated = await db.agent.update({
      where: { id: agentId },
      data: dataToUpdate,
      select: {
        id: true,
        agentCode: true,
        name: true,
        email: true,
        phone: true,
        agencyName: true,
        locationCity: true,
        photoUrl: true,
        verificationStatus: true,
        defaultCommissionPct: true,
        updatedAt: true,
      },
    })

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      agent: {
        ...updated,
        defaultCommissionPct: Number(updated.defaultCommissionPct),
        updatedAt: updated.updatedAt.toISOString(),
      },
    })
  } catch (err: any) {
    console.error('Error updating agent profile:', err)
    return NextResponse.json({ success: false, error: 'Failed to update profile.' }, { status: 500 })
  }
}

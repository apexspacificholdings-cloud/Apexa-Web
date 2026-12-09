import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { logAdminActivity } from '@/lib/activityLog'
import { sendAdminAgentKycSubmittedEmail } from '@/lib/email'
import { syncSingleAgentToVault } from '@/lib/vaultSync'

export async function POST(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  try {
    const body = await request.json()
    const { govtIdUrl, licenseUrl, photoUrl, locationCity, agencyName } = body

    if (!govtIdUrl || typeof govtIdUrl !== 'string' || !govtIdUrl.trim()) {
      return NextResponse.json(
        { success: false, error: 'Government identification or passport proof document is required.' },
        { status: 400 }
      )
    }

    if (!licenseUrl || typeof licenseUrl !== 'string' || !licenseUrl.trim()) {
      return NextResponse.json(
        { success: false, error: 'Broker regulatory license or RERA certificate is required.' },
        { status: 400 }
      )
    }

    const updatedAgent = await db.agent.update({
      where: { id: (agentOrRes as any).id },
      data: {
        govtIdUrl: govtIdUrl.trim(),
        licenseUrl: licenseUrl.trim(),
        photoUrl: photoUrl && typeof photoUrl === 'string' ? photoUrl.trim() : null,
        locationCity: locationCity && typeof locationCity === 'string' ? locationCity.trim() : undefined,
        agencyName: agencyName && typeof agencyName === 'string' ? agencyName.trim() : undefined,
        verificationStatus: 'PENDING_REVIEW',
      },
    })

    // Log KYC submission for admin oversight
    await logAdminActivity({
      adminEmail: 'agent-system@apexpacificholdings.com',
      action: 'AGENT_KYC_SUBMITTED',
      entityType: 'Agent',
      entityId: updatedAgent.id,
      summary: `Agent ${updatedAgent.agentCode} (${updatedAgent.name}) submitted KYC verification documents.`,
      metadata: {
        agentCode: updatedAgent.agentCode,
        govtIdUrl: updatedAgent.govtIdUrl,
        licenseUrl: updatedAgent.licenseUrl,
      },
    })

    // Non-blocking VaultDocument sync + admin email notification
    syncSingleAgentToVault(updatedAgent.id).catch((err) => {
      console.error('[AGENT_KYC_VAULT_SYNC_ERROR]', updatedAgent.agentCode, err)
    })

    const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
    sendAdminAgentKycSubmittedEmail({
      agentId: updatedAgent.id,
      agentCode: updatedAgent.agentCode,
      name: updatedAgent.name,
      email: updatedAgent.email,
      locationCity: updatedAgent.locationCity,
      agencyName: updatedAgent.agencyName,
      baseUrl: requestOrigin,
    }).catch((err) => {
      console.error('[AGENT_KYC_ADMIN_EMAIL_ERROR]', updatedAgent.agentCode, err)
    })

    return NextResponse.json({
      success: true,
      message: 'KYC documents submitted successfully. Verification is under review.',
      verificationStatus: updatedAgent.verificationStatus,
      agent: {
        id: updatedAgent.id,
        agentCode: updatedAgent.agentCode,
        name: updatedAgent.name,
        verificationStatus: updatedAgent.verificationStatus,
      },
    })
  } catch (err: any) {
    console.error('Error submitting agent KYC:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error submitting KYC documents.' },
      { status: 500 }
    )
  }
}

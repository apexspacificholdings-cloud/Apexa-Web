import { db } from '@/lib/db'
import { getR2PublicUrl } from '@/lib/r2'

function extractKeyOrUrl(rawUrl: string): { r2Key: string; fileName: string } {
  const trimmed = rawUrl.trim()
  const publicUrl = getR2PublicUrl()
  let r2Key = trimmed
  if (publicUrl && trimmed.startsWith(publicUrl)) {
    r2Key = trimmed.slice(publicUrl.length).replace(/^\/+/, '')
  }
  const cleanPath = trimmed.split('?')[0] || ''
  const lastSegment = cleanPath.split('/').pop() || 'document'
  return { r2Key, fileName: lastSegment }
}

/**
 * Idempotently syncs existing Agent KYC URLs (govtIdUrl, licenseUrl, photoUrl, additionalDocs)
 * and Property.confidentialDocs into VaultDocument so no previously uploaded files are missed.
 */
export async function syncLegacyVaultDocuments(): Promise<{
  syncedAgentDocs: number
  syncedProjectDocs: number
}> {
  const masterTypes = await db.masterDocumentType.findMany({
    select: { id: true, code: true },
  })
  const typeByCode = new Map(masterTypes.map((t) => [t.code, t.id]))

  let syncedAgentDocs = 0
  let syncedProjectDocs = 0

  const agents = await db.agent.findMany({
    select: {
      id: true,
      name: true,
      agentCode: true,
      govtIdUrl: true,
      licenseUrl: true,
      photoUrl: true,
      additionalDocs: true,
    },
  })

  for (const agent of agents) {
    const existingDocs = await db.vaultDocument.findMany({
      where: { agentId: agent.id },
      select: { r2Key: true },
    })
    const existingKeys = new Set(existingDocs.map((d) => d.r2Key))

    const candidates: Array<{
      url: string
      title: string
      code?: string
      isConfidential: boolean
      source: 'AGENT_ONBOARDING' | 'AGENT_PORTAL'
    }> = []

    if (agent.govtIdUrl) {
      candidates.push({
        url: agent.govtIdUrl,
        title: `${agent.name} — Government ID`,
        code: 'AGENT_GOVT_ID',
        isConfidential: true,
        source: 'AGENT_ONBOARDING',
      })
    }
    if (agent.licenseUrl) {
      candidates.push({
        url: agent.licenseUrl,
        title: `${agent.name} — Broker License`,
        code: 'AGENT_BROKER_LICENSE',
        isConfidential: false,
        source: 'AGENT_ONBOARDING',
      })
    }
    if (agent.photoUrl) {
      candidates.push({
        url: agent.photoUrl,
        title: `${agent.name} — Profile Photo`,
        code: 'AGENT_PORTRAIT_PHOTO',
        isConfidential: false,
        source: 'AGENT_ONBOARDING',
      })
    }

    if (Array.isArray(agent.additionalDocs)) {
      agent.additionalDocs.forEach((item, idx) => {
        if (typeof item === 'string' && item.trim()) {
          candidates.push({
            url: item.trim(),
            title: `${agent.name} — Additional Document #${idx + 1}`,
            isConfidential: true,
            source: 'AGENT_PORTAL',
          })
        } else if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>
          const u =
            (typeof obj.documentUrl === 'string' && obj.documentUrl.trim()) ||
            (typeof obj.url === 'string' && obj.url.trim()) ||
            ''
          if (u) {
            const label =
              (typeof obj.title === 'string' && obj.title.trim()) ||
              (typeof obj.name === 'string' && obj.name.trim()) ||
              `${agent.name} — Additional Document #${idx + 1}`
            candidates.push({
              url: u,
              title: label,
              isConfidential: true,
              source: 'AGENT_PORTAL',
            })
          }
        }
      })
    }

    for (const cand of candidates) {
      const { r2Key, fileName } = extractKeyOrUrl(cand.url)
      if (!r2Key || existingKeys.has(r2Key)) continue
      await db.vaultDocument.create({
        data: {
          title: cand.title,
          fileName,
          r2Key,
          scope: 'AGENT',
          source: cand.source,
          documentTypeId: cand.code ? typeByCode.get(cand.code) || null : null,
          agentId: agent.id,
          uploadedByAgentId: agent.id,
          isConfidential: cand.isConfidential,
        },
      })
      existingKeys.add(r2Key)
      syncedAgentDocs++
    }
  }

  const properties = await db.property.findMany({
    where: { NOT: { confidentialDocs: { equals: null as unknown as undefined } } },
    select: {
      id: true,
      name: true,
      agentId: true,
      confidentialDocs: true,
    },
  })

  for (const prop of properties) {
    if (!Array.isArray(prop.confidentialDocs)) continue
    const existingDocs = await db.vaultDocument.findMany({
      where: { propertyId: prop.id },
      select: { r2Key: true },
    })
    const existingKeys = new Set(existingDocs.map((d) => d.r2Key))

    for (let idx = 0; idx < prop.confidentialDocs.length; idx++) {
      const item = prop.confidentialDocs[idx]
      let url = ''
      let title = `${prop.name} — Confidential Document #${idx + 1}`

      if (typeof item === 'string') {
        url = item.trim()
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>
        if (typeof obj.url === 'string') url = obj.url.trim()
        if (typeof obj.title === 'string' && obj.title.trim()) title = obj.title.trim()
        else if (typeof obj.name === 'string' && obj.name.trim()) title = obj.name.trim()
      }

      if (!url) continue
      const { r2Key, fileName } = extractKeyOrUrl(url)
      if (!r2Key || existingKeys.has(r2Key)) continue

      await db.vaultDocument.create({
        data: {
          title,
          fileName,
          r2Key,
          scope: 'PROJECT',
          source: prop.agentId ? 'AGENT_PORTAL' : 'ADMIN_UPLOAD',
          documentTypeId: typeByCode.get('PROJECT_CONFIDENTIAL_MANDATE') || null,
          propertyId: prop.id,
          uploadedByAgentId: prop.agentId || null,
          isConfidential: true,
        },
      })
      existingKeys.add(r2Key)
      syncedProjectDocs++
    }
  }

  return { syncedAgentDocs, syncedProjectDocs }
}

/**
 * Syncs a single agent's KYC & additionalDocs into VaultDocument immediately after upload.
 */
export async function syncSingleAgentToVault(agentId: string): Promise<number> {
  const agent = await db.agent.findUnique({
    where: { id: agentId },
    select: {
      id: true,
      name: true,
      govtIdUrl: true,
      licenseUrl: true,
      photoUrl: true,
      additionalDocs: true,
    },
  })
  if (!agent) return 0

  const masterTypes = await db.masterDocumentType.findMany({
    select: { id: true, code: true },
  })
  const typeByCode = new Map(masterTypes.map((t) => [t.code, t.id]))

  const existingDocs = await db.vaultDocument.findMany({
    where: { agentId: agent.id },
    select: { r2Key: true },
  })
  const existingKeys = new Set(existingDocs.map((d) => d.r2Key))

  const candidates: Array<{
    url: string
    title: string
    code?: string
    isConfidential: boolean
    source: 'AGENT_ONBOARDING' | 'AGENT_PORTAL'
  }> = []

  if (agent.govtIdUrl) {
    candidates.push({
      url: agent.govtIdUrl,
      title: `${agent.name} — Government ID`,
      code: 'AGENT_GOVT_ID',
      isConfidential: true,
      source: 'AGENT_ONBOARDING',
    })
  }
  if (agent.licenseUrl) {
    candidates.push({
      url: agent.licenseUrl,
      title: `${agent.name} — Broker License`,
      code: 'AGENT_BROKER_LICENSE',
      isConfidential: false,
      source: 'AGENT_ONBOARDING',
    })
  }
  if (agent.photoUrl) {
    candidates.push({
      url: agent.photoUrl,
      title: `${agent.name} — Profile Photo`,
      code: 'AGENT_PORTRAIT_PHOTO',
      isConfidential: false,
      source: 'AGENT_ONBOARDING',
    })
  }

  if (Array.isArray(agent.additionalDocs)) {
    agent.additionalDocs.forEach((item, idx) => {
      if (typeof item === 'string' && item.trim()) {
        candidates.push({
          url: item.trim(),
          title: `${agent.name} — Additional Document #${idx + 1}`,
          isConfidential: true,
          source: 'AGENT_PORTAL',
        })
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>
        const u =
          (typeof obj.documentUrl === 'string' && obj.documentUrl.trim()) ||
          (typeof obj.url === 'string' && obj.url.trim()) ||
          ''
        if (u) {
          const label =
            (typeof obj.title === 'string' && obj.title.trim()) ||
            (typeof obj.name === 'string' && obj.name.trim()) ||
            `${agent.name} — Additional Document #${idx + 1}`
          candidates.push({
            url: u,
            title: label,
            isConfidential: true,
            source: 'AGENT_PORTAL',
          })
        }
      }
    })
  }

  let synced = 0
  for (const cand of candidates) {
    const { r2Key, fileName } = extractKeyOrUrl(cand.url)
    if (!r2Key || existingKeys.has(r2Key)) continue
    await db.vaultDocument.create({
      data: {
        title: cand.title,
        fileName,
        r2Key,
        scope: 'AGENT',
        source: cand.source,
        documentTypeId: cand.code ? typeByCode.get(cand.code) || null : null,
        agentId: agent.id,
        uploadedByAgentId: agent.id,
        isConfidential: cand.isConfidential,
      },
    })
    existingKeys.add(r2Key)
    synced++
  }

  return synced
}

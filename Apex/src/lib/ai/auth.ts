import { getAdminFromRequest, type AdminSession } from '@/lib/auth'
import { requireAnyPermission, PERMISSIONS, type PermissionKey } from '@/lib/rbac'
import { getAgentFromRequest, requireAgent, type AgentSession } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { AiError } from './errors'

export type AiUser =
  | {
      kind: 'admin'
      id: string
      email: string
      name: string
      role: string
      session: AdminSession
    }
  | {
      kind: 'agent'
      id: string
      email: string
      name: string
      agentCode: string
      session: AgentSession
    }

const DEFAULT_ADMIN_AI_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.PROPERTIES_CREATE,
  PERMISSIONS.PROPERTIES_UPDATE,
  PERMISSIONS.CONTENT_UPDATE,
  PERMISSIONS.LEADS_READ,
  PERMISSIONS.ENQUIRIES_READ,
]

async function extractResponseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.clone().json()
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error
    }
  } catch {
    // Ignore JSON parse error
  }
  return fallback
}

async function resolveAdminAiUser(
  req: Request,
  permissions: PermissionKey[]
): Promise<AiUser> {
  const adminOrRes = await requireAnyPermission(req, permissions)
  if (adminOrRes instanceof Response) {
    const msg = await extractResponseError(adminOrRes, 'Admin permission denied.')
    throw new AiError(adminOrRes.status, msg, {
      code: adminOrRes.status === 401 ? 'AI_UNAUTHORIZED' : 'AI_FORBIDDEN',
    })
  }
  return {
    kind: 'admin',
    id: adminOrRes.id,
    email: adminOrRes.email,
    name: adminOrRes.name || adminOrRes.email,
    role: adminOrRes.role || 'ADMIN',
    session: adminOrRes,
  }
}

async function resolveAgentAiUser(req: Request): Promise<AiUser> {
  const agentOrRes = await requireAgent(req)
  if (agentOrRes instanceof Response) {
    const msg = await extractResponseError(agentOrRes, 'Agent authentication failed.')
    throw new AiError(agentOrRes.status, msg, {
      code: agentOrRes.status === 401 ? 'AI_UNAUTHORIZED' : 'AI_FORBIDDEN',
    })
  }

  if (agentOrRes.verificationStatus !== 'VERIFIED') {
    throw new AiError(
      403,
      'Forbidden: Your agent profile must be VERIFIED to use AI tools.',
      { code: 'AI_AGENT_UNVERIFIED' }
    )
  }

  return {
    kind: 'agent',
    id: agentOrRes.id,
    email: agentOrRes.email,
    name: agentOrRes.name || agentOrRes.email,
    agentCode: agentOrRes.agentCode,
    session: agentOrRes,
  }
}

/**
 * Authenticates the caller as either an authorized Admin (with RBAC) or a VERIFIED Agent.
 * - Prefers the Agent session when called from the Agent Portal (`x-ai-portal: agent` or `/agent` referer)
 *   so dual-logged browsers sign and scope requests as the Agent rather than Admin.
 * - Throws AiError(401) if unauthenticated.
 * - Throws AiError(403) if lacking RBAC permissions, unverified/suspended, or calling an admin-only route as an agent.
 */
export async function requireAiUser(
  req: Request,
  opts?: {
    adminOnly?: boolean
    adminPermissions?: PermissionKey[]
  }
): Promise<AiUser> {
  const [hasAdminToken, hasAgentToken] = await Promise.all([
    getAdminFromRequest(req),
    getAgentFromRequest(req),
  ])

  const preferAgent =
    !opts?.adminOnly &&
    (req.headers.get('x-ai-portal') === 'agent' ||
      (req.headers.get('referer') || '').includes('/agent'))

  if (preferAgent && hasAgentToken) {
    return resolveAgentAiUser(req)
  }

  if (hasAdminToken) {
    const permissions = opts?.adminPermissions ?? DEFAULT_ADMIN_AI_PERMISSIONS
    return resolveAdminAiUser(req, permissions)
  }

  if (opts?.adminOnly) {
    if (hasAgentToken) {
      throw new AiError(403, 'Forbidden: This AI feature is restricted to administrators.', {
        code: 'AI_ADMIN_ONLY',
      })
    }
    throw new AiError(401, 'Unauthorized: Administrator login required.', {
      code: 'AI_UNAUTHORIZED',
    })
  }

  if (!hasAgentToken) {
    throw new AiError(401, 'Unauthorized: Authentication required.', {
      code: 'AI_UNAUTHORIZED',
    })
  }

  return resolveAgentAiUser(req)
}

/**
 * Convenience guard for Admin-only AI endpoints (Insights, Country, Service).
 */
export async function requireAdminOnlyAiUser(
  req: Request,
  adminPermissions?: PermissionKey[]
): Promise<Extract<AiUser, { kind: 'admin' }>> {
  const user = await requireAiUser(req, { adminOnly: true, adminPermissions })
  return user as Extract<AiUser, { kind: 'admin' }>
}

/**
 * Enforces strict Lead data isolation:
 * - Admins can access any non-deleted lead.
 * - Agents can ONLY access leads where assignedAgentId === user.id.
 */
export async function assertLeadAccess(user: AiUser, leadId: string): Promise<void> {
  const lead = await db.lead.findUnique({
    where: { id: leadId },
    select: { id: true, assignedAgentId: true, isDeleted: true },
  })

  if (!lead || lead.isDeleted) {
    throw new AiError(404, 'Lead not found.', { code: 'AI_LEAD_NOT_FOUND' })
  }

  if (user.kind === 'agent' && lead.assignedAgentId !== user.id) {
    throw new AiError(
      403,
      'Forbidden: You can only use AI assistance on leads assigned to you.',
      { code: 'AI_LEAD_FORBIDDEN' }
    )
  }
}

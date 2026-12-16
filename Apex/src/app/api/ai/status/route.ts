import { NextResponse } from 'next/server'
import { requireAiUser } from '@/lib/ai/auth'
import { toResponse } from '@/lib/ai/errors'
import { resolveConfig, type Task } from '@/lib/ai/modelFactory'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isTaskConfigured(task: Task): boolean {
  try {
    resolveConfig(task)
    return true
  } catch {
    return false
  }
}

/**
 * GET /api/ai/status
 * Returns whether text and vision AI capabilities are configured for the UI.
 * Never exposes provider names, model IDs, or API keys.
 */
export async function GET(req: Request) {
  try {
    await requireAiUser(req)
    return NextResponse.json({
      text: isTaskConfigured('text'),
      vision: isTaskConfigured('vision'),
    })
  } catch (err) {
    return toResponse(err)
  }
}

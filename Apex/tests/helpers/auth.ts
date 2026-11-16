import { signToken, SESSION_COOKIE_NAME } from '../../src/lib/auth'

export interface TestAdminCredentials {
  id: string
  email: string
  role: string
  token: string
  cookieHeader: string
}

let cachedSession: TestAdminCredentials | null = null

/**
 * Generates a valid test admin session token.
 * Uses environment credentials dynamically.
 */
export async function getTestAdminSession(): Promise<TestAdminCredentials> {
  if (cachedSession) return cachedSession

  const email = (process.env.INITIAL_ADMIN_EMAIL || 'admin@apexpacificholdings.com').trim()
  const id = 'cmvw891lo0000ue8kuji2laoa'
  const role = 'SUPER_ADMIN'

  const token = await signToken({
    id,
    email,
    role,
  })

  cachedSession = {
    id,
    email,
    role,
    token,
    cookieHeader: `${SESSION_COOKIE_NAME}=${token}`,
  }

  return cachedSession
}

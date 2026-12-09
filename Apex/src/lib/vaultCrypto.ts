import crypto from 'crypto'

const ALGORITHM = 'aes-256-gcm'

function getVaultKey(): Buffer {
  const rawKey = process.env.VAULT_ENCRYPTION_KEY?.trim()
  if (rawKey) {
    // Support 64-char hex key, 44-char base64 key, or arbitrary passphrase
    if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
      return Buffer.from(rawKey, 'hex')
    }
    const base64Buf = Buffer.from(rawKey, 'base64')
    if (base64Buf.length === 32) {
      return base64Buf
    }
    return crypto.createHash('sha256').update(rawKey).digest()
  }

  const fallbackSecret =
    process.env.JWT_SECRET ||
    process.env.ADMIN_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'apex-dev-vault-key-change-in-production'

  return crypto.createHash('sha256').update(`apex-vault:${fallbackSecret}`).digest()
}

export interface EncryptedCredentialPayload {
  encryptedCredential: string
  credentialIv: string
  credentialTag: string
}

export function encryptVaultCredential(plaintext: string): EncryptedCredentialPayload {
  const key = getVaultKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  return {
    encryptedCredential: encrypted.toString('base64'),
    credentialIv: iv.toString('base64'),
    credentialTag: authTag.toString('base64'),
  }
}

export function decryptVaultCredential(payload: EncryptedCredentialPayload): string {
  const key = getVaultKey()
  const iv = Buffer.from(payload.credentialIv, 'base64')
  const authTag = Buffer.from(payload.credentialTag, 'base64')
  const encrypted = Buffer.from(payload.encryptedCredential, 'base64')

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString('utf8')
}

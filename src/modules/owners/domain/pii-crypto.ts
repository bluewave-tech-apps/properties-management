import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto'
import { getOwnersCryptoEnv } from '@/core/env'

const ALGO = 'aes-256-gcm'
const IV_LENGTH = 12
const AUTH_TAG_LENGTH = 16
const FORMAT_PREFIX = 'v1'

function getKeys(): { encKey: Buffer; blindKey: Buffer } {
  const env = getOwnersCryptoEnv()
  const encKey = Buffer.from(env.OWNER_PII_ENCRYPTION_KEY, 'hex')
  const blindKey = env.OWNER_PII_BLIND_INDEX_KEY
    ? Buffer.from(env.OWNER_PII_BLIND_INDEX_KEY, 'hex')
    : Buffer.from(hkdfSync('sha256', encKey, Buffer.alloc(0), 'owners-pii-blind-index-v1', 32))
  return { encKey, blindKey }
}

/**
 * Encrypts sensitive owner PII / bank data with AES-256-GCM.
 * Returns `v1:<ivHex>:<authTagHex>:<cipherHex>`.
 */
export function encryptPii(plaintext: string | null | undefined, keyOverride?: Buffer): string | null {
  const value = plaintext?.trim()
  if (!value) return null
  const key = keyOverride ?? getKeys().encKey
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGO, key, iv)
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${FORMAT_PREFIX}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`
}

/**
 * Decrypts AES-256-GCM payload produced by `encryptPii`.
 */
export function decryptPii(payload: string | null | undefined, keyOverride?: Buffer): string | null {
  if (!payload) return null
  const parts = payload.split(':')
  if (parts.length !== 4 || parts[0] !== FORMAT_PREFIX) {
    throw new Error('Invalid encrypted PII payload format.')
  }
  const [, ivHex, tagHex, dataHex] = parts
  const iv = Buffer.from(ivHex, 'hex')
  const authTag = Buffer.from(tagHex, 'hex')
  const data = Buffer.from(dataHex, 'hex')
  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error('Corrupted encrypted PII payload parameters.')
  }
  const key = keyOverride ?? getKeys().encKey
  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()])
  return decrypted.toString('utf8')
}

/**
 * Computes a normalized HMAC-SHA256 blind index for duplicate detection
 * without exposing plaintext identifiers or requiring full-table decryption.
 */
export function computeBlindIndex(
  value: string | null | undefined,
  keyOverride?: Buffer,
): string | null {
  const normalized = value?.replace(/[\s-]/g, '').toUpperCase()
  if (!normalized) return null
  const key = keyOverride ?? getKeys().blindKey
  return createHmac('sha256', key).update(normalized, 'utf8').digest('hex')
}

export function maskIdentifier(value: string | null | undefined, visibleTail = 4): string | null {
  const clean = value?.trim()
  if (!clean) return null
  if (clean.length <= visibleTail) return '*'.repeat(clean.length)
  return `${'*'.repeat(Math.max(4, clean.length - visibleTail))}${clean.slice(-visibleTail)}`
}

export function maskIban(iban: string | null | undefined): string | null {
  const clean = iban?.replace(/\s+/g, '').toUpperCase()
  if (!clean) return null
  if (clean.length <= 8) return maskIdentifier(clean, 4)
  return `${clean.slice(0, 4)}${'*'.repeat(Math.max(4, clean.length - 8))}${clean.slice(-4)}`
}

/**
 * Encrypts, masks, and hashes a sensitive identifier atomically.
 */
export function sealPiiField(
  raw: string | null | undefined,
  kind: 'id' | 'iban' = 'id',
): { encrypted: string | null; masked: string | null; hash: string | null } {
  const clean = raw?.trim()
  if (!clean) return { encrypted: null, masked: null, hash: null }
  return {
    encrypted: encryptPii(clean),
    masked: kind === 'iban' ? maskIban(clean) : maskIdentifier(clean, 4),
    hash: computeBlindIndex(clean),
  }
}

import type { Prisma } from '@/generated/prisma/client'
import type { PrismaTx } from '@/core/db/rls-context'

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|secret|token|authorization|cookie|api[-_]?key|service[-_]?role|private[-_]?key|tokenHash|token_hash|credential|iban|accountNo|account_no|accountNumber|nationalId|national_id|passport|taxRegistration|tax_registration|commercialRegistration|commercial_registration|encrypted)/i

/**
 * Recursively redacts sensitive fields before writing payloads to `audit_logs`.
 */
export function redactSensitiveValues(input: unknown): unknown {
  if (input === null || input === undefined) return null
  if (typeof input === 'string' || typeof input === 'number' || typeof input === 'boolean') {
    return input
  }
  if (input instanceof Date) return input.toISOString()
  if (Array.isArray(input)) {
    return input.map(redactSensitiveValues)
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]'
      } else {
        out[key] = redactSensitiveValues(value)
      }
    }
    return out
  }
  return String(input)
}

export interface AuditEventInput {
  readonly companyId?: string | null
  readonly actorUserProfileId?: string | null
  readonly actorEmail?: string | null
  readonly action: string
  readonly module: string
  readonly entityType: string
  readonly entityId?: string | null
  readonly previousValues?: unknown
  readonly newValues?: unknown
  readonly reason?: string | null
  readonly correlationId?: string | null
  readonly ipAddress?: string | null
  readonly userAgent?: string | null
}

export async function recordAuditEvent(tx: PrismaTx, event: AuditEventInput): Promise<void> {
  const prev =
    event.previousValues !== undefined
      ? (redactSensitiveValues(event.previousValues) as Prisma.InputJsonValue)
      : undefined
  const next =
    event.newValues !== undefined
      ? (redactSensitiveValues(event.newValues) as Prisma.InputJsonValue)
      : undefined

  await tx.auditLog.create({
    data: {
      companyId: event.companyId ?? null,
      actorUserProfileId: event.actorUserProfileId ?? null,
      actorEmail: event.actorEmail ?? null,
      action: event.action,
      module: event.module,
      entityType: event.entityType,
      entityId: event.entityId ?? null,
      previousValues: prev,
      newValues: next,
      reason: event.reason ?? null,
      correlationId: event.correlationId ?? crypto.randomUUID(),
      ipAddress: event.ipAddress ?? null,
      userAgent: event.userAgent ?? null,
    },
  })
}

import type { Prisma } from '@/generated/prisma/client'
import type { PrismaTx, RlsSessionContext } from '@/core/db/rls-context'
import type { AuthorizationSnapshot } from '@/modules/rbac/infrastructure/prisma-authorization-service'

export function toRlsCtx(ctx: AuthorizationSnapshot): RlsSessionContext {
  return {
    userProfileId: ctx.userProfileId,
    companyId: ctx.activeCompanyId,
    isPlatformAdmin: ctx.isPlatformAdmin,
  }
}

export function decStr(v: Prisma.Decimal | number | string | null | undefined): string {
  if (v === null || v === undefined) return '0.00'
  return Number(v).toFixed(2)
}

export function decNum(v: Prisma.Decimal | number | string | null | undefined): number {
  if (v === null || v === undefined) return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export function optDecNum(v: Prisma.Decimal | number | string | null | undefined): number | null {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function isoDate(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null
}

export function isoTs(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null
}

export async function nextOwnerSeqCode(
  tx: PrismaTx,
  companyId: string,
  kind: 'owner' | 'group' | 'transfer' | 'ledger' | 'statement' | 'payout',
): Promise<string> {
  const settings = await tx.companySettings.findUnique({
    where: { companyId },
    select: {
      ownerCodePrefix: true,
      transferCodePrefix: true,
      statementCodePrefix: true,
      payoutCodePrefix: true,
    },
  })

  const suffix = `${Date.now().toString(36).slice(-4).toUpperCase()}`
  switch (kind) {
    case 'owner': {
      const count = await tx.owner.count({ where: { companyId } })
      return `${settings?.ownerCodePrefix ?? 'OWN'}-${String(count + 1).padStart(4, '0')}`
    }
    case 'group': {
      const count = await tx.ownershipGroup.count({ where: { companyId } })
      return `GRP-${String(count + 1).padStart(4, '0')}`
    }
    case 'transfer': {
      const count = await tx.ownershipTransfer.count({ where: { companyId } })
      return `${settings?.transferCodePrefix ?? 'TRF'}-${String(count + 1).padStart(4, '0')}-${suffix}`
    }
    case 'ledger': {
      const count = await tx.ownerLedgerEntry.count({ where: { companyId } })
      return `LDG-${String(count + 1).padStart(6, '0')}`
    }
    case 'statement': {
      const count = await tx.ownerStatement.count({ where: { companyId } })
      return `${settings?.statementCodePrefix ?? 'STM'}-${String(count + 1).padStart(4, '0')}-${suffix}`
    }
    case 'payout': {
      const count = await tx.ownerPayout.count({ where: { companyId } })
      return `${settings?.payoutCodePrefix ?? 'PAY'}-${String(count + 1).padStart(4, '0')}-${suffix}`
    }
  }
}

export function getPeriodYm(dateStr: string): string {
  return dateStr.slice(0, 7)
}

export async function notifyOwnersModuleHolders(
  tx: PrismaTx,
  params: {
    readonly companyId: string
    readonly permissionCode: string
    readonly excludeUserProfileId?: string
    readonly category: string
    readonly titleEn: string
    readonly titleAr: string
    readonly bodyEn: string
    readonly bodyAr: string
    readonly actionUrl?: string
  },
): Promise<void> {
  try {
    const assignments = await tx.roleAssignment.findMany({
      where: {
        companyId: params.companyId,
        status: 'ACTIVE',
        role: {
          rolePermissions: {
            some: { permission: { code: params.permissionCode, isActive: true } },
          },
        },
      },
      select: { userProfileId: true },
      distinct: ['userProfileId'],
      take: 25,
    })

    const recipients = assignments
      .map((a) => a.userProfileId)
      .filter((id) => id !== params.excludeUserProfileId)
    if (recipients.length === 0) return

    await tx.notification.createMany({
      data: recipients.map((recipientUserProfileId) => ({
        companyId: params.companyId,
        recipientUserProfileId,
        category: params.category,
        titleEn: params.titleEn,
        titleAr: params.titleAr,
        bodyEn: params.bodyEn,
        bodyAr: params.bodyAr,
        actionUrl: params.actionUrl ?? null,
      })),
    })
  } catch {
    // Non-blocking notification failure must never abort primary legal/financial transactions
  }
}

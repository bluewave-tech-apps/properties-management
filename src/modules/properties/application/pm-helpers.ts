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

export function dec(v: Prisma.Decimal | number | string | null | undefined): number | null {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function generateCode(prefix: string, seq: number, pad = 4): string {
  return `${prefix}-${String(seq).padStart(pad, '0')}`
}

export async function nextSequentialCode(
  tx: PrismaTx,
  companyId: string,
  entity: 'property' | 'building' | 'unit' | 'agreement' | 'owner',
): Promise<string> {
  const settings = await tx.companySettings.findUnique({
    where: { companyId },
    select: {
      propertyCodePrefix: true,
      buildingCodePrefix: true,
      unitCodePrefix: true,
      agreementCodePrefix: true,
    },
  })

  switch (entity) {
    case 'property': {
      const count = await tx.property.count({ where: { companyId } })
      return generateCode(settings?.propertyCodePrefix ?? 'PRP', count + 1)
    }
    case 'building': {
      const count = await tx.building.count({ where: { companyId } })
      return generateCode(settings?.buildingCodePrefix ?? 'BLD', count + 1)
    }
    case 'unit': {
      const count = await tx.unit.count({ where: { companyId } })
      return generateCode(settings?.unitCodePrefix ?? 'UNT', count + 1)
    }
    case 'agreement': {
      const count = await tx.managementAgreement.count({ where: { companyId } })
      return generateCode(settings?.agreementCodePrefix ?? 'MGA', count + 1)
    }
    case 'owner': {
      const count = await tx.owner.count({ where: { companyId } })
      return generateCode('OWN', count + 1)
    }
  }
}

/**
 * Notifies active users in the company who hold a specific permission (best-effort).
 */
export async function notifyPermissionHolders(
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
    // Non-blocking: notification failure must never abort primary DB workflow
  }
}

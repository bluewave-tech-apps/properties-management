import { getPrisma } from '@/core/db/prisma'
import type { PrismaClient } from '@/generated/prisma/client'
import {
  computeEffectivePermissions,
  evaluateCanAccessResource,
  evaluateHasAllPermissions,
  evaluateHasAnyPermission,
  evaluateHasPermission,
  isDateWithinWindow,
} from '../domain/rbac-engine'
import type { EffectiveScopeEntry } from '../domain/rbac-engine'

export interface AccessibleCompanySummary {
  readonly id: string
  readonly code: string
  readonly legalNameEn: string
  readonly legalNameAr: string
  readonly status: string
}

export interface AuthorizationSnapshot {
  readonly userProfileId: string
  readonly authUserId: string
  readonly email: string
  readonly displayName: string
  readonly preferredLocale: 'EN' | 'AR'
  readonly accountStatus: string
  readonly isPlatformAdmin: boolean
  readonly isPlatformSuperAdmin: boolean
  readonly actorMinHierarchyRank: number
  readonly activeCompanyId: string | null
  readonly linkedEmployeeId: string | null
  readonly linkedOwnerIds: readonly string[]
  readonly accessibleCompanies: readonly AccessibleCompanySummary[]
  readonly permissions: ReadonlySet<string>
  readonly permissionSources: readonly {
    readonly code: string
    readonly source: 'ROLE' | 'GRANT_OVERRIDE' | 'DENY_OVERRIDE'
    readonly origin: string
  }[]
  readonly scopes: readonly EffectiveScopeEntry[]
  readonly roleCodes: readonly string[]
}

const CACHE_TTL_MS = 30_000
let cacheVersion = 1
const snapshotCache = new Map<string, { expiresAt: number; version: number; value: AuthorizationSnapshot }>()

export function invalidateAuthzCache(): void {
  cacheVersion += 1
  snapshotCache.clear()
}

export function invalidateUserAuthzCache(userProfileId: string): void {
  for (const key of snapshotCache.keys()) {
    if (key.startsWith(`${userProfileId}:`)) snapshotCache.delete(key)
  }
}

export class PrismaAuthorizationService {
  constructor(private readonly prisma: PrismaClient = getPrisma()) {}

  async resolveByAuthUserId(
    authUserId: string,
    requestedCompanyId?: string | null,
  ): Promise<AuthorizationSnapshot | null> {
    // Bootstrap lookup runs via Prisma service role (`postgres`) since user_profile_id
    // is not yet known before reading `user_profiles` + `role_assignments`.
    const profile = await this.prisma.userProfile.findUnique({
      where: { authUserId },
      select: {
        id: true,
        authUserId: true,
        email: true,
        displayName: true,
        preferredLocale: true,
        accountStatus: true,
        lockedUntil: true,
      },
    })
    if (!profile) return null

    const cacheKey = `${profile.id}:${requestedCompanyId ?? 'none'}`
    const cached = snapshotCache.get(cacheKey)
    if (cached && cached.version === cacheVersion && cached.expiresAt > Date.now()) {
      return cached.value
    }

    const now = new Date()
    const isAccountActive =
      profile.accountStatus === 'ACTIVE' &&
      (!profile.lockedUntil || profile.lockedUntil.getTime() <= now.getTime())

    const assignments = await this.prisma.roleAssignment.findMany({
      where: {
        userProfileId: profile.id,
        status: 'ACTIVE',
      },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: { select: { code: true, isActive: true } } },
            },
          },
        },
        scopes: {
          include: { dataScope: true },
        },
      },
    })

    const activeAssignments = assignments.filter(
      (a) => a.role.isActive && isDateWithinWindow(a.effectiveFrom, a.effectiveTo, now),
    )

    const platformAssignments = activeAssignments.filter((a) => a.role.scopeType === 'PLATFORM')
    const isPlatformSuperAdmin = platformAssignments.some(
      (a) => a.role.code === 'platform_super_admin',
    )
    const isPlatformAdmin = platformAssignments.length > 0

    // Determine accessible companies (server-verified — never trust arbitrary client company_id)
    let accessibleCompanies: AccessibleCompanySummary[] = []
    if (isPlatformAdmin) {
      accessibleCompanies = await this.prisma.company.findMany({
        where: { status: { not: 'ARCHIVED' } },
        orderBy: { createdAt: 'asc' },
        select: { id: true, code: true, legalNameEn: true, legalNameAr: true, status: true },
      })
    } else {
      const companyIds = Array.from(
        new Set(
          activeAssignments
            .map((a) => a.companyId)
            .filter((id): id is string => Boolean(id)),
        ),
      )
      if (companyIds.length > 0) {
        accessibleCompanies = await this.prisma.company.findMany({
          where: { id: { in: companyIds }, status: { not: 'ARCHIVED' } },
          orderBy: { createdAt: 'asc' },
          select: { id: true, code: true, legalNameEn: true, legalNameAr: true, status: true },
        })
      }
    }

    const accessibleSet = new Set(accessibleCompanies.map((c) => c.id))
    let activeCompanyId: string | null = null
    if (requestedCompanyId && accessibleSet.has(requestedCompanyId)) {
      activeCompanyId = requestedCompanyId
    } else if (accessibleCompanies.length > 0) {
      activeCompanyId = accessibleCompanies[0].id
    }

    // Check linked employee termination revocation policy for active company
    let linkedEmployeeId: string | null = null
    let linkedOwnerIds: string[] = []
    let isEmployeeTerminatedRevoked = false
    if (activeCompanyId) {
      const ownerLinks = await this.prisma.ownerUserLink.findMany({
        where: { userProfileId: profile.id, companyId: activeCompanyId, isActive: true },
        select: { ownerId: true },
      })
      linkedOwnerIds = ownerLinks.map((ol) => ol.ownerId)

      const link = await this.prisma.employeeUserLink.findFirst({
        where: { userProfileId: profile.id, companyId: activeCompanyId, isActive: true },
        include: {
          employee: { select: { id: true, status: true } },
          company: { include: { settings: { select: { autoRevokeAccessOnTermination: true } } } },
        },
      })
      if (link) {
        linkedEmployeeId = link.employee.id
        const autoRevoke = link.company.settings?.autoRevokeAccessOnTermination ?? true
        if (
          autoRevoke &&
          (link.employee.status === 'TERMINATED' ||
            link.employee.status === 'SUSPENDED' ||
            link.employee.status === 'ARCHIVED')
        ) {
          isEmployeeTerminatedRevoked = true
        }
      }
    }

    // Relevant assignments = platform assignments + assignments scoped to active company
    const relevantAssignments = activeAssignments.filter(
      (a) => a.role.scopeType === 'PLATFORM' || (activeCompanyId !== null && a.companyId === activeCompanyId),
    )

    const rolePermSet = new Set<string>()
    const permissionSources: { code: string; source: 'ROLE' | 'GRANT_OVERRIDE' | 'DENY_OVERRIDE'; origin: string }[] = []
    const scopes: EffectiveScopeEntry[] = []
    const roleCodes = new Set<string>()
    let actorMinHierarchyRank = 100

    for (const a of relevantAssignments) {
      roleCodes.add(a.role.code)
      if (a.role.hierarchyRank < actorMinHierarchyRank) {
        actorMinHierarchyRank = a.role.hierarchyRank
      }
      for (const rp of a.role.rolePermissions) {
        if (!rp.permission.isActive) continue
        rolePermSet.add(rp.permission.code)
        permissionSources.push({ code: rp.permission.code, source: 'ROLE', origin: a.role.code })
      }
      for (const rs of a.scopes) {
        if (!rs.dataScope.isActive) continue
        scopes.push({
          id: rs.dataScope.id,
          companyId: rs.dataScope.companyId,
          scopeType: rs.dataScope.scopeType,
          branchId: rs.dataScope.branchId,
          departmentId: rs.dataScope.departmentId,
          teamId: rs.dataScope.teamId,
          propertyId: rs.dataScope.propertyId,
          unitId: rs.dataScope.unitId,
          includeChildren: rs.dataScope.includeChildren,
          inheritToDescendants: rs.inheritToDescendants,
          roleCode: a.role.code,
        })
      }
    }

    // Platform admins without explicit scope implicitly have PLATFORM scope
    if (isPlatformAdmin && scopes.length === 0) {
      scopes.push({
        id: 'implicit-platform',
        companyId: null,
        scopeType: 'PLATFORM',
        branchId: null,
        departmentId: null,
        teamId: null,
        propertyId: null,
        unitId: null,
        includeChildren: true,
        inheritToDescendants: true,
        roleCode: [...roleCodes][0] ?? 'platform_admin',
      })
    }

    // Load user permission overrides for platform (companyId null) + activeCompanyId
    const overrideRows = await this.prisma.userPermissionOverride.findMany({
      where: {
        userProfileId: profile.id,
        status: 'ACTIVE',
        OR: [
          { companyId: null },
          ...(activeCompanyId ? [{ companyId: activeCompanyId }] : []),
        ],
      },
      include: { permission: { select: { code: true, isActive: true } } },
    })

    const activeOverrides = overrideRows
      .filter((ov) => ov.permission.isActive && isDateWithinWindow(ov.effectiveFrom, ov.effectiveTo, now))
      .map((ov) => {
        permissionSources.push({
          code: ov.permission.code,
          source: ov.effect === 'DENY' ? 'DENY_OVERRIDE' : 'GRANT_OVERRIDE',
          origin: ov.reason,
        })
        return {
          permissionCode: ov.permission.code,
          effect: ov.effect,
          isActive: true,
        }
      })

    const permissions = computeEffectivePermissions({
      isAccountActive,
      isEmployeeTerminatedRevoked,
      isPlatformSuperAdmin,
      rolePermissions: [...rolePermSet],
      overrides: activeOverrides,
    })

    const snapshot: AuthorizationSnapshot = {
      userProfileId: profile.id,
      authUserId: profile.authUserId,
      email: profile.email,
      displayName: profile.displayName,
      preferredLocale: profile.preferredLocale,
      accountStatus: profile.accountStatus,
      isPlatformAdmin: isAccountActive && isPlatformAdmin,
      isPlatformSuperAdmin: isAccountActive && isPlatformSuperAdmin,
      actorMinHierarchyRank,
      activeCompanyId,
      linkedEmployeeId,
      linkedOwnerIds,
      accessibleCompanies,
      permissions,
      permissionSources,
      scopes,
      roleCodes: [...roleCodes],
    }

    snapshotCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      version: cacheVersion,
      value: snapshot,
    })

    return snapshot
  }

  async hasPermission(authUserId: string, permissionCode: string, companyId?: string | null): Promise<boolean> {
    const snap = await this.resolveByAuthUserId(authUserId, companyId)
    if (!snap) return false
    return evaluateHasPermission(snap.permissions, permissionCode)
  }

  async hasAnyPermission(
    authUserId: string,
    codes: readonly string[],
    companyId?: string | null,
  ): Promise<boolean> {
    const snap = await this.resolveByAuthUserId(authUserId, companyId)
    if (!snap) return false
    return evaluateHasAnyPermission(snap.permissions, codes)
  }

  async hasAllPermissions(
    authUserId: string,
    codes: readonly string[],
    companyId?: string | null,
  ): Promise<boolean> {
    const snap = await this.resolveByAuthUserId(authUserId, companyId)
    if (!snap) return false
    return evaluateHasAllPermissions(snap.permissions, codes)
  }

  async getEffectivePermissions(authUserId: string, companyId?: string | null): Promise<string[]> {
    const snap = await this.resolveByAuthUserId(authUserId, companyId)
    return snap ? [...snap.permissions].sort() : []
  }

  async getEffectiveDataScopes(
    authUserId: string,
    companyId?: string | null,
  ): Promise<readonly EffectiveScopeEntry[]> {
    const snap = await this.resolveByAuthUserId(authUserId, companyId)
    return snap ? snap.scopes : []
  }

  async canAccessResource(
    authUserId: string,
    resource: Parameters<typeof evaluateCanAccessResource>[1],
    companyId?: string | null,
  ): Promise<boolean> {
    const snap = await this.resolveByAuthUserId(authUserId, companyId)
    if (!snap) return false
    return evaluateCanAccessResource(snap.scopes, resource, {
      userProfileId: snap.userProfileId,
      employeeId: snap.linkedEmployeeId,
      isPlatformAdmin: snap.isPlatformAdmin,
    })
  }
}

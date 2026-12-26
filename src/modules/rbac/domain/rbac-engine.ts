/**
 * Pure domain RBAC permission evaluation and data scope helpers.
 * Zero framework or Prisma dependencies — fully unit-testable.
 */

export type OverrideEffect = 'GRANT' | 'DENY'

export interface EffectivePermissionInput {
  readonly isAccountActive: boolean
  readonly isEmployeeTerminatedRevoked: boolean
  readonly isPlatformSuperAdmin: boolean
  readonly rolePermissions: readonly string[]
  readonly overrides: readonly {
    readonly permissionCode: string
    readonly effect: OverrideEffect
    readonly isActive: boolean
  }[]
}

export interface EffectiveScopeEntry {
  readonly id: string
  readonly companyId: string | null
  readonly scopeType:
    | 'PLATFORM'
    | 'COMPANY'
    | 'BRANCH'
    | 'DEPARTMENT'
    | 'TEAM'
    | 'OWN_RECORDS'
    | 'ASSIGNED_RECORDS'
    | 'SPECIFIC_PROPERTIES'
    | 'SPECIFIC_UNITS'
    | 'CUSTOM'
  readonly branchId: string | null
  readonly departmentId: string | null
  readonly teamId: string | null
  readonly propertyId: string | null
  readonly unitId: string | null
  readonly includeChildren: boolean
  readonly inheritToDescendants: boolean
  readonly roleCode: string
}

/**
 * Evaluates effective permission codes with strict precedence:
 * 1. Inactive/suspended/locked account or revoked terminated employee -> empty set (deny all).
 * 2. Active DENY override ALWAYS overrides GRANT overrides and inherited role permissions.
 * 3. Active GRANT override adds permission even if not present in assigned roles.
 */
export function computeEffectivePermissions(input: EffectivePermissionInput): Set<string> {
  if (!input.isAccountActive || input.isEmployeeTerminatedRevoked) {
    return new Set()
  }

  const effective = new Set<string>(input.rolePermissions)
  const denied = new Set<string>()

  for (const ov of input.overrides) {
    if (!ov.isActive) continue
    if (ov.effect === 'DENY') {
      denied.add(ov.permissionCode)
    } else if (ov.effect === 'GRANT') {
      effective.add(ov.permissionCode)
    }
  }

  // DENY always wins
  for (const code of denied) {
    effective.delete(code)
  }

  return effective
}

export function evaluateHasPermission(effective: ReadonlySet<string>, code: string): boolean {
  return effective.has(code)
}

export function evaluateHasAnyPermission(
  effective: ReadonlySet<string>,
  codes: readonly string[],
): boolean {
  return codes.some((c) => effective.has(c))
}

export function evaluateHasAllPermissions(
  effective: ReadonlySet<string>,
  codes: readonly string[],
): boolean {
  return codes.length > 0 && codes.every((c) => effective.has(c))
}

export function isDateWithinWindow(
  effectiveFrom: Date,
  effectiveTo: Date | null,
  asOf: Date = new Date(),
): boolean {
  const day = Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate())
  const start = Date.UTC(
    effectiveFrom.getUTCFullYear(),
    effectiveFrom.getUTCMonth(),
    effectiveFrom.getUTCDate(),
  )
  if (day < start) return false
  if (!effectiveTo) return true
  const end = Date.UTC(
    effectiveTo.getUTCFullYear(),
    effectiveTo.getUTCMonth(),
    effectiveTo.getUTCDate(),
  )
  return day <= end
}

/**
 * Checks whether an actor can assign a target role without privilege escalation.
 * Lower `hierarchyRank` = higher privilege (e.g., 0 = Super Admin, 90 = Auditor).
 */
export function canAssignRoleRank(
  actorIsPlatformSuperAdmin: boolean,
  actorMinHierarchyRank: number,
  targetRoleHierarchyRank: number,
): boolean {
  if (actorIsPlatformSuperAdmin) return true
  return targetRoleHierarchyRank >= actorMinHierarchyRank
}

/**
 * Checks whether a resource belongs within a user's effective data scopes.
 */
export function evaluateCanAccessResource(
  scopes: readonly EffectiveScopeEntry[],
  resource: {
    readonly companyId: string | null
    readonly branchId?: string | null
    readonly departmentId?: string | null
    readonly departmentPath?: string | null
    readonly teamId?: string | null
    readonly propertyId?: string | null
    readonly unitId?: string | null
    readonly ownerUserId?: string | null
    readonly assignedEmployeeIds?: readonly string[]
  },
  actor: {
    readonly userProfileId: string
    readonly employeeId: string | null
    readonly isPlatformAdmin: boolean
    readonly departmentPaths?: ReadonlyMap<string, string>
  },
): boolean {
  if (actor.isPlatformAdmin) return true
  if (scopes.length === 0) return false

  for (const s of scopes) {
    if (s.scopeType === 'PLATFORM') return true
    if (s.companyId !== resource.companyId) continue

    switch (s.scopeType) {
      case 'COMPANY':
        return true
      case 'BRANCH':
        if (s.branchId && resource.branchId === s.branchId) return true
        break
      case 'DEPARTMENT':
        if (s.departmentId && resource.departmentId === s.departmentId) return true
        if (
          s.departmentId &&
          s.includeChildren &&
          s.inheritToDescendants &&
          resource.departmentPath &&
          actor.departmentPaths?.get(s.departmentId) &&
          resource.departmentPath.startsWith(actor.departmentPaths.get(s.departmentId)!)
        ) {
          return true
        }
        break
      case 'TEAM':
        if (s.teamId && resource.teamId === s.teamId) return true
        break
      case 'OWN_RECORDS':
        if (resource.ownerUserId && resource.ownerUserId === actor.userProfileId) return true
        break
      case 'ASSIGNED_RECORDS':
        if (
          actor.employeeId &&
          resource.assignedEmployeeIds &&
          resource.assignedEmployeeIds.includes(actor.employeeId)
        ) {
          return true
        }
        break
      case 'SPECIFIC_PROPERTIES':
        if (s.propertyId && resource.propertyId === s.propertyId) return true
        break
      case 'SPECIFIC_UNITS':
        if (s.propertyId && s.unitId && resource.propertyId === s.propertyId && resource.unitId === s.unitId) {
          return true
        }
        break
      case 'CUSTOM':
        break
    }
  }

  return false
}

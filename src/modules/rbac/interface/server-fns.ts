import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  requireAuthenticatedContext,
  requireCompanyContext,
  requirePermission,
} from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { canAssignRoleRank } from '../domain/rbac-engine'
import {
  PrismaAuthorizationService,
  invalidateAuthzCache,
  invalidateUserAuthzCache,
} from '../infrastructure/prisma-authorization-service'

const UuidSchema = z.string().uuid()
const RoleScopeTypeEnum = z.enum(['PLATFORM', 'COMPANY'])

export const listPermissionCatalogFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('rbac.permission.view')
  return withRlsContext(
    {
      userProfileId: ctx.userProfileId,
      companyId: ctx.activeCompanyId,
      isPlatformAdmin: ctx.isPlatformAdmin,
    },
    async (tx) => {
      const modules = await tx.permissionModule.findMany({
        orderBy: { sortOrder: 'asc' },
        include: {
          permissions: {
            where: { isActive: true },
            orderBy: [{ resource: 'asc' }, { action: 'asc' }],
          },
        },
      })
      return modules
    },
  )
})

export const listRolesFn = createServerFn({ method: 'GET' })
  .validator(z.object({ scopeType: RoleScopeTypeEnum.optional(), q: z.string().optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.role.view')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) =>
        tx.role.findMany({
          where: {
            ...(data?.scopeType ? { scopeType: data.scopeType } : {}),
            ...(ctx.isPlatformAdmin
              ? {}
              : ctx.activeCompanyId
                ? { companyId: ctx.activeCompanyId }
                : { scopeType: 'PLATFORM' }),
            ...(data?.q
              ? {
                  OR: [
                    { code: { contains: data.q, mode: 'insensitive' as const } },
                    { nameEn: { contains: data.q, mode: 'insensitive' as const } },
                    { nameAr: { contains: data.q, mode: 'insensitive' as const } },
                  ],
                }
              : {}),
          },
          include: {
            company: { select: { code: true, legalNameEn: true } },
            _count: { select: { rolePermissions: true, roleAssignments: { where: { status: 'ACTIVE' } } } },
          },
          orderBy: [{ scopeType: 'asc' }, { hierarchyRank: 'asc' }, { nameEn: 'asc' }],
        }),
    )
  })

export const getRoleFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.role.view')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const role = await tx.role.findUnique({
          where: { id: data.id },
          include: {
            company: { select: { id: true, code: true, legalNameEn: true, legalNameAr: true } },
            rolePermissions: { include: { permission: true } },
            roleAssignments: {
              where: { status: 'ACTIVE' },
              include: { userProfile: { select: { id: true, email: true, displayName: true } } },
            },
          },
        })
        if (!role) throw AppError.notFound('Role not found.')
        return role
      },
    )
  })

export const createRoleFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      scopeType: RoleScopeTypeEnum.default('COMPANY'),
      code: z
        .string()
        .trim()
        .min(2)
        .max(80)
        .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers, and underscores'),
      nameEn: z.string().trim().min(2).max(140),
      nameAr: z.string().trim().min(2).max(140),
      description: z.string().trim().max(500).optional(),
      hierarchyRank: z.number().int().min(0).max(100).default(60),
      permissionIds: z.array(UuidSchema).default([]),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.role.create')
    if (data.scopeType === 'PLATFORM' && !ctx.isPlatformSuperAdmin) {
      throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Only Platform Super Admin can create platform roles.')
    }
    if (!canAssignRoleRank(ctx.isPlatformSuperAdmin, ctx.actorMinHierarchyRank, data.hierarchyRank)) {
      throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Cannot create a role with higher privilege than your own.')
    }
    const companyId = data.scopeType === 'PLATFORM' ? null : requireCompanyContext(ctx)

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const dup = await tx.role.findFirst({ where: { scopeType: data.scopeType, companyId, code: data.code } })
        if (dup) throw AppError.conflict(`Role code "${data.code}" already exists.`)

        const role = await tx.role.create({
          data: {
            scopeType: data.scopeType,
            companyId,
            code: data.code,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            description: data.description ?? null,
            hierarchyRank: data.hierarchyRank,
            isSystemTemplate: false,
          },
        })

        if (data.permissionIds.length > 0) {
          // Anti-escalation: non-super-admin cannot grant permissions they do not possess
          if (!ctx.isPlatformSuperAdmin) {
            const perms = await tx.permission.findMany({ where: { id: { in: data.permissionIds } } })
            const unauthorized = perms.find((p) => !ctx.permissions.has(p.code))
            if (unauthorized) {
              throw AppError.domain(
                'PRIVILEGE_ESCALATION_DENIED',
                `Cannot grant permission "${unauthorized.code}" that you do not possess.`,
              )
            }
          }
          await tx.rolePermission.createMany({
            data: data.permissionIds.map((permissionId) => ({
              roleId: role.id,
              permissionId,
              grantedByUserId: ctx.userProfileId,
            })),
            skipDuplicates: true,
          })
        }

        invalidateAuthzCache()
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'rbac.role.create',
          module: 'rbac',
          entityType: 'role',
          entityId: role.id,
          newValues: { code: role.code, scopeType: role.scopeType, permissionCount: data.permissionIds.length },
        })
        return role
      },
    )
  })

export const saveRolePermissionsMatrixFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      roleId: UuidSchema,
      permissionIds: z.array(UuidSchema),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.permission.manage')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const role = await tx.role.findUnique({
          where: { id: data.roleId },
          include: { rolePermissions: { select: { permissionId: true } } },
        })
        if (!role) throw AppError.notFound('Role not found.')
        if (role.code === 'platform_super_admin' && !ctx.isPlatformSuperAdmin) {
          throw AppError.domain('ROLE_SYSTEM_PROTECTED', 'Only Super Admin can modify platform_super_admin.')
        }
        if (!canAssignRoleRank(ctx.isPlatformSuperAdmin, ctx.actorMinHierarchyRank, role.hierarchyRank)) {
          throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Cannot edit permissions for a higher-ranked role.')
        }

        if (!ctx.isPlatformSuperAdmin && data.permissionIds.length > 0) {
          const perms = await tx.permission.findMany({ where: { id: { in: data.permissionIds } } })
          const unheld = perms.find((p) => !ctx.permissions.has(p.code))
          if (unheld) {
            throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', `You cannot grant "${unheld.code}".`)
          }
        }

        const prevIds = role.rolePermissions.map((rp) => rp.permissionId)
        await tx.rolePermission.deleteMany({ where: { roleId: role.id } })
        if (data.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: data.permissionIds.map((permissionId) => ({
              roleId: role.id,
              permissionId,
              grantedByUserId: ctx.userProfileId,
            })),
            skipDuplicates: true,
          })
        }

        invalidateAuthzCache()
        await recordAuditEvent(tx, {
          companyId: role.companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'rbac.permission.manage',
          module: 'rbac',
          entityType: 'role',
          entityId: role.id,
          previousValues: { permissionCount: prevIds.length },
          newValues: { permissionCount: data.permissionIds.length },
        })
        return { ok: true as const, count: data.permissionIds.length }
      },
    )
  })

export const listRoleAssignmentsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ userProfileId: UuidSchema.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.role.view')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) =>
        tx.roleAssignment.findMany({
          where: {
            ...(data?.userProfileId ? { userProfileId: data.userProfileId } : {}),
            ...(ctx.isPlatformAdmin ? {} : ctx.activeCompanyId ? { companyId: ctx.activeCompanyId } : {}),
          },
          include: {
            userProfile: { select: { id: true, email: true, displayName: true, accountStatus: true } },
            role: { select: { id: true, code: true, nameEn: true, nameAr: true, scopeType: true, hierarchyRank: true } },
            company: { select: { id: true, code: true, legalNameEn: true, legalNameAr: true } },
            scopes: { include: { dataScope: true } },
          },
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        }),
    )
  })

/** Workflow D: Assign role + optional data scopes with anti-escalation validation. */
export const assignRoleFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      userProfileId: UuidSchema,
      roleId: UuidSchema,
      effectiveFrom: z.string().min(10),
      effectiveTo: z.string().optional().or(z.literal('')),
      dataScopeIds: z.array(UuidSchema).default([]),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.role.assign')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const role = await tx.role.findUnique({ where: { id: data.roleId } })
        if (!role) throw AppError.notFound('Role not found.')

        if (role.scopeType === 'PLATFORM' && !ctx.isPlatformSuperAdmin) {
          throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Only Super Admin can assign platform roles.')
        }
        if (!canAssignRoleRank(ctx.isPlatformSuperAdmin, ctx.actorMinHierarchyRank, role.hierarchyRank)) {
          throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Cannot assign a role with higher privilege than your own.')
        }
        if (role.scopeType === 'COMPANY' && !ctx.isPlatformAdmin && role.companyId !== ctx.activeCompanyId) {
          throw AppError.domain('ROLE_COMPANY_MISMATCH', 'Cannot assign a role belonging to another company.')
        }

        const assignment = await tx.roleAssignment.create({
          data: {
            userProfileId: data.userProfileId,
            roleId: role.id,
            companyId: role.scopeType === 'PLATFORM' ? null : role.companyId,
            effectiveFrom: new Date(data.effectiveFrom),
            effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
            status: 'ACTIVE',
            assignedByUserId: ctx.userProfileId,
            reason: data.reason ?? null,
          },
        })

        for (const scopeId of data.dataScopeIds) {
          const scope = await tx.dataScope.findUnique({ where: { id: scopeId } })
          if (!scope) continue
          if (scope.scopeType !== 'PLATFORM' && scope.companyId !== assignment.companyId) {
            throw AppError.domain('SCOPE_OUTSIDE_COMPANY', 'Data scope does not belong to the assignment company.')
          }
          await tx.roleAssignmentScope.create({
            data: {
              roleAssignmentId: assignment.id,
              dataScopeId: scope.id,
              assignedByUserId: ctx.userProfileId,
            },
          })
        }

        invalidateUserAuthzCache(data.userProfileId)
        await recordAuditEvent(tx, {
          companyId: assignment.companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'rbac.role.assign',
          module: 'rbac',
          entityType: 'role_assignment',
          entityId: assignment.id,
          newValues: { userProfileId: data.userProfileId, roleCode: role.code, scopeCount: data.dataScopeIds.length },
          reason: data.reason,
        })
        return assignment
      },
    )
  })

export const revokeRoleAssignmentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, reason: z.string().trim().max(400).optional() }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.role.assign')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const existing = await tx.roleAssignment.findUnique({ where: { id: data.id }, include: { role: true } })
        if (!existing) throw AppError.notFound('Role assignment not found.')
        if (!canAssignRoleRank(ctx.isPlatformSuperAdmin, ctx.actorMinHierarchyRank, existing.role.hierarchyRank)) {
          throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Cannot revoke a higher-ranked role assignment.')
        }
        await tx.roleAssignment.update({
          where: { id: data.id },
          data: { status: 'REVOKED', revokedAt: new Date(), revokedByUserId: ctx.userProfileId },
        })
        invalidateUserAuthzCache(existing.userProfileId)
        await recordAuditEvent(tx, {
          companyId: existing.companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'rbac.role.revoke',
          module: 'rbac',
          entityType: 'role_assignment',
          entityId: data.id,
          reason: data.reason,
        })
        return { ok: true as const }
      },
    )
  })

export const upsertPermissionOverrideFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      userProfileId: UuidSchema,
      permissionId: UuidSchema,
      effect: z.enum(['GRANT', 'DENY']),
      effectiveFrom: z.string().min(10),
      effectiveTo: z.string().optional().or(z.literal('')),
      reason: z.string().trim().min(3).max(500),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.override.manage')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const perm = await tx.permission.findUnique({ where: { id: data.permissionId } })
        if (!perm) throw AppError.notFound('Permission not found.')
        if (data.effect === 'GRANT' && !ctx.isPlatformSuperAdmin && !ctx.permissions.has(perm.code)) {
          throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Cannot GRANT a permission you do not hold.')
        }
        const ov = await tx.userPermissionOverride.create({
          data: {
            userProfileId: data.userProfileId,
            companyId: ctx.activeCompanyId,
            permissionId: data.permissionId,
            effect: data.effect,
            effectiveFrom: new Date(data.effectiveFrom),
            effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
            status: 'ACTIVE',
            reason: data.reason,
            assignedByUserId: ctx.userProfileId,
          },
        })
        invalidateUserAuthzCache(data.userProfileId)
        await recordAuditEvent(tx, {
          companyId: ctx.activeCompanyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'rbac.override.manage',
          module: 'rbac',
          entityType: 'user_permission_override',
          entityId: ov.id,
          newValues: { userProfileId: data.userProfileId, permissionCode: perm.code, effect: data.effect },
          reason: data.reason,
        })
        return ov
      },
    )
  })

export const revokePermissionOverrideFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.override.manage')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const ov = await tx.userPermissionOverride.update({
          where: { id: data.id },
          data: { status: 'REVOKED' },
        })
        invalidateUserAuthzCache(ov.userProfileId)
        await recordAuditEvent(tx, {
          companyId: ov.companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'rbac.override.revoke',
          module: 'rbac',
          entityType: 'user_permission_override',
          entityId: ov.id,
        })
        return { ok: true as const }
      },
    )
  })

export const getEffectivePermissionsForUserFn = createServerFn({ method: 'GET' })
  .validator(z.object({ userProfileId: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.effective_permissions.view')
    const profile = await withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => tx.userProfile.findUnique({ where: { id: data.userProfileId }, select: { authUserId: true } }),
    )
    if (!profile) throw AppError.notFound('User not found.')
    const authz = new PrismaAuthorizationService()
    const snap = await authz.resolveByAuthUserId(profile.authUserId, ctx.activeCompanyId)
    if (!snap) throw AppError.notFound('Authorization snapshot unavailable.')
    return {
      userProfileId: snap.userProfileId,
      email: snap.email,
      isPlatformAdmin: snap.isPlatformAdmin,
      roleCodes: snap.roleCodes,
      permissions: [...snap.permissions].sort(),
      permissionSources: snap.permissionSources,
      scopes: snap.scopes,
    }
  })

export const listUserPermissionOverridesFn = createServerFn({ method: 'GET' })
  .validator(z.object({ userProfileId: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.override.view')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) =>
        tx.userPermissionOverride.findMany({
          where: {
            userProfileId: data.userProfileId,
            ...(ctx.isPlatformAdmin
              ? {}
              : { OR: [{ companyId: null }, ...(ctx.activeCompanyId ? [{ companyId: ctx.activeCompanyId }] : [])] }),
          },
          include: {
            permission: { select: { id: true, code: true, nameEn: true, nameAr: true, accessKind: true } },
            assignedBy: { select: { email: true, displayName: true } },
          },
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        }),
    )
  })

export const compareRolesFn = createServerFn({ method: 'GET' })
  .validator(z.object({ roleIds: z.array(UuidSchema).min(2).max(4) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('rbac.role.compare')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const [roles, modules] = await Promise.all([
          tx.role.findMany({
            where: { id: { in: data.roleIds } },
            include: { rolePermissions: { select: { permissionId: true } } },
            orderBy: [{ hierarchyRank: 'asc' }, { nameEn: 'asc' }],
          }),
          tx.permissionModule.findMany({
            orderBy: { sortOrder: 'asc' },
            include: {
              permissions: {
                where: { isActive: true },
                orderBy: [{ resource: 'asc' }, { action: 'asc' }],
              },
            },
          }),
        ])
        return {
          roles: roles.map((r) => ({
            id: r.id,
            code: r.code,
            nameEn: r.nameEn,
            nameAr: r.nameAr,
            scopeType: r.scopeType,
            hierarchyRank: r.hierarchyRank,
            permissionIds: r.rolePermissions.map((rp) => rp.permissionId),
          })),
          modules,
        }
      },
    )
  })

export const listRoleAuditHistoryFn = createServerFn({ method: 'GET' })
  .validator(z.object({ roleId: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('audit.log.view')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) =>
        tx.auditLog.findMany({
          where: {
            module: 'rbac',
            entityId: data.roleId,
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
    )
  })

export const getMyEffectiveAccessFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requireAuthenticatedContext()
  return {
    roleCodes: ctx.roleCodes,
    permissions: [...ctx.permissions].sort(),
    scopes: ctx.scopes,
    isPlatformAdmin: ctx.isPlatformAdmin,
  }
})

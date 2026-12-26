import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { invalidateAuthzCache } from '@/modules/rbac/infrastructure/prisma-authorization-service'

const UuidSchema = z.string().uuid()
const ScopeTypeEnum = z.enum([
  'PLATFORM',
  'COMPANY',
  'BRANCH',
  'DEPARTMENT',
  'TEAM',
  'OWN_RECORDS',
  'ASSIGNED_RECORDS',
  'SPECIFIC_PROPERTIES',
  'SPECIFIC_UNITS',
  'CUSTOM',
])

export const listDataScopesFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('data_scopes.scope.view')
  return withRlsContext(
    { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
    async (tx) =>
      tx.dataScope.findMany({
        where: ctx.isPlatformAdmin
          ? {}
          : ctx.activeCompanyId
            ? { companyId: ctx.activeCompanyId }
            : { scopeType: 'PLATFORM' },
        include: {
          branch: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          department: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          team: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          _count: { select: { roleAssignments: true } },
        },
        orderBy: [{ scopeType: 'asc' }, { nameEn: 'asc' }],
      }),
  )
})

export const createDataScopeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      scopeType: ScopeTypeEnum,
      nameEn: z.string().trim().min(2).max(140),
      nameAr: z.string().trim().min(2).max(140),
      branchId: UuidSchema.optional().or(z.literal('')),
      departmentId: UuidSchema.optional().or(z.literal('')),
      teamId: UuidSchema.optional().or(z.literal('')),
      propertyId: z.string().trim().optional().or(z.literal('')),
      unitId: z.string().trim().optional().or(z.literal('')),
      includeChildren: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('data_scopes.scope.create')
    if (data.scopeType === 'PLATFORM' && !ctx.isPlatformAdmin) {
      throw AppError.domain('PRIVILEGE_ESCALATION_DENIED', 'Only platform administrators can create PLATFORM scopes.')
    }
    const companyId = data.scopeType === 'PLATFORM' ? null : requireCompanyContext(ctx)

    // Structural validation matching PostgreSQL CHECK constraint
    if (data.scopeType === 'BRANCH' && !data.branchId) throw AppError.validation('Branch is required for BRANCH scope.')
    if (data.scopeType === 'DEPARTMENT' && !data.departmentId) throw AppError.validation('Department is required for DEPARTMENT scope.')
    if (data.scopeType === 'TEAM' && !data.teamId) throw AppError.validation('Team is required for TEAM scope.')
    if (data.scopeType === 'SPECIFIC_PROPERTIES' && !data.propertyId) throw AppError.validation('Property ID is required.')
    if (data.scopeType === 'SPECIFIC_UNITS' && (!data.propertyId || !data.unitId)) {
      throw AppError.validation('Property ID and Unit ID are required.')
    }

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const created = await tx.dataScope.create({
          data: {
            companyId,
            scopeType: data.scopeType,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            branchId: data.scopeType === 'BRANCH' ? data.branchId || null : null,
            departmentId: data.scopeType === 'DEPARTMENT' ? data.departmentId || null : null,
            teamId: data.scopeType === 'TEAM' ? data.teamId || null : null,
            propertyId: ['SPECIFIC_PROPERTIES', 'SPECIFIC_UNITS'].includes(data.scopeType) ? data.propertyId || null : null,
            unitId: data.scopeType === 'SPECIFIC_UNITS' ? data.unitId || null : null,
            includeChildren: data.includeChildren,
            isActive: true,
          },
        })
        invalidateAuthzCache()
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'data_scopes.scope.create',
          module: 'data_scopes',
          entityType: 'data_scope',
          entityId: created.id,
          newValues: { scopeType: created.scopeType, nameEn: created.nameEn },
        })
        return created
      },
    )
  })

export const attachScopeToAssignmentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      roleAssignmentId: UuidSchema,
      dataScopeId: UuidSchema,
      inheritToDescendants: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('data_scopes.scope.assign')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const link = await tx.roleAssignmentScope.upsert({
          where: { roleAssignmentId_dataScopeId: { roleAssignmentId: data.roleAssignmentId, dataScopeId: data.dataScopeId } },
          update: { inheritToDescendants: data.inheritToDescendants },
          create: {
            roleAssignmentId: data.roleAssignmentId,
            dataScopeId: data.dataScopeId,
            inheritToDescendants: data.inheritToDescendants,
            assignedByUserId: ctx.userProfileId,
          },
        })
        invalidateAuthzCache()
        await recordAuditEvent(tx, {
          companyId: ctx.activeCompanyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'data_scopes.scope.assign',
          module: 'data_scopes',
          entityType: 'role_assignment_scope',
          entityId: link.id,
          newValues: data,
        })
        return link
      },
    )
  })

export const detachScopeFromAssignmentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('data_scopes.scope.assign')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        await tx.roleAssignmentScope.delete({ where: { id: data.id } })
        invalidateAuthzCache()
        await recordAuditEvent(tx, {
          companyId: ctx.activeCompanyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'data_scopes.scope.detach',
          module: 'data_scopes',
          entityType: 'role_assignment_scope',
          entityId: data.id,
        })
        return { ok: true as const }
      },
    )
  })

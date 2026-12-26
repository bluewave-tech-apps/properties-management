import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'

const UuidSchema = z.string().uuid()

function datesOverlap(
  aFrom: Date,
  aTo: Date | null,
  bFrom: Date,
  bTo: Date | null,
): boolean {
  const endA = aTo ? aTo.getTime() : Number.POSITIVE_INFINITY
  const endB = bTo ? bTo.getTime() : Number.POSITIVE_INFINITY
  return aFrom.getTime() <= endB && bFrom.getTime() <= endA
}

export const listPortfoliosFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('staff_assignments.portfolio.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(
    { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
    async (tx) =>
      tx.propertyPortfolio.findMany({
        where: { companyId },
        include: {
          manager: { select: { id: true, fullNameEn: true, fullNameAr: true } },
          _count: { select: { employeeAssignments: { where: { status: 'ACTIVE' } } } },
        },
        orderBy: { nameEn: 'asc' },
      }),
  )
})

export const createPortfolioFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      code: z.string().trim().min(1).max(40).transform((v) => v.toUpperCase()),
      nameEn: z.string().trim().min(2).max(160),
      nameAr: z.string().trim().min(2).max(160),
      description: z.string().trim().max(500).optional(),
      managerEmployeeId: UuidSchema.optional().or(z.literal('')),
      propertyIds: z.array(z.string().trim().min(1)).default([]),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('staff_assignments.portfolio.create')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const created = await tx.propertyPortfolio.create({
          data: {
            companyId,
            code: data.code,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            description: data.description ?? null,
            managerEmployeeId: data.managerEmployeeId || null,
            propertyIds: data.propertyIds,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'staff_assignments.portfolio.create',
          module: 'staff_assignments',
          entityType: 'property_portfolio',
          entityId: created.id,
          newValues: { code: created.code, nameEn: created.nameEn },
        })
        return created
      },
    )
  })

export const listStaffAssignmentsFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      employeeId: UuidSchema.optional(),
      status: z.enum(['ACTIVE', 'ENDED', 'CANCELLED']).optional(),
    }).optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('staff_assignments.assignment.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const [general, property, portfolio] = await Promise.all([
          tx.staffAssignment.findMany({
            where: {
              companyId,
              ...(data?.employeeId ? { employeeId: data.employeeId } : {}),
              ...(data?.status ? { status: data.status } : {}),
            },
            include: {
              employee: { select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true } },
              targetBranch: { select: { nameEn: true } },
              targetDepartment: { select: { nameEn: true } },
              targetTeam: { select: { nameEn: true } },
              targetPortfolio: { select: { nameEn: true } },
            },
            orderBy: { effectiveFrom: 'desc' },
          }),
          tx.employeePropertyAssignment.findMany({
            where: {
              companyId,
              ...(data?.employeeId ? { employeeId: data.employeeId } : {}),
            },
            include: {
              employee: { select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true } },
            },
            orderBy: { effectiveFrom: 'desc' },
          }),
          tx.employeePortfolioAssignment.findMany({
            where: {
              companyId,
              ...(data?.employeeId ? { employeeId: data.employeeId } : {}),
            },
            include: {
              employee: { select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true } },
              portfolio: { select: { id: true, code: true, nameEn: true, nameAr: true } },
            },
            orderBy: { effectiveFrom: 'desc' },
          }),
        ])
        return {
          general: general.map((g) => ({
            ...g,
            workloadWeight: Number(g.workloadWeight),
          })),
          property,
          portfolio,
        }
      },
    )
  })

export const assignPropertyToEmployeeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      employeeId: UuidSchema,
      propertyId: z.string().trim().min(1).max(120),
      unitId: z.string().trim().max(120).optional().or(z.literal('')),
      responsibility: z.enum(['PRIMARY_AGENT', 'LEASING_AGENT', 'PROPERTY_MANAGER', 'MAINTENANCE_LEAD', 'VIEWER']).default('PRIMARY_AGENT'),
      isPrimary: z.boolean().default(false),
      effectiveFrom: z.string().min(10),
      effectiveTo: z.string().optional().or(z.literal('')),
      reason: z.string().trim().max(400).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('staff_assignments.assignment.create')
    const companyId = requireCompanyContext(ctx)
    const fromDate = new Date(data.effectiveFrom)
    const toDate = data.effectiveTo ? new Date(data.effectiveTo) : null

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const existing = await tx.employeePropertyAssignment.findMany({
          where: {
            companyId,
            employeeId: data.employeeId,
            propertyId: data.propertyId,
            unitId: data.unitId || null,
            status: 'ACTIVE',
          },
        })
        if (existing.some((e) => datesOverlap(e.effectiveFrom, e.effectiveTo, fromDate, toDate))) {
          throw AppError.domain(
            'ASSIGNMENT_DATE_CONFLICT',
            'An overlapping active assignment already exists for this employee and property/unit.',
          )
        }

        const created = await tx.employeePropertyAssignment.create({
          data: {
            companyId,
            employeeId: data.employeeId,
            propertyId: data.propertyId,
            unitId: data.unitId || null,
            responsibility: data.responsibility,
            isPrimary: data.isPrimary,
            effectiveFrom: fromDate,
            effectiveTo: toDate,
            status: 'ACTIVE',
            assignedByUserId: ctx.userProfileId,
            reason: data.reason ?? null,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'staff_assignments.property.assign',
          module: 'staff_assignments',
          entityType: 'employee_property_assignment',
          entityId: created.id,
          newValues: data,
        })
        return created
      },
    )
  })

export const assignPortfolioToEmployeeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      employeeId: UuidSchema,
      portfolioId: UuidSchema,
      responsibility: z.enum(['OWNER', 'MANAGER', 'AGENT', 'SUPPORT']).default('AGENT'),
      isPrimary: z.boolean().default(false),
      effectiveFrom: z.string().min(10),
      effectiveTo: z.string().optional().or(z.literal('')),
      reason: z.string().trim().max(400).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('staff_assignments.assignment.create')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const created = await tx.employeePortfolioAssignment.create({
          data: {
            companyId,
            employeeId: data.employeeId,
            portfolioId: data.portfolioId,
            responsibility: data.responsibility,
            isPrimary: data.isPrimary,
            effectiveFrom: new Date(data.effectiveFrom),
            effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
            status: 'ACTIVE',
            assignedByUserId: ctx.userProfileId,
            reason: data.reason ?? null,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'staff_assignments.portfolio.assign',
          module: 'staff_assignments',
          entityType: 'employee_portfolio_assignment',
          entityId: created.id,
          newValues: data,
        })
        return created
      },
    )
  })

export const getEmployeeWorkloadFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('staff_assignments.workload.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(
    { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
    async (tx) => {
      const employees = await tx.employee.findMany({
        where: { companyId, status: 'ACTIVE' },
        select: {
          id: true,
          employeeNumber: true,
          fullNameEn: true,
          fullNameAr: true,
          jobTitleEn: true,
          jobTitleAr: true,
          primaryBranch: { select: { nameEn: true, nameAr: true } },
          primaryDepartment: { select: { nameEn: true, nameAr: true } },
          _count: {
            select: {
              propertyAssignments: { where: { status: 'ACTIVE' } },
              portfolioAssignments: { where: { status: 'ACTIVE' } },
              teamMemberships: { where: { status: 'ACTIVE' } },
              branchAssignments: { where: { status: 'ACTIVE' } },
            },
          },
        },
        orderBy: { fullNameEn: 'asc' },
      })
      return employees.map((e) => ({
        ...e,
        totalLoad:
          e._count.propertyAssignments * 2 +
          e._count.portfolioAssignments * 3 +
          e._count.teamMemberships +
          e._count.branchAssignments,
      }))
    },
  )
})

export const endPropertyAssignmentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('staff_assignments.assignment.delete')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        await tx.employeePropertyAssignment.update({
          where: { id: data.id },
          data: { status: 'ENDED', effectiveTo: new Date() },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'staff_assignments.assignment.delete',
          module: 'staff_assignments',
          entityType: 'employee_property_assignment',
          entityId: data.id,
        })
        return { ok: true as const }
      },
    )
  })

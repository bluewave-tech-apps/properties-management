import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError, normalizePageRequest, pageOffset, toPage } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { invalidateUserAuthzCache } from '@/modules/rbac/infrastructure/prisma-authorization-service'

const UuidSchema = z.string().uuid()
const EmploymentTypeEnum = z.enum([
  'FULL_TIME',
  'PART_TIME',
  'CONTRACT',
  'TEMPORARY',
  'CONSULTANT',
  'COMMISSION_BASED',
])
const EmployeeStatusEnum = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'SUSPENDED',
  'ON_LEAVE',
  'TERMINATED',
  'ARCHIVED',
])

export const listEmployeesFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      q: z.string().optional(),
      status: EmployeeStatusEnum.optional(),
      branchId: UuidSchema.optional(),
      departmentId: UuidSchema.optional(),
      page: z.number().int().min(1).optional(),
      pageSize: z.number().int().min(1).max(100).optional(),
    }).optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('employees.employee.view')
    const companyId = requireCompanyContext(ctx)
    const req = normalizePageRequest({ page: data?.page, pageSize: data?.pageSize ?? 20 })

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const where = {
          companyId,
          ...(data?.status ? { status: data.status } : {}),
          ...(data?.branchId ? { primaryBranchId: data.branchId } : {}),
          ...(data?.departmentId ? { primaryDepartmentId: data.departmentId } : {}),
          ...(data?.q
            ? {
                OR: [
                  { employeeNumber: { contains: data.q, mode: 'insensitive' as const } },
                  { fullNameEn: { contains: data.q, mode: 'insensitive' as const } },
                  { fullNameAr: { contains: data.q, mode: 'insensitive' as const } },
                  { workEmail: { contains: data.q, mode: 'insensitive' as const } },
                  { jobTitleEn: { contains: data.q, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        }
        const [rows, total] = await Promise.all([
          tx.employee.findMany({
            where,
            include: {
              primaryBranch: { select: { id: true, nameEn: true, nameAr: true } },
              primaryDepartment: { select: { id: true, nameEn: true, nameAr: true } },
              reportingManager: { select: { id: true, fullNameEn: true, fullNameAr: true } },
              userLinks: {
                where: { isActive: true },
                include: { userProfile: { select: { id: true, email: true, accountStatus: true } } },
              },
            },
            orderBy: { createdAt: 'desc' },
            skip: pageOffset(req),
            take: req.pageSize,
          }),
          tx.employee.count({ where }),
        ])
        return toPage(rows, total, req)
      },
    )
  })

export const getEmployeeFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('employees.employee.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const emp = await tx.employee.findFirst({
          where: { id: data.id, companyId },
          include: {
            primaryBranch: true,
            primaryDepartment: true,
            reportingManager: { select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true } },
            directReports: { select: { id: true, employeeNumber: true, fullNameEn: true, jobTitleEn: true, status: true } },
            branchAssignments: {
              include: { branch: { select: { id: true, code: true, nameEn: true, nameAr: true } } },
              orderBy: [{ isPrimary: 'desc' }, { effectiveFrom: 'desc' }],
            },
            departmentAssignments: {
              include: { department: { select: { id: true, code: true, nameEn: true, nameAr: true } } },
              orderBy: [{ isPrimary: 'desc' }, { effectiveFrom: 'desc' }],
            },
            teamMemberships: {
              include: { team: { select: { id: true, code: true, nameEn: true, nameAr: true } } },
              orderBy: [{ status: 'asc' }, { effectiveFrom: 'desc' }],
            },
            employmentHistory: {
              orderBy: [{ effectiveDate: 'desc' }, { createdAt: 'desc' }],
              include: { recordedBy: { select: { email: true, displayName: true } } },
            },
            userLinks: {
              include: {
                userProfile: {
                  include: {
                    roleAssignments: {
                      where: { companyId, status: 'ACTIVE' },
                      include: {
                        role: { select: { id: true, code: true, nameEn: true, nameAr: true } },
                        scopes: { include: { dataScope: true } },
                      },
                    },
                  },
                },
              },
              orderBy: { linkedAt: 'desc' },
            },
            propertyAssignments: { orderBy: { effectiveFrom: 'desc' } },
            portfolioAssignments: {
              include: { portfolio: { select: { id: true, code: true, nameEn: true, nameAr: true } } },
              orderBy: { effectiveFrom: 'desc' },
            },
          },
        })
        if (!emp) throw AppError.notFound('Employee not found.')

        const auditLogs = await tx.auditLog.findMany({
          where: { companyId, entityType: 'employee', entityId: data.id },
          orderBy: { createdAt: 'desc' },
          take: 40,
        })

        return { employee: emp, auditLogs }
      },
    )
  })

export const createEmployeeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      employeeNumber: z.string().trim().min(1).max(50).transform((v) => v.toUpperCase()),
      firstNameEn: z.string().trim().min(1).max(100),
      lastNameEn: z.string().trim().min(1).max(100),
      firstNameAr: z.string().trim().max(100).optional().or(z.literal('')),
      lastNameAr: z.string().trim().max(100).optional().or(z.literal('')),
      workEmail: z.string().trim().email().optional().or(z.literal('')),
      personalEmail: z.string().trim().email().optional().or(z.literal('')),
      phone: z.string().trim().max(40).optional().or(z.literal('')),
      mobile: z.string().trim().max(40).optional().or(z.literal('')),
      addressLine: z.string().trim().max(255).optional().or(z.literal('')),
      primaryBranchId: UuidSchema,
      primaryDepartmentId: UuidSchema,
      jobTitleEn: z.string().trim().min(2).max(140),
      jobTitleAr: z.string().trim().max(140).optional().or(z.literal('')),
      employmentType: EmploymentTypeEnum.default('FULL_TIME'),
      hireDate: z.string().min(10),
      contractStartDate: z.string().optional().or(z.literal('')),
      contractEndDate: z.string().optional().or(z.literal('')),
      reportingManagerId: UuidSchema.optional().or(z.literal('')),
      status: EmployeeStatusEnum.optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('employees.employee.create')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const dup = await tx.employee.findFirst({
          where: { companyId, employeeNumber: data.employeeNumber },
        })
        if (dup) {
          throw AppError.domain(
            'EMPLOYEE_NUMBER_ALREADY_EXISTS',
            `Employee number "${data.employeeNumber}" already exists in this company.`,
          )
        }

        const settings = await tx.companySettings.findUnique({ where: { companyId } })
        const requireApproval = settings?.requireEmployeeApproval ?? false
        const targetStatus = requireApproval ? 'PENDING_APPROVAL' : (data.status ?? 'ACTIVE')

        const fullNameEn = `${data.firstNameEn} ${data.lastNameEn}`.trim()
        const fullNameAr =
          data.firstNameAr || data.lastNameAr
            ? `${data.firstNameAr ?? ''} ${data.lastNameAr ?? ''}`.trim()
            : null

        const hireDate = new Date(data.hireDate)
        const employee = await tx.employee.create({
          data: {
            companyId,
            employeeNumber: data.employeeNumber,
            firstNameEn: data.firstNameEn,
            lastNameEn: data.lastNameEn,
            fullNameEn,
            firstNameAr: data.firstNameAr || null,
            lastNameAr: data.lastNameAr || null,
            fullNameAr,
            workEmail: data.workEmail || null,
            personalEmail: data.personalEmail || null,
            phone: data.phone || null,
            mobile: data.mobile || null,
            addressLine: data.addressLine || null,
            primaryBranchId: data.primaryBranchId,
            primaryDepartmentId: data.primaryDepartmentId,
            jobTitleEn: data.jobTitleEn,
            jobTitleAr: data.jobTitleAr || null,
            employmentType: data.employmentType,
            hireDate,
            contractStartDate: data.contractStartDate ? new Date(data.contractStartDate) : null,
            contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : null,
            reportingManagerId: data.reportingManagerId || null,
            status: targetStatus,
          },
        })

        // Primary branch & department assignment history rows
        await tx.employeeBranchAssignment.create({
          data: {
            companyId,
            employeeId: employee.id,
            branchId: data.primaryBranchId,
            isPrimary: true,
            effectiveFrom: hireDate,
            status: 'ACTIVE',
            assignedByUserId: ctx.userProfileId,
            reason: 'Initial hire assignment',
          },
        })

        await tx.employeeDepartmentAssignment.create({
          data: {
            companyId,
            employeeId: employee.id,
            departmentId: data.primaryDepartmentId,
            isPrimary: true,
            effectiveFrom: hireDate,
            status: 'ACTIVE',
            assignedByUserId: ctx.userProfileId,
            reason: 'Initial hire assignment',
          },
        })

        if (data.reportingManagerId) {
          await tx.employeeReportingLine.create({
            data: {
              companyId,
              employeeId: employee.id,
              managerEmployeeId: data.reportingManagerId,
              lineType: 'PRIMARY',
              effectiveFrom: hireDate,
              status: 'ACTIVE',
              assignedByUserId: ctx.userProfileId,
            },
          })
        }

        await tx.employeeEmploymentHistory.create({
          data: {
            companyId,
            employeeId: employee.id,
            eventType: 'HIRED',
            effectiveDate: hireDate,
            newBranchId: data.primaryBranchId,
            newDepartmentId: data.primaryDepartmentId,
            newJobTitle: data.jobTitleEn,
            newManagerId: data.reportingManagerId || null,
            newStatus: targetStatus,
            reason: 'Employee created',
            recordedByUserId: ctx.userProfileId,
          },
        })

        if (requireApproval) {
          await tx.approvalRequest.create({
            data: {
              companyId,
              requestType: 'EMPLOYEE_CREATION',
              entityType: 'employee',
              entityId: employee.id,
              payload: { employeeId: employee.id, employeeNumber: employee.employeeNumber, fullNameEn },
              status: 'PENDING',
              requestedByUserId: ctx.userProfileId,
            },
          })
        }

        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'employees.employee.create',
          module: 'employees',
          entityType: 'employee',
          entityId: employee.id,
          newValues: { employeeNumber: employee.employeeNumber, fullNameEn, status: targetStatus },
        })

        return employee
      },
    )
  })

export const updateEmployeeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      firstNameEn: z.string().trim().min(1).max(100),
      lastNameEn: z.string().trim().min(1).max(100),
      firstNameAr: z.string().trim().max(100).optional().nullable(),
      lastNameAr: z.string().trim().max(100).optional().nullable(),
      workEmail: z.string().trim().email().optional().nullable().or(z.literal('')),
      personalEmail: z.string().trim().email().optional().nullable().or(z.literal('')),
      phone: z.string().trim().max(40).optional().nullable(),
      mobile: z.string().trim().max(40).optional().nullable(),
      addressLine: z.string().trim().max(255).optional().nullable(),
      jobTitleEn: z.string().trim().min(2).max(140),
      jobTitleAr: z.string().trim().max(140).optional().nullable(),
      employmentType: EmploymentTypeEnum,
      contractEndDate: z.string().optional().nullable().or(z.literal('')),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('employees.employee.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const before = await tx.employee.findFirst({ where: { id: data.id, companyId } })
        if (!before) throw AppError.notFound('Employee not found.')
        const fullNameEn = `${data.firstNameEn} ${data.lastNameEn}`.trim()
        const fullNameAr =
          data.firstNameAr || data.lastNameAr
            ? `${data.firstNameAr ?? ''} ${data.lastNameAr ?? ''}`.trim()
            : null
        const updated = await tx.employee.update({
          where: { id: data.id },
          data: {
            firstNameEn: data.firstNameEn,
            lastNameEn: data.lastNameEn,
            fullNameEn,
            firstNameAr: data.firstNameAr || null,
            lastNameAr: data.lastNameAr || null,
            fullNameAr,
            workEmail: data.workEmail || null,
            personalEmail: data.personalEmail || null,
            phone: data.phone ?? null,
            mobile: data.mobile ?? null,
            addressLine: data.addressLine ?? null,
            jobTitleEn: data.jobTitleEn,
            jobTitleAr: data.jobTitleAr ?? null,
            employmentType: data.employmentType,
            contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : null,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'employees.employee.update',
          module: 'employees',
          entityType: 'employee',
          entityId: updated.id,
          previousValues: { jobTitleEn: before.jobTitleEn, employmentType: before.employmentType },
          newValues: { jobTitleEn: updated.jobTitleEn, employmentType: updated.employmentType },
        })
        return updated
      },
    )
  })

/**
 * Workflow C: Transfer / Promote employee with atomic history, closing old
 * primary assignments, opening new ones, manager notification, and optional approval gate.
 */
export const transferEmployeeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      employeeId: UuidSchema,
      newBranchId: UuidSchema,
      newDepartmentId: UuidSchema,
      newJobTitleEn: z.string().trim().min(2).max(140).optional(),
      newManagerId: UuidSchema.optional().nullable().or(z.literal('')),
      effectiveDate: z.string().min(10),
      eventType: z.enum(['TRANSFERRED', 'PROMOTED']).default('TRANSFERRED'),
      reason: z.string().trim().min(2).max(500),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('employees.employee.transfer')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const emp = await tx.employee.findFirst({ where: { id: data.employeeId, companyId } })
        if (!emp) throw AppError.notFound('Employee not found.')
        if (emp.status === 'TERMINATED' || emp.status === 'ARCHIVED') {
          throw AppError.domain('EMPLOYEE_INACTIVE', 'Cannot transfer a terminated or archived employee.')
        }

        const settings = await tx.companySettings.findUnique({ where: { companyId } })
        if (settings?.requireTransferApproval) {
          const approval = await tx.approvalRequest.create({
            data: {
              companyId,
              requestType: 'EMPLOYEE_TRANSFER',
              entityType: 'employee',
              entityId: emp.id,
              payload: data,
              status: 'PENDING',
              requestedByUserId: ctx.userProfileId,
            },
          })
          return { pendingApproval: true, approvalId: approval.id }
        }

        const effectiveDate = new Date(data.effectiveDate)

        // Close previous primary branch/dept assignments
        if (emp.primaryBranchId !== data.newBranchId) {
          await tx.employeeBranchAssignment.updateMany({
            where: { companyId, employeeId: emp.id, isPrimary: true, status: 'ACTIVE' },
            data: { isPrimary: false, status: 'ENDED', effectiveTo: effectiveDate },
          })
          await tx.employeeBranchAssignment.create({
            data: {
              companyId,
              employeeId: emp.id,
              branchId: data.newBranchId,
              isPrimary: true,
              effectiveFrom: effectiveDate,
              status: 'ACTIVE',
              assignedByUserId: ctx.userProfileId,
              reason: data.reason,
            },
          })
        }

        if (emp.primaryDepartmentId !== data.newDepartmentId) {
          await tx.employeeDepartmentAssignment.updateMany({
            where: { companyId, employeeId: emp.id, isPrimary: true, status: 'ACTIVE' },
            data: { isPrimary: false, status: 'ENDED', effectiveTo: effectiveDate },
          })
          await tx.employeeDepartmentAssignment.create({
            data: {
              companyId,
              employeeId: emp.id,
              departmentId: data.newDepartmentId,
              isPrimary: true,
              effectiveFrom: effectiveDate,
              status: 'ACTIVE',
              assignedByUserId: ctx.userProfileId,
              reason: data.reason,
            },
          })
        }

        await tx.employee.update({
          where: { id: emp.id },
          data: {
            primaryBranchId: data.newBranchId,
            primaryDepartmentId: data.newDepartmentId,
            jobTitleEn: data.newJobTitleEn || emp.jobTitleEn,
            reportingManagerId: data.newManagerId === undefined ? emp.reportingManagerId : (data.newManagerId || null),
          },
        })

        await tx.employeeEmploymentHistory.create({
          data: {
            companyId,
            employeeId: emp.id,
            eventType: data.eventType,
            effectiveDate,
            previousBranchId: emp.primaryBranchId,
            newBranchId: data.newBranchId,
            previousDepartmentId: emp.primaryDepartmentId,
            newDepartmentId: data.newDepartmentId,
            previousJobTitle: emp.jobTitleEn,
            newJobTitle: data.newJobTitleEn || emp.jobTitleEn,
            previousManagerId: emp.reportingManagerId,
            newManagerId: data.newManagerId || null,
            previousStatus: emp.status,
            newStatus: emp.status,
            reason: data.reason,
            recordedByUserId: ctx.userProfileId,
          },
        })

        // Notify linked user if any
        const linkedUser = await tx.employeeUserLink.findFirst({
          where: { companyId, employeeId: emp.id, isActive: true },
        })
        if (linkedUser) {
          await tx.notification.create({
            data: {
              companyId,
              recipientUserProfileId: linkedUser.userProfileId,
              category: 'employee_transfer',
              titleEn: 'Transfer / Promotion Recorded',
              titleAr: 'تم تسجيل قرار نقل / ترقية',
              bodyEn: `Your assignment has been updated effective ${data.effectiveDate}: ${data.reason}`,
              bodyAr: `تم تحديث تعيينك اعتباراً من ${data.effectiveDate}: ${data.reason}`,
              actionUrl: `/admin/employees/${emp.id}`,
            },
          })
          invalidateUserAuthzCache(linkedUser.userProfileId)
        }

        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'employees.employee.transfer',
          module: 'employees',
          entityType: 'employee',
          entityId: emp.id,
          previousValues: { primaryBranchId: emp.primaryBranchId, primaryDepartmentId: emp.primaryDepartmentId },
          newValues: { primaryBranchId: data.newBranchId, primaryDepartmentId: data.newDepartmentId },
          reason: data.reason,
        })

        return { pendingApproval: false, employeeId: emp.id }
      },
    )
  })

export const changeEmployeeStatusFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      employeeId: UuidSchema,
      status: EmployeeStatusEnum,
      reason: z.string().trim().min(2).max(500),
    }),
  )
  .handler(async ({ data }) => {
    const neededPerm = data.status === 'TERMINATED' ? 'employees.employee.terminate' : 'employees.employee.deactivate'
    const ctx = await requirePermission(neededPerm)
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const emp = await tx.employee.findFirst({ where: { id: data.employeeId, companyId } })
        if (!emp) throw AppError.notFound('Employee not found.')

        await tx.employee.update({
          where: { id: emp.id },
          data: {
            status: data.status,
            terminationDate: data.status === 'TERMINATED' ? new Date() : emp.terminationDate,
            terminationReason: data.status === 'TERMINATED' ? data.reason : emp.terminationReason,
          },
        })

        const eventType =
          data.status === 'TERMINATED'
            ? 'TERMINATED'
            : data.status === 'SUSPENDED'
              ? 'SUSPENDED'
              : data.status === 'ON_LEAVE'
                ? 'ON_LEAVE'
                : data.status === 'ACTIVE'
                  ? 'REINSTATED'
                  : 'UPDATED'

        await tx.employeeEmploymentHistory.create({
          data: {
            companyId,
            employeeId: emp.id,
            eventType,
            effectiveDate: new Date(),
            previousStatus: emp.status,
            newStatus: data.status,
            reason: data.reason,
            recordedByUserId: ctx.userProfileId,
          },
        })

        // Immediately invalidate linked user access cache
        const link = await tx.employeeUserLink.findFirst({
          where: { companyId, employeeId: emp.id, isActive: true },
        })
        if (link) {
          invalidateUserAuthzCache(link.userProfileId)
        }

        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: neededPerm,
          module: 'employees',
          entityType: 'employee',
          entityId: emp.id,
          previousValues: { status: emp.status },
          newValues: { status: data.status },
          reason: data.reason,
        })

        return { ok: true as const }
      },
    )
  })

export const listApprovalsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('approvals.request.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) =>
        tx.approvalRequest.findMany({
          where: { companyId, ...(data?.status ? { status: data.status } : {}) },
          include: {
            requestedBy: { select: { email: true, displayName: true } },
            reviewedBy: { select: { email: true, displayName: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        }),
    )
  })

export const reviewApprovalFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      decision: z.enum(['APPROVED', 'REJECTED']),
      comment: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const perm = data.decision === 'APPROVED' ? 'approvals.request.approve' : 'approvals.request.reject'
    const ctx = await requirePermission(perm)
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const req = await tx.approvalRequest.findFirst({ where: { id: data.id, companyId } })
        if (!req || req.status !== 'PENDING') throw AppError.conflict('Approval request is not pending.')

        await tx.approvalRequest.update({
          where: { id: req.id },
          data: {
            status: data.decision,
            reviewedByUserId: ctx.userProfileId,
            reviewComment: data.comment ?? null,
            reviewedAt: new Date(),
          },
        })

        if (data.decision === 'APPROVED' && req.requestType === 'EMPLOYEE_CREATION' && req.entityId) {
          await tx.employee.update({ where: { id: req.entityId }, data: { status: 'ACTIVE' } })
          await tx.employeeEmploymentHistory.create({
            data: {
              companyId,
              employeeId: req.entityId,
              eventType: 'ACTIVATED',
              effectiveDate: new Date(),
              previousStatus: 'PENDING_APPROVAL',
              newStatus: 'ACTIVE',
              reason: data.comment ?? 'Approval request approved',
              recordedByUserId: ctx.userProfileId,
              approvalRequestId: req.id,
            },
          })
        } else if (req.entityId && req.requestType === 'PROPERTY_REGISTRATION') {
          await tx.property.update({
            where: { id: req.entityId },
            data: {
              lifecycleStatus: data.decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED',
              approvalStatus: data.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
              approvedByUserId: ctx.userProfileId,
              approvedAt: new Date(),
              rejectionReason: data.decision === 'REJECTED' ? (data.comment ?? null) : null,
            },
          })
          await tx.propertyStatusHistory.create({
            data: {
              companyId,
              propertyId: req.entityId,
              previousLifecycleStatus: 'PENDING_APPROVAL',
              newLifecycleStatus: data.decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED',
              previousApprovalStatus: 'PENDING_APPROVAL',
              newApprovalStatus: data.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
              reason: data.comment ?? `Central approval ${data.decision.toLowerCase()}`,
              changedByUserId: ctx.userProfileId,
            },
          })
        } else if (req.entityId && req.requestType === 'PROPERTY_DOCUMENT') {
          await tx.propertyDocument.update({
            where: { id: req.entityId },
            data: {
              approvalStatus: data.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
              approvedByUserId: ctx.userProfileId,
              approvedAt: new Date(),
              rejectionReason: data.decision === 'REJECTED' ? (data.comment ?? null) : null,
            },
          })
        } else if (req.entityId && req.requestType === 'PROPERTY_MEDIA') {
          await tx.propertyMedia.update({
            where: { id: req.entityId },
            data: {
              approvalStatus: data.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
              approvedByUserId: ctx.userProfileId,
              approvedAt: new Date(),
              ...(data.decision === 'REJECTED' ? { isPublished: false, rejectionReason: data.comment ?? null } : {}),
            },
          })
        } else if (req.entityId && req.requestType === 'PROPERTY_VALUATION') {
          await tx.propertyValuation.update({
            where: { id: req.entityId },
            data: {
              approvalStatus: data.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
              approvedByUserId: ctx.userProfileId,
              approvedAt: new Date(),
              rejectionReason: data.decision === 'REJECTED' ? (data.comment ?? null) : null,
            },
          })
        } else if (req.entityId && req.requestType === 'MANAGEMENT_AGREEMENT') {
          await tx.managementAgreement.update({
            where: { id: req.entityId },
            data: {
              status: data.decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED',
              approvalStatus: data.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
              approvedByUserId: ctx.userProfileId,
              approvedAt: new Date(),
              rejectionReason: data.decision === 'REJECTED' ? (data.comment ?? null) : null,
            },
          })
        }

        await tx.notification.create({
          data: {
            companyId,
            recipientUserProfileId: req.requestedByUserId,
            category: 'approval_decision',
            titleEn: `Approval ${data.decision.toLowerCase()}`,
            titleAr: data.decision === 'APPROVED' ? 'تم اعتماد الطلب' : 'تم رفض الطلب',
            bodyEn: data.comment ?? `Request ${req.requestType} was ${data.decision.toLowerCase()}.`,
            bodyAr: data.comment ?? `تمت معالجة الطلب: ${data.decision}`,
            actionUrl: '/admin/approvals',
          },
        })

        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: perm,
          module: 'approvals',
          entityType: 'approval_request',
          entityId: req.id,
          newValues: { status: data.decision },
          reason: data.comment,
        })
        return { ok: true as const }
      },
    )
  })

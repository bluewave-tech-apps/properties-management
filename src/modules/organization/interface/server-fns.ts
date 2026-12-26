import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  requireAuthenticatedContext,
  requireCompanyContext,
  requirePermission,
} from '@/core/auth/supabase-server'
import { getPrisma } from '@/core/db/prisma'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError, normalizePageRequest, pageOffset, toPage } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { COMPANY_ROLE_TEMPLATE_DEFS } from '@/modules/rbac/domain/role-templates'

const UuidSchema = z.string().uuid()

const CompanyTypeEnum = z.enum([
  'BROKERAGE',
  'PROPERTY_MANAGEMENT',
  'DEVELOPMENT',
  'HOLDING',
  'INVESTMENT',
  'MIXED',
])
const CompanyStatusEnum = z.enum(['DRAFT', 'ACTIVE', 'SUSPENDED', 'ARCHIVED'])
const BranchTypeEnum = z.enum(['HEAD_OFFICE', 'REGIONAL', 'SALES', 'OPERATIONS', 'VIRTUAL'])
const BranchStatusEnum = z.enum(['ACTIVE', 'INACTIVE', 'CLOSED'])
const DepartmentStatusEnum = z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED'])
const TeamStatusEnum = z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED'])

// ---------------------------------------------------------------------------
// Reference Lookups
// ---------------------------------------------------------------------------

export const getLookupsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requireAuthenticatedContext()
  return withRlsContext(
    {
      userProfileId: ctx.userProfileId,
      companyId: ctx.activeCompanyId,
      isPlatformAdmin: ctx.isPlatformAdmin,
    },
    async (tx) => {
      const [countries, currencies, timezones, cities] = await Promise.all([
        tx.country.findMany({ where: { isActive: true }, orderBy: { nameEn: 'asc' } }),
        tx.currency.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
        tx.timezone.findMany({ where: { isActive: true }, orderBy: { utcOffsetMinutes: 'asc' } }),
        tx.city.findMany({ where: { isActive: true }, orderBy: { nameEn: 'asc' } }),
      ])
      return { countries, currencies, timezones, cities }
    },
  )
})

// ---------------------------------------------------------------------------
// Organization Dashboard
// ---------------------------------------------------------------------------

export const getOrgDashboardFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requireAuthenticatedContext()
  return withRlsContext(
    {
      userProfileId: ctx.userProfileId,
      companyId: ctx.activeCompanyId,
      isPlatformAdmin: ctx.isPlatformAdmin,
    },
    async (tx) => {
      const companyFilter = ctx.activeCompanyId ? { companyId: ctx.activeCompanyId } : {}
      const [
        companiesCount,
        branchesCount,
        departmentsCount,
        teamsCount,
        employeesActiveCount,
        employeesTotalCount,
        pendingApprovalsCount,
        pendingInvitesCount,
        recentAudit,
      ] = await Promise.all([
        tx.company.count({ where: { status: { not: 'ARCHIVED' } } }),
        ctx.activeCompanyId ? tx.branch.count({ where: { ...companyFilter, status: 'ACTIVE' } }) : 0,
        ctx.activeCompanyId ? tx.department.count({ where: { ...companyFilter, status: 'ACTIVE' } }) : 0,
        ctx.activeCompanyId ? tx.team.count({ where: { ...companyFilter, status: 'ACTIVE' } }) : 0,
        ctx.activeCompanyId ? tx.employee.count({ where: { ...companyFilter, status: 'ACTIVE' } }) : 0,
        ctx.activeCompanyId ? tx.employee.count({ where: companyFilter }) : 0,
        ctx.activeCompanyId ? tx.approvalRequest.count({ where: { ...companyFilter, status: 'PENDING' } }) : 0,
        tx.userInvitation.count({ where: { ...(ctx.isPlatformAdmin ? {} : companyFilter), status: 'PENDING' } }),
        tx.auditLog.findMany({
          where: ctx.isPlatformAdmin ? {} : companyFilter,
          orderBy: { createdAt: 'desc' },
          take: 8,
        }),
      ])

      return {
        companiesCount,
        branchesCount,
        departmentsCount,
        teamsCount,
        employeesActiveCount,
        employeesTotalCount,
        pendingApprovalsCount,
        pendingInvitesCount,
        recentAudit: recentAudit.map((a) => ({
          id: a.id,
          action: a.action,
          actorEmail: a.actorEmail,
          entityType: a.entityType,
          createdAt: a.createdAt.toISOString(),
        })),
      }
    },
  )
})

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

export const listCompaniesFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      q: z.string().optional(),
      status: CompanyStatusEnum.optional(),
      page: z.number().int().min(1).optional(),
      pageSize: z.number().int().min(1).max(100).optional(),
    }).optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.company.view')
    const req = normalizePageRequest({ page: data?.page, pageSize: data?.pageSize ?? 20 })
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const where = {
          ...(data?.status ? { status: data.status } : {}),
          ...(data?.q
            ? {
                OR: [
                  { code: { contains: data.q, mode: 'insensitive' as const } },
                  { legalNameEn: { contains: data.q, mode: 'insensitive' as const } },
                  { legalNameAr: { contains: data.q, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        }
        const [rows, total] = await Promise.all([
          tx.company.findMany({
            where,
            include: {
              country: { select: { nameEn: true, nameAr: true, iso2: true } },
              currency: { select: { code: true, symbol: true } },
              timezone: { select: { ianaName: true } },
              _count: { select: { branches: true, departments: true, employees: true } },
            },
            orderBy: { createdAt: 'desc' },
            skip: pageOffset(req),
            take: req.pageSize,
          }),
          tx.company.count({ where }),
        ])
        return toPage(rows, total, req)
      },
    )
  })

export const getCompanyFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.company.view')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const row = await tx.company.findUnique({
          where: { id: data.id },
          include: {
            settings: true,
            country: true,
            city: true,
            currency: true,
            timezone: true,
            branches: { orderBy: [{ isHeadOffice: 'desc' }, { nameEn: 'asc' }] },
            _count: { select: { branches: true, departments: true, employees: true, teams: true } },
          },
        })
        if (!row) throw AppError.notFound('Company not found.')
        return {
          ...row,
          settings: row.settings
            ? {
                ...row.settings,
                unitAreaTolerancePercent: Number(row.settings.unitAreaTolerancePercent),
                payoutDualApprovalThreshold: Number(row.settings.payoutDualApprovalThreshold),
              }
            : null,
        }
      },
    )
  })

export const CreateCompanySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code must contain only letters, numbers, hyphens, or underscores')
    .transform((v) => v.toUpperCase()),
  legalNameEn: z.string().trim().min(2).max(200),
  legalNameAr: z.string().trim().min(2).max(200),
  tradeNameEn: z.string().trim().max(200).optional().or(z.literal('')),
  tradeNameAr: z.string().trim().max(200).optional().or(z.literal('')),
  companyType: CompanyTypeEnum.default('PROPERTY_MANAGEMENT'),
  taxRegistrationNo: z.string().trim().max(80).optional().or(z.literal('')),
  commercialRegistrationNo: z.string().trim().max(80).optional().or(z.literal('')),
  countryId: UuidSchema,
  cityId: UuidSchema.optional().or(z.literal('')),
  addressLine1: z.string().trim().max(255).optional().or(z.literal('')),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  website: z.string().trim().max(255).optional().or(z.literal('')),
  currencyId: UuidSchema,
  timezoneId: UuidSchema,
  subscriptionRef: z.string().trim().max(120).optional().or(z.literal('')),
  createHeadOffice: z.boolean().default(true),
  headOfficeNameEn: z.string().trim().max(160).optional(),
  headOfficeNameAr: z.string().trim().max(160).optional(),
  headOfficeCode: z.string().trim().max(40).optional(),
  activateImmediately: z.boolean().default(true),
})

export const createCompanyFn = createServerFn({ method: 'POST' })
  .validator(CreateCompanySchema)
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.company.create')
    const prisma = getPrisma()

    const existing = await prisma.company.findUnique({ where: { code: data.code }, select: { id: true } })
    if (existing) {
      throw AppError.domain('COMPANY_CODE_ALREADY_EXISTS', `Company code "${data.code}" already exists.`)
    }

    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const company = await tx.company.create({
          data: {
            code: data.code,
            legalNameEn: data.legalNameEn,
            legalNameAr: data.legalNameAr,
            tradeNameEn: data.tradeNameEn || null,
            tradeNameAr: data.tradeNameAr || null,
            companyType: data.companyType,
            taxRegistrationNo: data.taxRegistrationNo || null,
            commercialRegistrationNo: data.commercialRegistrationNo || null,
            countryId: data.countryId,
            cityId: data.cityId || null,
            addressLine1: data.addressLine1 || null,
            email: data.email || null,
            phone: data.phone || null,
            website: data.website || null,
            currencyId: data.currencyId,
            timezoneId: data.timezoneId,
            subscriptionRef: data.subscriptionRef || null,
            status: data.activateImmediately ? 'ACTIVE' : 'DRAFT',
          },
        })

        await tx.companySettings.create({
          data: { companyId: company.id },
        })

        if (data.createHeadOffice) {
          await tx.branch.create({
            data: {
              companyId: company.id,
              code: (data.headOfficeCode || 'HQ').toUpperCase(),
              nameEn: data.headOfficeNameEn || `${data.legalNameEn} Head Office`,
              nameAr: data.headOfficeNameAr || `المقر الرئيسي - ${data.legalNameAr}`,
              branchType: 'HEAD_OFFICE',
              isHeadOffice: true,
              countryId: data.countryId,
              cityId: data.cityId || null,
              addressLine1: data.addressLine1 || null,
              email: data.email || null,
              phone: data.phone || null,
              status: 'ACTIVE',
            },
          })
        }

        // Seed company role templates inside the same transaction
        const perms = await tx.permission.findMany({ select: { id: true, code: true } })
        const permByCode = new Map(perms.map((p) => [p.code, p.id]))
        for (const tpl of COMPANY_ROLE_TEMPLATE_DEFS) {
          const role = await tx.role.create({
            data: {
              scopeType: 'COMPANY',
              companyId: company.id,
              code: tpl.code,
              nameEn: tpl.nameEn,
              nameAr: tpl.nameAr,
              description: tpl.description,
              isSystemTemplate: true,
              hierarchyRank: tpl.hierarchyRank,
            },
          })
          const rpData = tpl.permissions
            .map((code) => permByCode.get(code))
            .filter((id): id is string => Boolean(id))
            .map((permissionId) => ({
              roleId: role.id,
              permissionId,
              grantedByUserId: ctx.userProfileId,
            }))
          if (rpData.length > 0) {
            await tx.rolePermission.createMany({ data: rpData, skipDuplicates: true })
          }
        }

        await recordAuditEvent(tx, {
          companyId: company.id,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.company.create',
          module: 'organization',
          entityType: 'company',
          entityId: company.id,
          newValues: { code: company.code, legalNameEn: company.legalNameEn, status: company.status },
        })

        return company
      },
      prisma,
    )
  })

export const updateCompanyFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      legalNameEn: z.string().trim().min(2).max(200),
      legalNameAr: z.string().trim().min(2).max(200),
      tradeNameEn: z.string().trim().max(200).optional().nullable(),
      tradeNameAr: z.string().trim().max(200).optional().nullable(),
      companyType: CompanyTypeEnum,
      taxRegistrationNo: z.string().trim().max(80).optional().nullable(),
      commercialRegistrationNo: z.string().trim().max(80).optional().nullable(),
      countryId: UuidSchema,
      cityId: UuidSchema.optional().nullable(),
      addressLine1: z.string().trim().max(255).optional().nullable(),
      email: z.string().trim().email().optional().nullable().or(z.literal('')),
      phone: z.string().trim().max(40).optional().nullable(),
      website: z.string().trim().max(255).optional().nullable(),
      currencyId: UuidSchema,
      timezoneId: UuidSchema,
      subscriptionRef: z.string().trim().max(120).optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.company.update')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const before = await tx.company.findUnique({ where: { id: data.id } })
        if (!before) throw AppError.notFound('Company not found.')

        const updated = await tx.company.update({
          where: { id: data.id },
          data: {
            legalNameEn: data.legalNameEn,
            legalNameAr: data.legalNameAr,
            tradeNameEn: data.tradeNameEn ?? null,
            tradeNameAr: data.tradeNameAr ?? null,
            companyType: data.companyType,
            taxRegistrationNo: data.taxRegistrationNo ?? null,
            commercialRegistrationNo: data.commercialRegistrationNo ?? null,
            countryId: data.countryId,
            cityId: data.cityId ?? null,
            addressLine1: data.addressLine1 ?? null,
            email: data.email || null,
            phone: data.phone ?? null,
            website: data.website ?? null,
            currencyId: data.currencyId,
            timezoneId: data.timezoneId,
            subscriptionRef: data.subscriptionRef ?? null,
          },
        })

        await recordAuditEvent(tx, {
          companyId: updated.id,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.company.update',
          module: 'organization',
          entityType: 'company',
          entityId: updated.id,
          previousValues: { legalNameEn: before.legalNameEn, currencyId: before.currencyId, timezoneId: before.timezoneId },
          newValues: { legalNameEn: updated.legalNameEn, currencyId: updated.currencyId, timezoneId: updated.timezoneId },
        })
        return updated
      },
    )
  })

export const updateCompanySettingsFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      companyId: UuidSchema,
      allowMultipleHeadOffices: z.boolean(),
      requireEmployeeApproval: z.boolean(),
      requireTransferApproval: z.boolean(),
      autoRevokeAccessOnTermination: z.boolean(),
      defaultInvitationExpiryHours: z.number().int().min(1).max(720),
      defaultLocale: z.enum(['EN', 'AR']),
      fiscalYearStartMonth: z.number().int().min(1).max(12),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.company.settings')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const { companyId, ...settings } = data
        const row = await tx.companySettings.upsert({
          where: { companyId },
          update: settings,
          create: { companyId, ...settings },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.company.settings',
          module: 'organization',
          entityType: 'company_settings',
          entityId: row.id,
          newValues: settings,
        })
        return {
          ...row,
          unitAreaTolerancePercent: Number(row.unitAreaTolerancePercent),
          payoutDualApprovalThreshold: Number(row.payoutDualApprovalThreshold),
        }
      },
    )
  })

export const changeCompanyStatusFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      status: CompanyStatusEnum,
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.company.deactivate')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const before = await tx.company.findUnique({ where: { id: data.id } })
        if (!before) throw AppError.notFound('Company not found.')
        const updated = await tx.company.update({
          where: { id: data.id },
          data: {
            status: data.status,
            suspendedAt: data.status === 'SUSPENDED' ? new Date() : null,
            suspendedReason: data.status === 'SUSPENDED' ? (data.reason ?? null) : null,
          },
        })
        await recordAuditEvent(tx, {
          companyId: updated.id,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.company.deactivate',
          module: 'organization',
          entityType: 'company',
          entityId: updated.id,
          previousValues: { status: before.status },
          newValues: { status: updated.status },
          reason: data.reason,
        })
        return updated
      },
    )
  })

// ---------------------------------------------------------------------------
// Branches
// ---------------------------------------------------------------------------

export const listBranchesFn = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().optional(), status: BranchStatusEnum.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.branch.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) =>
        tx.branch.findMany({
          where: {
            companyId,
            ...(data?.status ? { status: data.status } : {}),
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
            country: { select: { nameEn: true, nameAr: true } },
            city: { select: { nameEn: true, nameAr: true } },
            manager: { select: { id: true, fullNameEn: true, fullNameAr: true, employeeNumber: true } },
            _count: { select: { primaryEmployees: true, departments: true } },
          },
          orderBy: [{ isHeadOffice: 'desc' }, { nameEn: 'asc' }],
        }),
    )
  })

export const getBranchFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.branch.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const row = await tx.branch.findFirst({
          where: { id: data.id, companyId },
          include: {
            country: true,
            city: true,
            manager: { select: { id: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true, jobTitleAr: true } },
            departments: { select: { id: true, code: true, nameEn: true, nameAr: true, status: true } },
            primaryEmployees: {
              select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true, jobTitleAr: true, status: true },
              orderBy: { fullNameEn: 'asc' },
            },
          },
        })
        if (!row) throw AppError.notFound('Branch not found.')
        return row
      },
    )
  })

export const createBranchFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      code: z.string().trim().min(1).max(40).transform((v) => v.toUpperCase()),
      nameEn: z.string().trim().min(2).max(160),
      nameAr: z.string().trim().min(2).max(160),
      branchType: BranchTypeEnum.default('REGIONAL'),
      isHeadOffice: z.boolean().default(false),
      countryId: UuidSchema,
      cityId: UuidSchema.optional().or(z.literal('')),
      addressLine1: z.string().trim().max(255).optional().or(z.literal('')),
      email: z.string().trim().email().optional().or(z.literal('')),
      phone: z.string().trim().max(40).optional().or(z.literal('')),
      managerEmployeeId: UuidSchema.optional().or(z.literal('')),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.branch.create')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const dup = await tx.branch.findFirst({ where: { companyId, code: data.code } })
        if (dup) throw AppError.domain('BRANCH_CODE_ALREADY_EXISTS', `Branch code "${data.code}" exists.`)

        const created = await tx.branch.create({
          data: {
            companyId,
            code: data.code,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            branchType: data.branchType,
            isHeadOffice: data.isHeadOffice,
            countryId: data.countryId,
            cityId: data.cityId || null,
            addressLine1: data.addressLine1 || null,
            email: data.email || null,
            phone: data.phone || null,
            managerEmployeeId: data.managerEmployeeId || null,
            status: 'ACTIVE',
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.branch.create',
          module: 'organization',
          entityType: 'branch',
          entityId: created.id,
          newValues: { code: created.code, nameEn: created.nameEn, isHeadOffice: created.isHeadOffice },
        })
        return created
      },
    )
  })

export const updateBranchFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      nameEn: z.string().trim().min(2).max(160),
      nameAr: z.string().trim().min(2).max(160),
      branchType: BranchTypeEnum,
      isHeadOffice: z.boolean(),
      countryId: UuidSchema,
      cityId: UuidSchema.optional().nullable().or(z.literal('')),
      addressLine1: z.string().trim().max(255).optional().nullable(),
      email: z.string().trim().email().optional().nullable().or(z.literal('')),
      phone: z.string().trim().max(40).optional().nullable(),
      managerEmployeeId: UuidSchema.optional().nullable().or(z.literal('')),
      status: BranchStatusEnum,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.branch.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const before = await tx.branch.findFirst({ where: { id: data.id, companyId } })
        if (!before) throw AppError.notFound('Branch not found.')
        const updated = await tx.branch.update({
          where: { id: data.id },
          data: {
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            branchType: data.branchType,
            isHeadOffice: data.isHeadOffice,
            countryId: data.countryId,
            cityId: data.cityId || null,
            addressLine1: data.addressLine1 ?? null,
            email: data.email || null,
            phone: data.phone ?? null,
            managerEmployeeId: data.managerEmployeeId || null,
            status: data.status,
            closedOn: data.status === 'CLOSED' ? new Date() : null,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.branch.update',
          module: 'organization',
          entityType: 'branch',
          entityId: updated.id,
          previousValues: { status: before.status, isHeadOffice: before.isHeadOffice },
          newValues: { status: updated.status, isHeadOffice: updated.isHeadOffice },
        })
        return updated
      },
    )
  })

// ---------------------------------------------------------------------------
// Departments & Org Chart
// ---------------------------------------------------------------------------

export const listDepartmentsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().optional(), status: DepartmentStatusEnum.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.department.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) =>
        tx.department.findMany({
          where: {
            companyId,
            ...(data?.status ? { status: data.status } : {}),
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
            branch: { select: { id: true, nameEn: true, nameAr: true } },
            parent: { select: { id: true, nameEn: true, nameAr: true } },
            manager: { select: { id: true, fullNameEn: true, fullNameAr: true } },
            _count: { select: { primaryEmployees: true, children: true } },
          },
          orderBy: [{ depth: 'asc' }, { nameEn: 'asc' }],
        }),
    )
  })

export const getDepartmentFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.department.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const row = await tx.department.findFirst({
          where: { id: data.id, companyId },
          include: {
            branch: true,
            parent: true,
            children: true,
            manager: { select: { id: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true } },
            primaryEmployees: {
              select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true, status: true },
              orderBy: { fullNameEn: 'asc' },
            },
          },
        })
        if (!row) throw AppError.notFound('Department not found.')
        return row
      },
    )
  })

export const createDepartmentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      code: z.string().trim().min(1).max(40).transform((v) => v.toUpperCase()),
      nameEn: z.string().trim().min(2).max(160),
      nameAr: z.string().trim().min(2).max(160),
      description: z.string().trim().max(500).optional().or(z.literal('')),
      parentDepartmentId: UuidSchema.optional().or(z.literal('')),
      branchId: UuidSchema.optional().or(z.literal('')),
      managerEmployeeId: UuidSchema.optional().or(z.literal('')),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.department.create')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const dup = await tx.department.findFirst({ where: { companyId, code: data.code } })
        if (dup) throw AppError.domain('DEPARTMENT_CODE_ALREADY_EXISTS', `Department code "${data.code}" exists.`)

        const created = await tx.department.create({
          data: {
            companyId,
            code: data.code,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            description: data.description || null,
            parentDepartmentId: data.parentDepartmentId || null,
            branchId: data.branchId || null,
            managerEmployeeId: data.managerEmployeeId || null,
            status: 'ACTIVE',
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.department.create',
          module: 'organization',
          entityType: 'department',
          entityId: created.id,
          newValues: { code: created.code, nameEn: created.nameEn, parentDepartmentId: created.parentDepartmentId },
        })
        return created
      },
    )
  })

export const updateDepartmentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      nameEn: z.string().trim().min(2).max(160),
      nameAr: z.string().trim().min(2).max(160),
      description: z.string().trim().max(500).optional().nullable(),
      parentDepartmentId: UuidSchema.optional().nullable().or(z.literal('')),
      branchId: UuidSchema.optional().nullable().or(z.literal('')),
      managerEmployeeId: UuidSchema.optional().nullable().or(z.literal('')),
      status: DepartmentStatusEnum,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.department.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const before = await tx.department.findFirst({ where: { id: data.id, companyId } })
        if (!before) throw AppError.notFound('Department not found.')

        if (data.status !== 'ACTIVE') {
          const activeEmps = await tx.employee.count({
            where: { companyId, primaryDepartmentId: data.id, status: 'ACTIVE' },
          })
          if (activeEmps > 0) {
            throw AppError.domain(
              'ACTIVE_EMPLOYEE_DEPENDENCY',
              `Cannot deactivate department while ${activeEmps} active employee(s) are assigned to it.`,
            )
          }
        }

        const updated = await tx.department.update({
          where: { id: data.id },
          data: {
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            description: data.description ?? null,
            parentDepartmentId: data.parentDepartmentId || null,
            branchId: data.branchId || null,
            managerEmployeeId: data.managerEmployeeId || null,
            status: data.status,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.department.update',
          module: 'organization',
          entityType: 'department',
          entityId: updated.id,
          previousValues: { parentDepartmentId: before.parentDepartmentId, status: before.status },
          newValues: { parentDepartmentId: updated.parentDepartmentId, status: updated.status },
        })
        return updated
      },
    )
  })

export const getOrgChartFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('organization.orgchart.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(
    { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
    async (tx) => {
      const [company, branches, departments, teams] = await Promise.all([
        tx.company.findUnique({ where: { id: companyId }, select: { id: true, code: true, legalNameEn: true, legalNameAr: true } }),
        tx.branch.findMany({ where: { companyId, status: 'ACTIVE' }, select: { id: true, code: true, nameEn: true, nameAr: true, isHeadOffice: true, _count: { select: { primaryEmployees: true } } } }),
        tx.department.findMany({
          where: { companyId, status: 'ACTIVE' },
          include: {
            manager: { select: { id: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true } },
            _count: { select: { primaryEmployees: true } },
          },
          orderBy: [{ depth: 'asc' }, { nameEn: 'asc' }],
        }),
        tx.team.findMany({
          where: { companyId, status: 'ACTIVE' },
          include: {
            leader: { select: { id: true, fullNameEn: true, fullNameAr: true } },
            _count: { select: { members: { where: { status: 'ACTIVE' } } } },
          },
        }),
      ])
      return { company, branches, departments, teams }
    },
  )
})

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

export const listTeamsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().optional(), status: TeamStatusEnum.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.team.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) =>
        tx.team.findMany({
          where: {
            companyId,
            ...(data?.status ? { status: data.status } : {}),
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
            leader: { select: { id: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true } },
            _count: { select: { members: { where: { status: 'ACTIVE' } } } },
          },
          orderBy: { nameEn: 'asc' },
        }),
    )
  })

export const getTeamFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.team.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const row = await tx.team.findFirst({
          where: { id: data.id, companyId },
          include: {
            leader: { select: { id: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true } },
            members: {
              include: {
                employee: {
                  select: {
                    id: true,
                    employeeNumber: true,
                    fullNameEn: true,
                    fullNameAr: true,
                    jobTitleEn: true,
                    jobTitleAr: true,
                    status: true,
                    primaryBranch: { select: { nameEn: true, nameAr: true } },
                    primaryDepartment: { select: { nameEn: true, nameAr: true } },
                  },
                },
              },
              orderBy: [{ status: 'asc' }, { effectiveFrom: 'desc' }],
            },
          },
        })
        if (!row) throw AppError.notFound('Team not found.')
        return row
      },
    )
  })

export const createTeamFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      code: z.string().trim().min(1).max(40).transform((v) => v.toUpperCase()),
      nameEn: z.string().trim().min(2).max(160),
      nameAr: z.string().trim().min(2).max(160),
      description: z.string().trim().max(500).optional().or(z.literal('')),
      leaderEmployeeId: UuidSchema.optional().or(z.literal('')),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.team.create')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const dup = await tx.team.findFirst({ where: { companyId, code: data.code } })
        if (dup) throw AppError.domain('TEAM_CODE_ALREADY_EXISTS', `Team code "${data.code}" exists.`)
        if (data.leaderEmployeeId) {
          const emp = await tx.employee.findFirst({ where: { id: data.leaderEmployeeId, companyId } })
          if (!emp || emp.status !== 'ACTIVE') {
            throw AppError.domain('EMPLOYEE_INACTIVE', 'Team leader must be an active employee of this company.')
          }
        }
        const created = await tx.team.create({
          data: {
            companyId,
            code: data.code,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            description: data.description || null,
            leaderEmployeeId: data.leaderEmployeeId || null,
            status: 'ACTIVE',
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.team.create',
          module: 'organization',
          entityType: 'team',
          entityId: created.id,
          newValues: { code: created.code, nameEn: created.nameEn },
        })
        return created
      },
    )
  })

export const updateTeamFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      nameEn: z.string().trim().min(2).max(160),
      nameAr: z.string().trim().min(2).max(160),
      description: z.string().trim().max(500).optional().nullable(),
      leaderEmployeeId: UuidSchema.optional().nullable().or(z.literal('')),
      status: TeamStatusEnum,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.team.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const before = await tx.team.findFirst({ where: { id: data.id, companyId } })
        if (!before) throw AppError.notFound('Team not found.')
        const updated = await tx.team.update({
          where: { id: data.id },
          data: {
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            description: data.description ?? null,
            leaderEmployeeId: data.leaderEmployeeId || null,
            status: data.status,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.team.update',
          module: 'organization',
          entityType: 'team',
          entityId: updated.id,
          previousValues: { status: before.status },
          newValues: { status: updated.status },
        })
        return updated
      },
    )
  })

export const addTeamMemberFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      teamId: UuidSchema,
      employeeId: UuidSchema,
      roleLabel: z.string().trim().max(80).optional().or(z.literal('')),
      effectiveFrom: z.string().min(10),
      notes: z.string().trim().max(300).optional().or(z.literal('')),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.team.assign_members')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const existing = await tx.teamMember.findFirst({
          where: { companyId, teamId: data.teamId, employeeId: data.employeeId, status: 'ACTIVE' },
        })
        if (existing) throw AppError.conflict('Employee is already an active member of this team.')
        const row = await tx.teamMember.create({
          data: {
            companyId,
            teamId: data.teamId,
            employeeId: data.employeeId,
            roleLabel: data.roleLabel || null,
            effectiveFrom: new Date(data.effectiveFrom),
            status: 'ACTIVE',
            assignedByUser: ctx.userProfileId,
            notes: data.notes || null,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.team.assign_members',
          module: 'organization',
          entityType: 'team_member',
          entityId: row.id,
          newValues: { teamId: data.teamId, employeeId: data.employeeId, effectiveFrom: data.effectiveFrom },
        })
        return row
      },
    )
  })

export const endTeamMemberFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, effectiveTo: z.string().optional() }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.team.assign_members')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const row = await tx.teamMember.update({
          where: { id: data.id },
          data: {
            status: 'ENDED',
            effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : new Date(),
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'organization.team.remove_member',
          module: 'organization',
          entityType: 'team_member',
          entityId: row.id,
        })
        return row
      },
    )
  })

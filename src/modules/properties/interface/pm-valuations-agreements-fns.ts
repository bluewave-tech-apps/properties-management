import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { NoopAgreementFinanceHook } from '../domain/ports'
import {
  canUserApproveRecord,
  doAgreementScopesConflict,
  doDateRangesOverlap,
} from '../domain/validation-rules'
import { dec, nextSequentialCode, notifyPermissionHolders, toRlsCtx } from '../application/pm-helpers'
import {
  AgreementPartyRoleEnum,
  AgreementStatusEnum,
  DateStr,
  FeeCalculationTypeEnum,
  FeeServiceTypeEnum,
  OptionalDateStr,
  UuidSchema,
  ValuationMethodEnum,
  ValuationPurposeEnum,
} from './pm-schemas'

const financeHook = new NoopAgreementFinanceHook()

// ---- Property & Unit Valuations ----

export const listValuationsFn = createServerFn({ method: 'GET' })
  .validator(
    z
      .object({
        propertyId: UuidSchema.optional(),
        unitId: UuidSchema.optional(),
        approvalStatus: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED']).optional(),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.valuation.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const rows = await tx.propertyValuation.findMany({
        where: {
          companyId,
          ...(data?.propertyId ? { propertyId: data.propertyId } : {}),
          ...(data?.unitId ? { unitId: data.unitId } : {}),
          ...(data?.approvalStatus ? { approvalStatus: data.approvalStatus } : {}),
        },
        include: {
          property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          unit: { select: { id: true, code: true, unitNumber: true, nameEn: true } },
          currency: { select: { id: true, code: true, symbol: true } },
          createdBy: { select: { displayName: true, email: true } },
          approvedBy: { select: { displayName: true, email: true } },
        },
        orderBy: [{ valuationDate: 'desc' }, { createdAt: 'desc' }],
      })
      return rows.map((v) => ({
        ...v,
        valuationAmount: dec(v.valuationAmount) ?? 0,
        valuationDate: v.valuationDate.toISOString().slice(0, 10),
        approvedAt: v.approvedAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString(),
      }))
    })
  })

export const createValuationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      targetType: z.enum(['PROPERTY', 'UNIT']),
      targetId: UuidSchema,
      valuationAmount: z.number().positive(),
      currencyId: UuidSchema,
      valuationDate: DateStr,
      method: ValuationMethodEnum,
      purpose: ValuationPurposeEnum.default('INTERNAL_REVIEW'),
      appraiserName: z.string().trim().max(180).optional(),
      reportAttachmentId: UuidSchema.optional().nullable(),
      previousValuationId: UuidSchema.optional().nullable(),
      notes: z.string().trim().max(2000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.valuation.create')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const settings = await tx.companySettings.findUnique({
        where: { companyId },
        select: { requireValuationApproval: true },
      })
      const requiresAppr = settings?.requireValuationApproval ?? true

      const created = await tx.propertyValuation.create({
        data: {
          companyId,
          targetType: data.targetType,
          propertyId: data.targetType === 'PROPERTY' ? data.targetId : null,
          unitId: data.targetType === 'UNIT' ? data.targetId : null,
          valuationAmount: data.valuationAmount,
          currencyId: data.currencyId,
          valuationDate: new Date(data.valuationDate),
          method: data.method,
          purpose: data.purpose,
          appraiserName: data.appraiserName ?? null,
          reportAttachmentId: data.reportAttachmentId ?? null,
          previousValuationId: data.previousValuationId ?? null,
          notes: data.notes ?? null,
          approvalStatus: requiresAppr ? 'PENDING_APPROVAL' : 'DRAFT',
          createdByUserId: ctx.userProfileId,
        },
      })

      if (requiresAppr) {
        await tx.approvalRequest.create({
          data: {
            companyId,
            requestType: 'PROPERTY_VALUATION',
            entityType: 'property_valuation',
            entityId: created.id,
            payload: { amount: data.valuationAmount, method: data.method, date: data.valuationDate },
            requestedByUserId: ctx.userProfileId,
          },
        })
        await notifyPermissionHolders(tx, {
          companyId,
          permissionCode: 'properties.valuation.approve',
          excludeUserProfileId: ctx.userProfileId,
          category: 'PROPERTY_VALUATION',
          titleEn: 'Valuation Pending Approval',
          titleAr: 'تقييم عقاري بانتظار الاعتماد',
          bodyEn: `Valuation of ${data.valuationAmount} (${data.method}) awaits review.`,
          bodyAr: `تقييم بقيمة ${data.valuationAmount} (${data.method}) بانتظار المراجعة.`,
          actionUrl: '/admin/properties/valuations',
        })
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.valuation.create',
        module: 'properties',
        entityType: 'property_valuation',
        entityId: created.id,
        newValues: { amount: data.valuationAmount, method: data.method, targetType: data.targetType },
      })
      return { id: created.id }
    })
  })

export const reviewValuationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      decision: z.enum(['APPROVE', 'REJECT']),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.valuation.approve')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const v = await tx.propertyValuation.findFirst({ where: { companyId, id: data.id } })
      if (!v) throw AppError.notFound('Valuation not found.')
      if (v.approvalStatus === 'APPROVED') {
        throw AppError.domain('VALUATION_IMMUTABLE', 'Approved valuations are immutable.')
      }
      if (
        !canUserApproveRecord({
          actorUserId: ctx.userProfileId,
          creatorUserId: v.createdByUserId,
          isPlatformSuperAdmin: ctx.isPlatformSuperAdmin,
        })
      ) {
        throw AppError.domain('SOD_VIOLATION', 'Valuation creator cannot approve their own valuation.')
      }

      await tx.propertyValuation.update({
        where: { id: v.id },
        data: {
          approvalStatus: data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          approvedByUserId: ctx.userProfileId,
          approvedAt: new Date(),
          rejectionReason: data.decision === 'REJECT' ? (data.reason ?? null) : null,
        },
      })
      await tx.approvalRequest.updateMany({
        where: { companyId, entityType: 'property_valuation', entityId: v.id, status: 'PENDING' },
        data: {
          status: data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          reviewedByUserId: ctx.userProfileId,
          reviewedAt: new Date(),
          reviewComment: data.reason ?? null,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: data.decision === 'APPROVE' ? 'properties.valuation.approve' : 'properties.valuation.reject',
        module: 'properties',
        entityType: 'property_valuation',
        entityId: v.id,
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

// ---- Management Agreements ----

export const listManagementAgreementsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ status: AgreementStatusEnum.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.agreement.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const rows = await tx.managementAgreement.findMany({
        where: { companyId, ...(data?.status ? { status: data.status } : {}) },
        include: {
          branch: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          _count: { select: { parties: true, scopes: true, feeRules: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
      return rows.map((a) => ({
        ...a,
        maintenanceApprovalLimit: dec(a.maintenanceApprovalLimit),
        startDate: a.startDate.toISOString().slice(0, 10),
        endDate: a.endDate.toISOString().slice(0, 10),
        approvedAt: a.approvedAt?.toISOString() ?? null,
        terminatedAt: a.terminatedAt?.toISOString() ?? null,
      }))
    })
  })

export const getManagementAgreementDetailFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.agreement.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const a = await tx.managementAgreement.findFirst({
        where: { companyId, id: data.id },
        include: {
          branch: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          parties: { include: { owner: { select: { id: true, code: true, nameEn: true, nameAr: true } } } },
          scopes: {
            include: {
              property: { select: { id: true, code: true, nameEn: true } },
              building: { select: { id: true, code: true, nameEn: true } },
              unit: { select: { id: true, code: true, unitNumber: true } },
            },
          },
          feeRules: {
            include: { currency: { select: { id: true, code: true, symbol: true } } },
            orderBy: { effectiveFrom: 'desc' },
          },
          documents: { where: { isArchived: false }, include: { documentType: true } },
        },
      })
      if (!a) throw AppError.notFound('Management agreement not found.')
      return {
        ...a,
        maintenanceApprovalLimit: dec(a.maintenanceApprovalLimit),
        startDate: a.startDate.toISOString().slice(0, 10),
        endDate: a.endDate.toISOString().slice(0, 10),
        feeRules: a.feeRules.map((f) => ({
          ...f,
          fixedAmount: dec(f.fixedAmount),
          percentageRate: dec(f.percentageRate),
          minAmount: dec(f.minAmount),
          maxAmount: dec(f.maxAmount),
          effectiveFrom: f.effectiveFrom.toISOString().slice(0, 10),
          effectiveTo: f.effectiveTo?.toISOString().slice(0, 10) ?? null,
        })),
      }
    })
  })

export const createManagementAgreementFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      branchId: UuidSchema,
      titleEn: z.string().trim().min(2).max(200),
      titleAr: z.string().trim().min(2).max(200),
      isExclusive: z.boolean().default(true),
      startDate: DateStr,
      endDate: DateStr,
      autoRenew: z.boolean().default(false),
      noticePeriodDays: z.number().int().min(0).max(365).default(30),
      termsSummary: z.string().trim().max(4000).optional(),
      renewedFromId: UuidSchema.optional().nullable(),
      parties: z
        .array(
          z.object({
            ownerId: UuidSchema.optional().nullable(),
            partyRole: AgreementPartyRoleEnum,
            partyName: z.string().trim().min(2).max(200),
            signatoryName: z.string().trim().max(160).optional(),
            contactEmail: z.string().email().optional().or(z.literal('')),
            contactPhone: z.string().trim().max(40).optional(),
          }),
        )
        .default([]),
      scopes: z
        .array(
          z.object({
            targetType: z.enum(['PROPERTY', 'BUILDING', 'UNIT']),
            targetId: UuidSchema,
            notes: z.string().trim().max(400).optional(),
          }),
        )
        .min(1),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.agreement.create')
    const companyId = requireCompanyContext(ctx)
    const startDate = new Date(data.startDate)
    const endDate = new Date(data.endDate)
    if (endDate <= startDate) {
      throw AppError.validation('Agreement end date must be after start date.')
    }

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      // Conflict validation for overlapping exclusive agreements on the same scope
      if (data.isExclusive) {
        const activeAgreements = await tx.managementAgreement.findMany({
          where: {
            companyId,
            isExclusive: true,
            status: { in: ['ACTIVE', 'PENDING_APPROVAL'] },
          },
          include: { scopes: true },
        })
        for (const existing of activeAgreements) {
          if (!doDateRangesOverlap({ startDate, endDate }, { startDate: existing.startDate, endDate: existing.endDate })) {
            continue
          }
          for (const ns of data.scopes) {
            const incoming = {
              targetType: ns.targetType,
              propertyId: ns.targetType === 'PROPERTY' ? ns.targetId : null,
              buildingId: ns.targetType === 'BUILDING' ? ns.targetId : null,
              unitId: ns.targetType === 'UNIT' ? ns.targetId : null,
            }
            if (existing.scopes.some((es) => doAgreementScopesConflict(incoming, es))) {
              throw AppError.conflict(
                `Conflicts with exclusive agreement ${existing.agreementNumber} covering the same ${ns.targetType}.`,
              )
            }
          }
        }
      }

      const settings = await tx.companySettings.findUnique({
        where: { companyId },
        select: { requireAgreementApproval: true },
      })
      const requiresAppr = settings?.requireAgreementApproval ?? true
      const agreementNumber = await nextSequentialCode(tx, companyId, 'agreement')

      const agreement = await tx.managementAgreement.create({
        data: {
          companyId,
          branchId: data.branchId,
          agreementNumber,
          titleEn: data.titleEn,
          titleAr: data.titleAr,
          isExclusive: data.isExclusive,
          startDate,
          endDate,
          autoRenew: data.autoRenew,
          noticePeriodDays: data.noticePeriodDays,
          termsSummary: data.termsSummary ?? null,
          renewedFromId: data.renewedFromId ?? null,
          status: requiresAppr ? 'PENDING_APPROVAL' : 'ACTIVE',
          approvalStatus: requiresAppr ? 'PENDING_APPROVAL' : 'APPROVED',
          createdByUserId: ctx.userProfileId,
          approvedByUserId: requiresAppr ? null : ctx.userProfileId,
          approvedAt: requiresAppr ? null : new Date(),
        },
      })

      for (const p of data.parties) {
        await tx.managementAgreementParty.create({
          data: {
            companyId,
            agreementId: agreement.id,
            ownerId: p.ownerId ?? null,
            partyRole: p.partyRole,
            partyName: p.partyName,
            signatoryName: p.signatoryName ?? null,
            contactEmail: p.contactEmail || null,
            contactPhone: p.contactPhone ?? null,
          },
        })
      }

      for (const s of data.scopes) {
        await tx.managementAgreementScope.create({
          data: {
            companyId,
            agreementId: agreement.id,
            targetType: s.targetType,
            propertyId: s.targetType === 'PROPERTY' ? s.targetId : null,
            buildingId: s.targetType === 'BUILDING' ? s.targetId : null,
            unitId: s.targetType === 'UNIT' ? s.targetId : null,
            notes: s.notes ?? null,
          },
        })
      }

      if (requiresAppr) {
        await tx.approvalRequest.create({
          data: {
            companyId,
            requestType: 'MANAGEMENT_AGREEMENT',
            entityType: 'management_agreement',
            entityId: agreement.id,
            payload: { agreementNumber, titleEn: data.titleEn },
            requestedByUserId: ctx.userProfileId,
          },
        })
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.agreement.create',
        module: 'properties',
        entityType: 'management_agreement',
        entityId: agreement.id,
        newValues: { agreementNumber, isExclusive: data.isExclusive, scopeCount: data.scopes.length },
      })

      return { id: agreement.id, agreementNumber }
    })
  })

export const addAgreementFeeRuleFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      agreementId: UuidSchema,
      ruleName: z.string().trim().min(2).max(160),
      serviceType: FeeServiceTypeEnum.default('MANAGEMENT'),
      calculationType: FeeCalculationTypeEnum,
      fixedAmount: z.number().min(0).optional().nullable(),
      percentageRate: z.number().min(0).max(100).optional().nullable(),
      minAmount: z.number().min(0).optional().nullable(),
      maxAmount: z.number().min(0).optional().nullable(),
      currencyId: UuidSchema,
      effectiveFrom: DateStr,
      effectiveTo: OptionalDateStr,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.agreement.update')
    const companyId = requireCompanyContext(ctx)
    if (data.calculationType === 'FIXED' && (data.fixedAmount === undefined || data.fixedAmount === null)) {
      throw AppError.validation('Fixed fee rule requires fixedAmount.')
    }
    if (data.calculationType === 'PERCENTAGE' && (data.percentageRate === undefined || data.percentageRate === null)) {
      throw AppError.validation('Percentage fee rule requires percentageRate.')
    }

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const rule = await tx.managementFeeRule.create({
        data: {
          companyId,
          agreementId: data.agreementId,
          ruleName: data.ruleName,
          serviceType: data.serviceType,
          calculationType: data.calculationType,
          fixedAmount: data.calculationType === 'FIXED' ? data.fixedAmount : null,
          percentageRate: data.calculationType === 'PERCENTAGE' ? data.percentageRate : null,
          minAmount: data.minAmount ?? null,
          maxAmount: data.maxAmount ?? null,
          currencyId: data.currencyId,
          effectiveFrom: new Date(data.effectiveFrom),
          effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
        },
      })
      await financeHook.onFeeRuleCreated(tx, {
        companyId,
        agreementId: data.agreementId,
        feeRuleId: rule.id,
        effectiveFrom: rule.effectiveFrom,
        effectiveTo: rule.effectiveTo,
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.agreement.add_fee_rule',
        module: 'properties',
        entityType: 'management_fee_rule',
        entityId: rule.id,
        newValues: data,
      })
      return { id: rule.id }
    })
  })

export const reviewAgreementFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, decision: z.enum(['APPROVE', 'REJECT']), reason: z.string().trim().max(400).optional() }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.agreement.approve')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.managementAgreement.updateMany({
        where: { companyId, id: data.id },
        data: {
          status: data.decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED',
          approvalStatus: data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          approvedByUserId: ctx.userProfileId,
          approvedAt: new Date(),
          rejectionReason: data.decision === 'REJECT' ? (data.reason ?? null) : null,
        },
      })
      await tx.approvalRequest.updateMany({
        where: { companyId, entityType: 'management_agreement', entityId: data.id, status: 'PENDING' },
        data: {
          status: data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          reviewedByUserId: ctx.userProfileId,
          reviewedAt: new Date(),
          reviewComment: data.reason ?? null,
        },
      })
      return { ok: true as const }
    })
  })

export const terminateAgreementFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, reason: z.string().trim().min(3).max(500) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.agreement.terminate')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.managementAgreement.updateMany({
        where: { companyId, id: data.id },
        data: { status: 'TERMINATED', terminatedAt: new Date(), terminationReason: data.reason },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.agreement.terminate',
        module: 'properties',
        entityType: 'management_agreement',
        entityId: data.id,
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

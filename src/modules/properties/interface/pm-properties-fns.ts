import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError, normalizePageRequest, pageOffset, toPage } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import {
  canUserApproveRecord,
  validateOwnershipTotal,
} from '../domain/validation-rules'
import { dec, nextSequentialCode, notifyPermissionHolders, toRlsCtx } from '../application/pm-helpers'
import {
  DateStr,
  OptionalDateStr,
  OwnerTypeEnum,
  PropertyLifecycleStatusEnum,
  PropertyManagementTypeEnum,
  UpsertPropertySchema,
  UuidSchema,
} from './pm-schemas'

export const getPmDashboardFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.property.view')
  const companyId = requireCompanyContext(ctx)

  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const settings = await tx.companySettings.findUnique({
      where: { companyId },
      select: { documentExpiryWarningDays: true, agreementExpiryWarningDays: true },
    })
    const docWarnDate = new Date()
    docWarnDate.setDate(docWarnDate.getDate() + (settings?.documentExpiryWarningDays ?? 30))

    const [
      totalProperties,
      activeProperties,
      pendingApproval,
      companyOwned,
      managedOnBehalf,
      totalBuildings,
      totalUnits,
      availableUnits,
      occupiedUnits,
      expiringDocuments,
      byStatus,
      byTypeRaw,
      propertyTypes,
      recentAudit,
    ] = await Promise.all([
      tx.property.count({ where: { companyId } }),
      tx.property.count({ where: { companyId, lifecycleStatus: 'ACTIVE' } }),
      tx.property.count({ where: { companyId, approvalStatus: 'PENDING_APPROVAL' } }),
      tx.property.count({ where: { companyId, managementType: 'COMPANY_OWNED' } }),
      tx.property.count({ where: { companyId, managementType: 'MANAGED_ON_BEHALF' } }),
      tx.building.count({ where: { companyId, status: { not: 'ARCHIVED' } } }),
      tx.unit.count({ where: { companyId, operationalStatus: { notIn: ['ARCHIVED', 'TRANSFORMED'] } } }),
      tx.unit.count({ where: { companyId, operationalStatus: 'ACTIVE', availabilityStatus: 'AVAILABLE' } }),
      tx.unit.count({
        where: {
          companyId,
          operationalStatus: 'ACTIVE',
          availabilityStatus: { in: ['OCCUPIED', 'RENTED'] },
        },
      }),
      tx.propertyDocument.count({
        where: {
          companyId,
          isArchived: false,
          expiryDate: { not: null, lte: docWarnDate },
        },
      }),
      tx.property.groupBy({
        by: ['lifecycleStatus'],
        where: { companyId },
        _count: { _all: true },
      }),
      tx.property.groupBy({
        by: ['propertyTypeId'],
        where: { companyId },
        _count: { _all: true },
      }),
      tx.propertyTypeConfig.findMany({
        where: { OR: [{ companyId: null }, { companyId }] },
        select: { id: true, nameEn: true, nameAr: true },
      }),
      tx.auditLog.findMany({
        where: { companyId, module: 'properties' },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          actorEmail: true,
          reason: true,
          createdAt: true,
        },
      }),
    ])

    const typeMap = new Map(propertyTypes.map((pt) => [pt.id, pt]))

    return {
      totalProperties,
      activeProperties,
      pendingApproval,
      companyOwned,
      managedOnBehalf,
      totalBuildings,
      totalUnits,
      availableUnits,
      occupiedUnits,
      expiringDocuments,
      distributionByStatus: byStatus.map((s) => ({ status: s.lifecycleStatus, count: s._count._all })),
      distributionByType: byTypeRaw.map((t) => ({
        propertyTypeId: t.propertyTypeId,
        nameEn: typeMap.get(t.propertyTypeId)?.nameEn ?? 'Unknown',
        nameAr: typeMap.get(t.propertyTypeId)?.nameAr ?? 'غير معروف',
        count: t._count._all,
      })),
      recentActivity: recentAudit.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
    }
  })
})

export const getPmSettingsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.property.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const s = await tx.companySettings.findUnique({ where: { companyId } })
    if (!s) throw AppError.notFound('Company settings not found.')
    return {
      requirePropertyApproval: s.requirePropertyApproval,
      requireDocumentApproval: s.requireDocumentApproval,
      requireMediaApproval: s.requireMediaApproval,
      requireTransformationApproval: s.requireTransformationApproval,
      requireValuationApproval: s.requireValuationApproval,
      requireAgreementApproval: s.requireAgreementApproval,
      unitAreaTolerancePercent: dec(s.unitAreaTolerancePercent) ?? 2,
      propertyCodePrefix: s.propertyCodePrefix,
      buildingCodePrefix: s.buildingCodePrefix,
      unitCodePrefix: s.unitCodePrefix,
      agreementCodePrefix: s.agreementCodePrefix,
      documentExpiryWarningDays: s.documentExpiryWarningDays,
      agreementExpiryWarningDays: s.agreementExpiryWarningDays,
    }
  })
})

export const updatePmSettingsFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      requirePropertyApproval: z.boolean(),
      requireDocumentApproval: z.boolean(),
      requireMediaApproval: z.boolean(),
      requireTransformationApproval: z.boolean(),
      requireValuationApproval: z.boolean(),
      requireAgreementApproval: z.boolean(),
      unitAreaTolerancePercent: z.number().min(0).max(100),
      propertyCodePrefix: z.string().trim().min(2).max(16).regex(/^[A-Z0-9]+$/),
      buildingCodePrefix: z.string().trim().min(2).max(16).regex(/^[A-Z0-9]+$/),
      unitCodePrefix: z.string().trim().min(2).max(16).regex(/^[A-Z0-9]+$/),
      agreementCodePrefix: z.string().trim().min(2).max(16).regex(/^[A-Z0-9]+$/),
      documentExpiryWarningDays: z.number().int().min(1).max(365),
      agreementExpiryWarningDays: z.number().int().min(1).max(365),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('organization.company.settings')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const updated = await tx.companySettings.update({
        where: { companyId },
        data,
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.settings.update',
        module: 'properties',
        entityType: 'company_settings',
        entityId: updated.id,
        newValues: data,
      })
      return { ok: true as const }
    })
  })

export const listPmPropertiesFn = createServerFn({ method: 'GET' })
  .validator(
    z
      .object({
        q: z.string().optional(),
        branchId: UuidSchema.optional(),
        propertyTypeId: UuidSchema.optional(),
        managementType: PropertyManagementTypeEnum.optional(),
        lifecycleStatus: PropertyLifecycleStatusEnum.optional(),
        approvalStatus: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED']).optional(),
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(100).optional(),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.property.view')
    const companyId = requireCompanyContext(ctx)
    const req = normalizePageRequest({ page: data?.page, pageSize: data?.pageSize ?? 20 })

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const where = {
        companyId,
        ...(data?.branchId ? { branchId: data.branchId } : {}),
        ...(data?.propertyTypeId ? { propertyTypeId: data.propertyTypeId } : {}),
        ...(data?.managementType ? { managementType: data.managementType } : {}),
        ...(data?.lifecycleStatus ? { lifecycleStatus: data.lifecycleStatus } : {}),
        ...(data?.approvalStatus ? { approvalStatus: data.approvalStatus } : {}),
        ...(data?.q
          ? {
              OR: [
                { code: { contains: data.q, mode: 'insensitive' as const } },
                { nameEn: { contains: data.q, mode: 'insensitive' as const } },
                { nameAr: { contains: data.q, mode: 'insensitive' as const } },
                { deedNumber: { contains: data.q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      }

      const [rows, total] = await Promise.all([
        tx.property.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pageOffset(req),
          take: req.pageSize,
          include: {
            branch: { select: { id: true, code: true, nameEn: true, nameAr: true } },
            propertyType: { select: { id: true, code: true, nameEn: true, nameAr: true } },
            city: { select: { id: true, nameEn: true, nameAr: true } },
            currency: { select: { id: true, code: true, symbol: true } },
            _count: { select: { buildings: true, units: true, documents: true, media: true } },
          },
        }),
        tx.property.count({ where }),
      ])

      return toPage(
        rows.map((r) => ({
          id: r.id,
          code: r.code,
          nameEn: r.nameEn,
          nameAr: r.nameAr,
          managementType: r.managementType,
          lifecycleStatus: r.lifecycleStatus,
          approvalStatus: r.approvalStatus,
          isPublished: r.isPublished,
          isFeatured: r.isFeatured,
          landAreaSqm: dec(r.landAreaSqm),
          builtUpAreaSqm: dec(r.builtUpAreaSqm),
          askingPrice: dec(r.askingPrice),
          listingType: r.listingType,
          branch: r.branch,
          propertyType: r.propertyType,
          city: r.city,
          currency: r.currency,
          counts: r._count,
          createdAt: r.createdAt.toISOString(),
        })),
        total,
        req,
      )
    })
  })

export const getPmPropertyDetailFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.property.view')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const p = await tx.property.findFirst({
        where: { companyId, id: data.id },
        include: {
          branch: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          propertyType: true,
          country: { select: { id: true, iso2: true, nameEn: true, nameAr: true } },
          city: { select: { id: true, nameEn: true, nameAr: true } },
          currency: { select: { id: true, code: true, symbol: true } },
          createdBy: { select: { id: true, displayName: true, email: true } },
          approvedBy: { select: { id: true, displayName: true, email: true } },
          ownerships: {
            where: { isActive: true },
            include: { owner: true },
            orderBy: { isPrimaryContact: 'desc' },
          },
          buildings: { orderBy: { code: 'asc' }, include: { _count: { select: { floors: true, units: true } } } },
          units: {
            orderBy: { code: 'asc' },
            include: {
              building: { select: { code: true, nameEn: true } },
              floor: { select: { code: true, floorNumber: true } },
            },
          },
          classificationAssignments: { include: { classification: true } },
          featureValues: { include: { featureDefinition: true } },
          amenityAssignments: { include: { amenity: { include: { category: true } } } },
          documents: {
            where: { isArchived: false },
            include: { documentType: true, versions: { orderBy: { versionNo: 'desc' }, take: 3 } },
            orderBy: { createdAt: 'desc' },
          },
          media: {
            include: { category: true },
            orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }],
          },
          valuations: {
            include: {
              currency: { select: { code: true, symbol: true } },
              createdBy: { select: { displayName: true } },
              approvedBy: { select: { displayName: true } },
            },
            orderBy: { valuationDate: 'desc' },
          },
          agreementScopes: {
            include: {
              agreement: {
                include: {
                  parties: true,
                  feeRules: { include: { currency: { select: { code: true } } } },
                },
              },
            },
          },
          statusHistory: {
            orderBy: { changedAt: 'desc' },
            include: { changedBy: { select: { displayName: true, email: true } } },
            take: 50,
          },
        },
      })
      if (!p) throw AppError.notFound('Property not found.')
      return {
        ...p,
        latitude: dec(p.latitude),
        longitude: dec(p.longitude),
        landAreaSqm: dec(p.landAreaSqm),
        builtUpAreaSqm: dec(p.builtUpAreaSqm),
        askingPrice: dec(p.askingPrice),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        approvedAt: p.approvedAt?.toISOString() ?? null,
        archivedAt: p.archivedAt?.toISOString() ?? null,
        ownerships: p.ownerships.map((o) => ({
          ...o,
          ownershipPercentage: dec(o.ownershipPercentage) ?? 0,
          effectiveFrom: o.effectiveFrom.toISOString().slice(0, 10),
          effectiveTo: o.effectiveTo?.toISOString().slice(0, 10) ?? null,
          owner: {
            ...o.owner,
            payoutThresholdAmount: dec(o.owner.payoutThresholdAmount),
          },
        })),
        buildings: p.buildings.map((b) => ({
          ...b,
          totalAreaSqm: dec(b.totalAreaSqm),
          builtUpAreaSqm: dec(b.builtUpAreaSqm),
        })),
        units: p.units.map((u) => ({
          ...u,
          totalAreaSqm: dec(u.totalAreaSqm) ?? 0,
          netAreaSqm: dec(u.netAreaSqm) ?? 0,
          askingPrice: dec(u.askingPrice),
        })),
        valuations: p.valuations.map((v) => ({
          ...v,
          valuationAmount: dec(v.valuationAmount) ?? 0,
          valuationDate: v.valuationDate.toISOString().slice(0, 10),
          approvedAt: v.approvedAt?.toISOString() ?? null,
        })),
        featureValues: p.featureValues.map((fv) => ({
          ...fv,
          valueNumber: dec(fv.valueNumber),
          valueDate: fv.valueDate?.toISOString().slice(0, 10) ?? null,
        })),
        agreementScopes: p.agreementScopes.map((s) => ({
          ...s,
          agreement: {
            ...s.agreement,
            maintenanceApprovalLimit: dec(s.agreement.maintenanceApprovalLimit),
            startDate: s.agreement.startDate.toISOString().slice(0, 10),
            endDate: s.agreement.endDate.toISOString().slice(0, 10),
            feeRules: s.agreement.feeRules.map((fr) => ({
              ...fr,
              fixedAmount: dec(fr.fixedAmount),
              percentageRate: dec(fr.percentageRate),
              minAmount: dec(fr.minAmount),
              maxAmount: dec(fr.maxAmount),
              effectiveFrom: fr.effectiveFrom.toISOString().slice(0, 10),
              effectiveTo: fr.effectiveTo?.toISOString().slice(0, 10) ?? null,
            })),
          },
        })),
        documents: p.documents.map((d) => ({
          ...d,
          issueDate: d.issueDate?.toISOString().slice(0, 10) ?? null,
          expiryDate: d.expiryDate?.toISOString().slice(0, 10) ?? null,
        })),
        statusHistory: p.statusHistory.map((h) => ({
          ...h,
          changedAt: h.changedAt.toISOString(),
        })),
      }
    })
  })

export const createPmPropertyFn = createServerFn({ method: 'POST' })
  .validator(UpsertPropertySchema.omit({ id: true }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.property.create')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const [settings, pType] = await Promise.all([
        tx.companySettings.findUnique({ where: { companyId } }),
        tx.propertyTypeConfig.findUnique({ where: { id: data.propertyTypeId } }),
      ])
      if (!pType) throw AppError.notFound('Property type not found.')

      // Validate configurable required fields from property_types.required_fields
      const reqFields = Array.isArray(pType.requiredFields) ? (pType.requiredFields as string[]) : []
      for (const field of reqFields) {
        const val = (data as Record<string, unknown>)[field]
        if (val === undefined || val === null || val === '') {
          throw AppError.validation(`Property type "${pType.nameEn}" requires field "${field}".`)
        }
      }

      const code = data.code?.trim().toUpperCase() || (await nextSequentialCode(tx, companyId, 'property'))
      const requireApproval = settings?.requirePropertyApproval ?? false

      const created = await tx.property.create({
        data: {
          companyId,
          branchId: data.branchId,
          propertyTypeId: data.propertyTypeId,
          code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          descriptionEn: data.descriptionEn ?? null,
          descriptionAr: data.descriptionAr ?? null,
          managementType: data.managementType,
          lifecycleStatus: requireApproval ? 'PENDING_APPROVAL' : 'ACTIVE',
          approvalStatus: requireApproval ? 'PENDING_APPROVAL' : 'APPROVED',
          countryId: data.countryId,
          cityId: data.cityId ?? null,
          district: data.district ?? null,
          addressLine1: data.addressLine1 ?? null,
          addressLine2: data.addressLine2 ?? null,
          postalCode: data.postalCode ?? null,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          landAreaSqm: data.landAreaSqm ?? null,
          builtUpAreaSqm: data.builtUpAreaSqm ?? null,
          deedNumber: data.deedNumber ?? null,
          parcelNumber: data.parcelNumber ?? null,
          yearBuilt: data.yearBuilt ?? null,
          listingType: data.listingType ?? null,
          askingPrice: data.askingPrice ?? null,
          currencyId: data.currencyId ?? null,
          bedrooms: data.bedrooms ?? null,
          bathrooms: data.bathrooms ?? null,
          isFeatured: data.isFeatured ?? false,
          isPublished: false,
          createdByUserId: ctx.userProfileId,
          approvedByUserId: requireApproval ? null : ctx.userProfileId,
          approvedAt: requireApproval ? null : new Date(),
        },
      })

      await tx.propertyStatusHistory.create({
        data: {
          companyId,
          propertyId: created.id,
          previousLifecycleStatus: null,
          newLifecycleStatus: created.lifecycleStatus,
          previousApprovalStatus: null,
          newApprovalStatus: created.approvalStatus,
          reason: requireApproval ? 'Submitted for approval' : 'Registered as active',
          changedByUserId: ctx.userProfileId,
        },
      })

      if (requireApproval) {
        await tx.approvalRequest.create({
          data: {
            companyId,
            requestType: 'PROPERTY_REGISTRATION',
            entityType: 'property',
            entityId: created.id,
            payload: { code: created.code, nameEn: created.nameEn, nameAr: created.nameAr },
            requestedByUserId: ctx.userProfileId,
          },
        })
        await notifyPermissionHolders(tx, {
          companyId,
          permissionCode: 'properties.property.approve',
          excludeUserProfileId: ctx.userProfileId,
          category: 'PROPERTY_APPROVAL',
          titleEn: 'Property Pending Approval',
          titleAr: 'عقار بانتظار الاعتماد',
          bodyEn: `${created.code} (${created.nameEn}) requires approval.`,
          bodyAr: `${created.code} (${created.nameAr}) بانتظار الاعتماد.`,
          actionUrl: `/admin/properties/${created.id}`,
        })
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.property.create',
        module: 'properties',
        entityType: 'property',
        entityId: created.id,
        newValues: { code: created.code, nameEn: created.nameEn, managementType: created.managementType },
      })

      return { id: created.id, code: created.code, lifecycleStatus: created.lifecycleStatus }
    })
  })

export const updatePmPropertyFn = createServerFn({ method: 'POST' })
  .validator(UpsertPropertySchema.extend({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.property.update')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const existing = await tx.property.findFirst({ where: { companyId, id: data.id } })
      if (!existing) throw AppError.notFound('Property not found.')
      if (existing.lifecycleStatus === 'ARCHIVED') {
        throw AppError.domain('PROPERTY_ARCHIVED', 'Archived properties cannot be edited.')
      }

      const updated = await tx.property.update({
        where: { id: data.id },
        data: {
          branchId: data.branchId,
          propertyTypeId: data.propertyTypeId,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          descriptionEn: data.descriptionEn ?? null,
          descriptionAr: data.descriptionAr ?? null,
          managementType: data.managementType,
          countryId: data.countryId,
          cityId: data.cityId ?? null,
          district: data.district ?? null,
          addressLine1: data.addressLine1 ?? null,
          addressLine2: data.addressLine2 ?? null,
          postalCode: data.postalCode ?? null,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          landAreaSqm: data.landAreaSqm ?? null,
          builtUpAreaSqm: data.builtUpAreaSqm ?? null,
          deedNumber: data.deedNumber ?? null,
          parcelNumber: data.parcelNumber ?? null,
          yearBuilt: data.yearBuilt ?? null,
          listingType: data.listingType ?? null,
          askingPrice: data.askingPrice ?? null,
          currencyId: data.currencyId ?? null,
          bedrooms: data.bedrooms ?? null,
          bathrooms: data.bathrooms ?? null,
          isFeatured: data.isFeatured ?? existing.isFeatured,
        },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.property.update',
        module: 'properties',
        entityType: 'property',
        entityId: updated.id,
        previousValues: { nameEn: existing.nameEn, branchId: existing.branchId },
        newValues: { nameEn: updated.nameEn, branchId: updated.branchId },
      })

      return { id: updated.id }
    })
  })

export const reviewPmPropertyFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      decision: z.enum(['APPROVE', 'REJECT']),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission(
      data.decision === 'APPROVE' ? 'properties.property.approve' : 'properties.property.reject',
    )
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const existing = await tx.property.findFirst({ where: { companyId, id: data.id } })
      if (!existing) throw AppError.notFound('Property not found.')
      if (
        !canUserApproveRecord({
          actorUserId: ctx.userProfileId,
          creatorUserId: existing.createdByUserId,
          isPlatformSuperAdmin: ctx.isPlatformSuperAdmin,
        })
      ) {
        throw AppError.domain('SOD_VIOLATION', 'You cannot approve or reject a property you created.')
      }

      const nextLifecycle = data.decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED'
      const nextApproval = data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'

      await tx.property.update({
        where: { id: data.id },
        data: {
          lifecycleStatus: nextLifecycle,
          approvalStatus: nextApproval,
          approvedByUserId: ctx.userProfileId,
          approvedAt: new Date(),
          rejectionReason: data.decision === 'REJECT' ? (data.reason ?? null) : null,
        },
      })

      await tx.propertyStatusHistory.create({
        data: {
          companyId,
          propertyId: data.id,
          previousLifecycleStatus: existing.lifecycleStatus,
          newLifecycleStatus: nextLifecycle,
          previousApprovalStatus: existing.approvalStatus,
          newApprovalStatus: nextApproval,
          reason: data.reason ?? (data.decision === 'APPROVE' ? 'Approved' : 'Rejected'),
          changedByUserId: ctx.userProfileId,
        },
      })

      await tx.approvalRequest.updateMany({
        where: { companyId, entityType: 'property', entityId: data.id, status: 'PENDING' },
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
        action: data.decision === 'APPROVE' ? 'properties.property.approve' : 'properties.property.reject',
        module: 'properties',
        entityType: 'property',
        entityId: data.id,
        reason: data.reason,
      })

      return { ok: true as const }
    })
  })

export const setPmPropertyPublishFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, isPublished: z.boolean(), isFeatured: z.boolean().optional() }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.property.publish')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const p = await tx.property.findFirst({ where: { companyId, id: data.id } })
      if (!p) throw AppError.notFound('Property not found.')
      if (data.isPublished && (p.lifecycleStatus !== 'ACTIVE' || p.approvalStatus !== 'APPROVED')) {
        throw AppError.domain(
          'PROPERTY_NOT_PUBLISHABLE',
          'Only ACTIVE and APPROVED properties can be published.',
        )
      }
      await tx.property.update({
        where: { id: data.id },
        data: {
          isPublished: data.isPublished,
          ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.property.publish',
        module: 'properties',
        entityType: 'property',
        entityId: data.id,
        newValues: { isPublished: data.isPublished, isFeatured: data.isFeatured },
      })
      return { ok: true as const }
    })
  })

export const archivePmPropertyFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, reason: z.string().trim().min(3).max(500) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.property.archive')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const p = await tx.property.findFirst({ where: { companyId, id: data.id } })
      if (!p) throw AppError.notFound('Property not found.')
      await tx.property.update({
        where: { id: data.id },
        data: {
          lifecycleStatus: 'ARCHIVED',
          isPublished: false,
          archivedAt: new Date(),
          archivedReason: data.reason,
        },
      })
      await tx.propertyStatusHistory.create({
        data: {
          companyId,
          propertyId: data.id,
          previousLifecycleStatus: p.lifecycleStatus,
          newLifecycleStatus: 'ARCHIVED',
          reason: data.reason,
          changedByUserId: ctx.userProfileId,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.property.archive',
        module: 'properties',
        entityType: 'property',
        entityId: data.id,
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

// ---- Minimal Ownership Bridge (Owners + Shares) ----

export const listOwnersFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.owner.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const rows = await tx.owner.findMany({
      where: { companyId },
      include: { _count: { select: { ownerships: { where: { isActive: true } } } } },
      orderBy: { nameEn: 'asc' },
    })
    return rows.map((r) => ({ ...r, payoutThresholdAmount: dec(r.payoutThresholdAmount) }))
  })
})

export const createOwnerFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerType: OwnerTypeEnum.default('INDIVIDUAL'),
      nameEn: z.string().trim().min(2).max(200),
      nameAr: z.string().trim().min(2).max(200),
      email: z.string().email().optional().or(z.literal('')),
      phone: z.string().trim().max(40).optional(),
      nationalOrRegMasked: z.string().trim().max(60).optional(),
      notes: z.string().trim().max(1000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.owner.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const code = await nextSequentialCode(tx, companyId, 'owner')
      const owner = await tx.owner.create({
        data: {
          companyId,
          code,
          ownerType: data.ownerType,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          email: data.email || null,
          phone: data.phone ?? null,
          nationalOrRegMasked: data.nationalOrRegMasked ?? null,
          notes: data.notes ?? null,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.owner.create',
        module: 'properties',
        entityType: 'owner',
        entityId: owner.id,
        newValues: { code, nameEn: data.nameEn },
      })
      return { ...owner, payoutThresholdAmount: dec(owner.payoutThresholdAmount) }
    })
  })

export const assignPropertyOwnershipFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      propertyId: UuidSchema,
      ownerId: UuidSchema,
      ownershipPercentage: z.number().positive().max(100),
      isPrimaryContact: z.boolean().default(false),
      effectiveFrom: DateStr,
      effectiveTo: OptionalDateStr,
      notes: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.owner.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const active = await tx.propertyOwnership.findMany({
        where: { companyId, propertyId: data.propertyId, isActive: true },
        select: { ownershipPercentage: true },
      })
      const check = validateOwnershipTotal(
        active.map((a) => dec(a.ownershipPercentage) ?? 0),
        data.ownershipPercentage,
      )
      if (!check.valid) {
        throw AppError.validation(
          `Active ownership total would reach ${check.projectedTotal}% (max 100%).`,
        )
      }
      const row = await tx.propertyOwnership.create({
        data: {
          companyId,
          propertyId: data.propertyId,
          ownerId: data.ownerId,
          ownershipPercentage: data.ownershipPercentage,
          isPrimaryContact: data.isPrimaryContact,
          effectiveFrom: new Date(data.effectiveFrom),
          effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
          notes: data.notes ?? null,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.ownership.assign',
        module: 'properties',
        entityType: 'property_ownership',
        entityId: row.id,
        newValues: data,
      })
      return { id: row.id }
    })
  })

export const removePropertyOwnershipFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.owner.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.propertyOwnership.updateMany({
        where: { companyId, id: data.id },
        data: { isActive: false, effectiveTo: new Date() },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.ownership.end',
        module: 'properties',
        entityType: 'property_ownership',
        entityId: data.id,
      })
      return { ok: true as const }
    })
  })

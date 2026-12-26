import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError, normalizePageRequest, pageOffset, toPage } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { DefaultUnitObligationChecker } from '../domain/ports'
import {
  canUserApproveRecord,
  evaluateAreaTolerance,
  validatePropertyStructure,
  validateTransformationShape,
} from '../domain/validation-rules'
import { dec, nextSequentialCode, notifyPermissionHolders, toRlsCtx } from '../application/pm-helpers'
import {
  BuildingStatusEnum,
  DateStr,
  FloorTypeEnum,
  ListingTypeEnum,
  UnitAvailabilityStatusEnum,
  UnitLegalStatusEnum,
  UnitOperationalStatusEnum,
  UnitPhysicalConditionEnum,
  UnitTypeEnum,
  UuidSchema,
} from './pm-schemas'

const obligationChecker = new DefaultUnitObligationChecker()

// ---- Buildings ----

export const listBuildingsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ propertyId: UuidSchema.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.building.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const rows = await tx.building.findMany({
        where: { companyId, ...(data?.propertyId ? { propertyId: data.propertyId } : {}) },
        include: {
          property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          _count: { select: { floors: true, units: true } },
        },
        orderBy: [{ propertyId: 'asc' }, { code: 'asc' }],
      })
      return rows.map((b) => ({
        ...b,
        totalAreaSqm: dec(b.totalAreaSqm),
        builtUpAreaSqm: dec(b.builtUpAreaSqm),
      }))
    })
  })

export const getBuildingDetailFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.building.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const b = await tx.building.findFirst({
        where: { companyId, id: data.id },
        include: {
          property: { select: { id: true, code: true, nameEn: true, nameAr: true, propertyType: true } },
          floors: { orderBy: { floorNumber: 'asc' }, include: { _count: { select: { units: true } } } },
          units: { orderBy: { code: 'asc' } },
          amenityAssignments: { include: { amenity: { include: { category: true } } } },
          documents: { where: { isArchived: false }, include: { documentType: true } },
          media: { orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }] },
        },
      })
      if (!b) throw AppError.notFound('Building not found.')
      return {
        ...b,
        totalAreaSqm: dec(b.totalAreaSqm),
        builtUpAreaSqm: dec(b.builtUpAreaSqm),
        floors: b.floors.map((f) => ({ ...f, totalAreaSqm: dec(f.totalAreaSqm) })),
        units: b.units.map((u) => ({
          ...u,
          totalAreaSqm: dec(u.totalAreaSqm) ?? 0,
          netAreaSqm: dec(u.netAreaSqm) ?? 0,
          askingPrice: dec(u.askingPrice),
        })),
      }
    })
  })

export const createBuildingFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      propertyId: UuidSchema,
      code: z.string().trim().min(2).max(50).optional(),
      nameEn: z.string().trim().min(2).max(180),
      nameAr: z.string().trim().min(2).max(180),
      descriptionEn: z.string().trim().max(2000).optional().nullable(),
      descriptionAr: z.string().trim().max(2000).optional().nullable(),
      totalAreaSqm: z.number().positive().optional().nullable(),
      builtUpAreaSqm: z.number().positive().optional().nullable(),
      floorsCount: z.number().int().min(0).default(0),
      yearBuilt: z.number().int().min(1800).max(2200).optional().nullable(),
      status: BuildingStatusEnum.default('ACTIVE'),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.building.create')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const prop = await tx.property.findFirst({
        where: { companyId, id: data.propertyId },
        include: { propertyType: true },
      })
      if (!prop) throw AppError.notFound('Property not found.')
      if (prop.lifecycleStatus === 'ARCHIVED' || prop.lifecycleStatus === 'INACTIVE') {
        throw AppError.domain('PROPERTY_INACTIVE', 'Cannot add buildings to an inactive or archived property.')
      }
      const err = validatePropertyStructure(prop.propertyType, { action: 'ADD_BUILDING' })
      if (err) throw AppError.validation(err)

      const code = data.code?.trim().toUpperCase() || (await nextSequentialCode(tx, companyId, 'building'))
      const created = await tx.building.create({
        data: {
          companyId,
          propertyId: data.propertyId,
          code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          descriptionEn: data.descriptionEn ?? null,
          descriptionAr: data.descriptionAr ?? null,
          totalAreaSqm: data.totalAreaSqm ?? null,
          builtUpAreaSqm: data.builtUpAreaSqm ?? null,
          floorsCount: data.floorsCount,
          yearBuilt: data.yearBuilt ?? null,
          status: data.status,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.building.create',
        module: 'properties',
        entityType: 'building',
        entityId: created.id,
        newValues: { code, propertyId: data.propertyId, nameEn: data.nameEn },
      })
      return { id: created.id, code: created.code }
    })
  })

export const archiveBuildingFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, reason: z.string().trim().min(3).max(400) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.building.archive')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.building.updateMany({
        where: { companyId, id: data.id },
        data: { status: 'ARCHIVED', archivedAt: new Date(), archivedReason: data.reason },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.building.archive',
        module: 'properties',
        entityType: 'building',
        entityId: data.id,
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

// ---- Floors ----

export const listFloorsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ buildingId: UuidSchema.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.floor.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const rows = await tx.buildingFloor.findMany({
        where: { companyId, ...(data?.buildingId ? { buildingId: data.buildingId } : {}) },
        include: {
          building: {
            select: { id: true, code: true, nameEn: true, property: { select: { id: true, code: true, nameEn: true } } },
          },
          _count: { select: { units: true } },
        },
        orderBy: [{ buildingId: 'asc' }, { floorNumber: 'asc' }],
      })
      return rows.map((f) => ({ ...f, totalAreaSqm: dec(f.totalAreaSqm) }))
    })
  })

export const createFloorFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      buildingId: UuidSchema,
      floorNumber: z.number().int().min(-10).max(200),
      code: z.string().trim().min(1).max(40),
      nameEn: z.string().trim().min(1).max(120),
      nameAr: z.string().trim().min(1).max(120),
      floorType: FloorTypeEnum.default('REGULAR'),
      totalAreaSqm: z.number().positive().optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.floor.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const b = await tx.building.findFirst({ where: { companyId, id: data.buildingId } })
      if (!b) throw AppError.notFound('Building not found.')
      const created = await tx.buildingFloor.create({
        data: {
          companyId,
          buildingId: data.buildingId,
          floorNumber: data.floorNumber,
          code: data.code.toUpperCase(),
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          floorType: data.floorType,
          totalAreaSqm: data.totalAreaSqm ?? null,
          sortOrder: data.floorNumber,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.floor.manage',
        module: 'properties',
        entityType: 'building_floor',
        entityId: created.id,
        newValues: data,
      })
      return { id: created.id }
    })
  })

// ---- Units ----

export const listUnitsFn = createServerFn({ method: 'GET' })
  .validator(
    z
      .object({
        propertyId: UuidSchema.optional(),
        buildingId: UuidSchema.optional(),
        floorId: UuidSchema.optional(),
        unitType: UnitTypeEnum.optional(),
        availabilityStatus: UnitAvailabilityStatusEnum.optional(),
        operationalStatus: UnitOperationalStatusEnum.optional(),
        legalStatus: UnitLegalStatusEnum.optional(),
        minArea: z.number().positive().optional(),
        maxArea: z.number().positive().optional(),
        q: z.string().optional(),
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(100).optional(),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.unit.view')
    const companyId = requireCompanyContext(ctx)
    const req = normalizePageRequest({ page: data?.page, pageSize: data?.pageSize ?? 20 })

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const where = {
        companyId,
        ...(data?.propertyId ? { propertyId: data.propertyId } : {}),
        ...(data?.buildingId ? { buildingId: data.buildingId } : {}),
        ...(data?.floorId ? { floorId: data.floorId } : {}),
        ...(data?.unitType ? { unitType: data.unitType } : {}),
        ...(data?.availabilityStatus ? { availabilityStatus: data.availabilityStatus } : {}),
        ...(data?.operationalStatus ? { operationalStatus: data.operationalStatus } : {}),
        ...(data?.legalStatus ? { legalStatus: data.legalStatus } : {}),
        ...(data?.minArea || data?.maxArea
          ? {
              totalAreaSqm: {
                ...(data.minArea ? { gte: data.minArea } : {}),
                ...(data.maxArea ? { lte: data.maxArea } : {}),
              },
            }
          : {}),
        ...(data?.q
          ? {
              OR: [
                { code: { contains: data.q, mode: 'insensitive' as const } },
                { unitNumber: { contains: data.q, mode: 'insensitive' as const } },
                { nameEn: { contains: data.q, mode: 'insensitive' as const } },
                { nameAr: { contains: data.q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      }

      const [rows, total] = await Promise.all([
        tx.unit.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pageOffset(req),
          take: req.pageSize,
          include: {
            property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
            building: { select: { id: true, code: true, nameEn: true } },
            floor: { select: { id: true, code: true, floorNumber: true } },
          },
        }),
        tx.unit.count({ where }),
      ])

      return toPage(
        rows.map((u) => ({
          ...u,
          totalAreaSqm: dec(u.totalAreaSqm) ?? 0,
          netAreaSqm: dec(u.netAreaSqm) ?? 0,
          askingPrice: dec(u.askingPrice),
        })),
        total,
        req,
      )
    })
  })

export const getUnitDetailFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.unit.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const u = await tx.unit.findFirst({
        where: { companyId, id: data.id },
        include: {
          property: { select: { id: true, code: true, nameEn: true, nameAr: true, branchId: true } },
          building: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          floor: { select: { id: true, code: true, floorNumber: true, nameEn: true } },
          currency: { select: { code: true, symbol: true } },
          amenityAssignments: { include: { amenity: { include: { category: true } } } },
          featureValues: { include: { featureDefinition: true } },
          documents: { where: { isArchived: false }, include: { documentType: true } },
          media: { orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }] },
          valuations: {
            include: { currency: { select: { code: true, symbol: true } } },
            orderBy: { valuationDate: 'desc' },
          },
          transformationItems: {
            include: { transformation: true },
            orderBy: { createdAt: 'desc' },
          },
          statusHistory: {
            include: { changedBy: { select: { displayName: true, email: true } } },
            orderBy: { changedAt: 'desc' },
            take: 50,
          },
        },
      })
      if (!u) throw AppError.notFound('Unit not found.')
      return {
        ...u,
        totalAreaSqm: dec(u.totalAreaSqm) ?? 0,
        netAreaSqm: dec(u.netAreaSqm) ?? 0,
        askingPrice: dec(u.askingPrice),
        featureValues: u.featureValues.map((fv) => ({
          ...fv,
          valueNumber: dec(fv.valueNumber),
          valueDate: fv.valueDate?.toISOString().slice(0, 10) ?? null,
        })),
        transformationItems: u.transformationItems.map((ti) => ({
          ...ti,
          areaSnapshotSqm: dec(ti.areaSnapshotSqm) ?? 0,
          transformation: {
            ...ti.transformation,
            sourceTotalAreaSqm: dec(ti.transformation.sourceTotalAreaSqm) ?? 0,
            resultTotalAreaSqm: dec(ti.transformation.resultTotalAreaSqm) ?? 0,
            areaDiffSqm: dec(ti.transformation.areaDiffSqm) ?? 0,
            areaDiffPercent: dec(ti.transformation.areaDiffPercent) ?? 0,
            tolerancePercentSnapshot: dec(ti.transformation.tolerancePercentSnapshot) ?? 0,
          },
        })),
        valuations: u.valuations.map((v) => ({
          ...v,
          valuationAmount: dec(v.valuationAmount) ?? 0,
          valuationDate: v.valuationDate.toISOString().slice(0, 10),
        })),
        statusHistory: u.statusHistory.map((h) => ({ ...h, changedAt: h.changedAt.toISOString() })),
      }
    })
  })

export const createUnitFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      propertyId: UuidSchema,
      buildingId: UuidSchema.optional().nullable(),
      floorId: UuidSchema.optional().nullable(),
      code: z.string().trim().min(2).max(50).optional(),
      unitNumber: z.string().trim().min(1).max(40),
      nameEn: z.string().trim().min(2).max(180),
      nameAr: z.string().trim().min(2).max(180),
      descriptionEn: z.string().trim().max(2000).optional().nullable(),
      descriptionAr: z.string().trim().max(2000).optional().nullable(),
      unitType: UnitTypeEnum.default('APARTMENT'),
      totalAreaSqm: z.number().positive(),
      netAreaSqm: z.number().positive(),
      bedrooms: z.number().int().min(0).max(50).optional().nullable(),
      bathrooms: z.number().int().min(0).max(50).optional().nullable(),
      parkingSpaces: z.number().int().min(0).max(50).optional().nullable(),
      physicalCondition: UnitPhysicalConditionEnum.default('GOOD'),
      listingType: ListingTypeEnum.optional().nullable(),
      askingPrice: z.number().positive().optional().nullable(),
      currencyId: UuidSchema.optional().nullable(),
      hasActiveExternalObligation: z.boolean().default(false),
      legalLock: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.unit.create')
    const companyId = requireCompanyContext(ctx)
    if (data.netAreaSqm > data.totalAreaSqm) {
      throw AppError.validation('Net area cannot exceed total area.')
    }

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const prop = await tx.property.findFirst({
        where: { companyId, id: data.propertyId },
        include: { propertyType: true },
      })
      if (!prop) throw AppError.notFound('Property not found.')
      if (prop.lifecycleStatus === 'ARCHIVED' || prop.lifecycleStatus === 'INACTIVE') {
        throw AppError.domain('PROPERTY_INACTIVE', 'Cannot create units under an inactive or archived property.')
      }

      const structErr = validatePropertyStructure(prop.propertyType, {
        action: data.buildingId ? 'ADD_BUILDING_UNIT' : 'ADD_DIRECT_UNIT',
        hasFloor: Boolean(data.floorId),
      })
      if (structErr) throw AppError.validation(structErr)

      const code = data.code?.trim().toUpperCase() || (await nextSequentialCode(tx, companyId, 'unit'))
      const created = await tx.unit.create({
        data: {
          companyId,
          propertyId: data.propertyId,
          buildingId: data.buildingId ?? null,
          floorId: data.floorId ?? null,
          code,
          unitNumber: data.unitNumber,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          descriptionEn: data.descriptionEn ?? null,
          descriptionAr: data.descriptionAr ?? null,
          unitType: data.unitType,
          totalAreaSqm: data.totalAreaSqm,
          netAreaSqm: data.netAreaSqm,
          bedrooms: data.bedrooms ?? null,
          bathrooms: data.bathrooms ?? null,
          parkingSpaces: data.parkingSpaces ?? null,
          physicalCondition: data.physicalCondition,
          listingType: data.listingType ?? null,
          askingPrice: data.askingPrice ?? null,
          currencyId: data.currencyId ?? null,
          hasActiveExternalObligation: data.hasActiveExternalObligation,
          legalLock: data.legalLock,
          createdByUserId: ctx.userProfileId,
        },
      })

      await tx.unitStatusHistory.create({
        data: {
          companyId,
          unitId: created.id,
          dimension: 'OPERATIONAL',
          previousValue: null,
          newValue: 'ACTIVE',
          reason: 'Unit registered',
          changedByUserId: ctx.userProfileId,
        },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.unit.create',
        module: 'properties',
        entityType: 'unit',
        entityId: created.id,
        newValues: { code, propertyId: data.propertyId, totalAreaSqm: data.totalAreaSqm },
      })

      return { id: created.id, code: created.code }
    })
  })

export const changeUnitStatusFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      dimension: z.enum(['PHYSICAL', 'OPERATIONAL', 'LEGAL', 'AVAILABILITY']),
      value: z.string().min(1),
      reason: z.string().trim().min(2).max(400),
      hasActiveExternalObligation: z.boolean().optional(),
      legalLock: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.unit.change_status')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const u = await tx.unit.findFirst({ where: { companyId, id: data.id } })
      if (!u) throw AppError.notFound('Unit not found.')

      let prevVal = ''
      const patch: Record<string, unknown> = {}
      if (data.dimension === 'PHYSICAL') {
        prevVal = u.physicalCondition
        patch.physicalCondition = UnitPhysicalConditionEnum.parse(data.value)
      } else if (data.dimension === 'OPERATIONAL') {
        prevVal = u.operationalStatus
        patch.operationalStatus = UnitOperationalStatusEnum.parse(data.value)
      } else if (data.dimension === 'LEGAL') {
        prevVal = u.legalStatus
        patch.legalStatus = UnitLegalStatusEnum.parse(data.value)
      } else {
        prevVal = u.availabilityStatus
        patch.availabilityStatus = UnitAvailabilityStatusEnum.parse(data.value)
      }
      if (data.hasActiveExternalObligation !== undefined) {
        patch.hasActiveExternalObligation = data.hasActiveExternalObligation
      }
      if (data.legalLock !== undefined) {
        patch.legalLock = data.legalLock
      }

      await tx.unit.update({ where: { id: data.id }, data: patch })
      await tx.unitStatusHistory.create({
        data: {
          companyId,
          unitId: data.id,
          dimension: data.dimension,
          previousValue: prevVal,
          newValue: data.value,
          reason: data.reason,
          changedByUserId: ctx.userProfileId,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.unit.change_status',
        module: 'properties',
        entityType: 'unit',
        entityId: data.id,
        previousValues: { [data.dimension]: prevVal },
        newValues: { [data.dimension]: data.value },
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

// ---- Unit Splitting & Merging (Transactional, Idempotent, Preserves History) ----

export const listUnitTransformationsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ propertyId: UuidSchema.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.unit.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const rows = await tx.unitTransformation.findMany({
        where: { companyId, ...(data?.propertyId ? { propertyId: data.propertyId } : {}) },
        include: {
          property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          items: { include: { unit: { select: { id: true, code: true, unitNumber: true, nameEn: true, operationalStatus: true } } } },
          createdBy: { select: { displayName: true } },
          approvedBy: { select: { displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
      return rows.map((t) => ({
        ...t,
        sourceTotalAreaSqm: dec(t.sourceTotalAreaSqm) ?? 0,
        resultTotalAreaSqm: dec(t.resultTotalAreaSqm) ?? 0,
        areaDiffSqm: dec(t.areaDiffSqm) ?? 0,
        areaDiffPercent: dec(t.areaDiffPercent) ?? 0,
        tolerancePercentSnapshot: dec(t.tolerancePercentSnapshot) ?? 0,
        transformationDate: t.transformationDate.toISOString().slice(0, 10),
        items: t.items.map((i) => ({ ...i, areaSnapshotSqm: dec(i.areaSnapshotSqm) ?? 0 })),
      }))
    })
  })

export const executeUnitTransformationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      propertyId: UuidSchema,
      transformationType: z.enum(['SPLIT', 'MERGE']),
      idempotencyKey: z.string().trim().min(8).max(120),
      transformationDate: DateStr,
      reason: z.string().trim().min(3).max(1000),
      sourceUnitIds: z.array(UuidSchema).min(1),
      resultingUnits: z
        .array(
          z.object({
            unitNumber: z.string().trim().min(1).max(40),
            nameEn: z.string().trim().min(2).max(180),
            nameAr: z.string().trim().min(2).max(180),
            unitType: UnitTypeEnum.default('APARTMENT'),
            totalAreaSqm: z.number().positive(),
            netAreaSqm: z.number().positive(),
            bedrooms: z.number().int().min(0).max(50).optional().nullable(),
            bathrooms: z.number().int().min(0).max(50).optional().nullable(),
          }),
        )
        .min(1),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission(
      data.transformationType === 'SPLIT' ? 'properties.unit.split' : 'properties.unit.merge',
    )
    const companyId = requireCompanyContext(ctx)

    const shapeErr = validateTransformationShape({
      type: data.transformationType,
      sourceCount: data.sourceUnitIds.length,
      resultCount: data.resultingUnits.length,
    })
    if (shapeErr) throw AppError.validation(shapeErr)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      // Idempotency replay protection
      const existing = await tx.unitTransformation.findUnique({
        where: { companyId_idempotencyKey: { companyId, idempotencyKey: data.idempotencyKey } },
      })
      if (existing) {
        return { id: existing.id, status: existing.status, idempotentReplay: true }
      }

      const [settings, sourceUnits] = await Promise.all([
        tx.companySettings.findUnique({
          where: { companyId },
          select: { unitAreaTolerancePercent: true, requireTransformationApproval: true },
        }),
        tx.unit.findMany({
          where: { companyId, propertyId: data.propertyId, id: { in: data.sourceUnitIds } },
        }),
      ])

      if (sourceUnits.length !== data.sourceUnitIds.length) {
        throw AppError.validation('All source units must exist and belong to the selected property.')
      }

      // Check obligations & legal lock via port
      const obligationCheck = await obligationChecker.checkUnits(tx, companyId, data.sourceUnitIds)
      if (obligationCheck.blocked) {
        throw AppError.domain(
          'UNIT_HAS_ACTIVE_OBLIGATIONS',
          obligationCheck.reasons.join(' '),
        )
      }

      const tolerancePct = dec(settings?.unitAreaTolerancePercent) ?? 2
      const areaCheck = evaluateAreaTolerance(
        sourceUnits.map((u) => dec(u.totalAreaSqm) ?? 0),
        data.resultingUnits.map((r) => r.totalAreaSqm),
        tolerancePct,
      )
      if (!areaCheck.withinTolerance) {
        throw AppError.validation(
          `Area difference (${areaCheck.areaDiffPercent}%) exceeds company tolerance (${tolerancePct}%).`,
        )
      }

      for (const r of data.resultingUnits) {
        if (r.netAreaSqm > r.totalAreaSqm) {
          throw AppError.validation(`Resulting unit "${r.unitNumber}" net area exceeds total area.`)
        }
      }

      const needsApproval = settings?.requireTransformationApproval ?? true
      const refSource = sourceUnits[0]

      const header = await tx.unitTransformation.create({
        data: {
          companyId,
          propertyId: data.propertyId,
          transformationType: data.transformationType,
          status: needsApproval ? 'PENDING_APPROVAL' : 'EXECUTED',
          idempotencyKey: data.idempotencyKey,
          transformationDate: new Date(data.transformationDate),
          reason: data.reason,
          sourceTotalAreaSqm: areaCheck.sourceTotalAreaSqm,
          resultTotalAreaSqm: areaCheck.resultTotalAreaSqm,
          areaDiffSqm: areaCheck.areaDiffSqm,
          areaDiffPercent: areaCheck.areaDiffPercent,
          tolerancePercentSnapshot: tolerancePct,
          createdByUserId: ctx.userProfileId,
          approvedByUserId: needsApproval ? null : ctx.userProfileId,
          executedByUserId: needsApproval ? null : ctx.userProfileId,
          executedAt: needsApproval ? null : new Date(),
        },
      })

      // Record source unit snapshots
      for (const su of sourceUnits) {
        await tx.unitTransformationItem.create({
          data: {
            companyId,
            transformationId: header.id,
            unitId: su.id,
            itemRole: 'SOURCE',
            areaSnapshotSqm: su.totalAreaSqm,
          },
        })
      }

      if (needsApproval) {
        const appr = await tx.approvalRequest.create({
          data: {
            companyId,
            requestType: 'UNIT_TRANSFORMATION',
            entityType: 'unit_transformation',
            entityId: header.id,
            payload: {
              propertyId: data.propertyId,
              transformationType: data.transformationType,
              sourceUnitIds: data.sourceUnitIds,
              resultingUnits: data.resultingUnits,
              reason: data.reason,
            },
            requestedByUserId: ctx.userProfileId,
          },
        })
        await tx.unitTransformation.update({
          where: { id: header.id },
          data: { approvalRequestId: appr.id },
        })
        await notifyPermissionHolders(tx, {
          companyId,
          permissionCode: 'approvals.request.approve',
          excludeUserProfileId: ctx.userProfileId,
          category: 'UNIT_TRANSFORMATION',
          titleEn: `Unit ${data.transformationType} Pending Approval`,
          titleAr: `طلب ${data.transformationType === 'SPLIT' ? 'تقسيم' : 'دمج'} وحدات بانتظار الاعتماد`,
          bodyEn: `${data.reason}`,
          bodyAr: `${data.reason}`,
          actionUrl: '/admin/properties/transformations',
        })
      } else {
        // Execute immediately inside same transaction (preserve historical source units!)
        for (const su of sourceUnits) {
          await tx.unit.update({
            where: { id: su.id },
            data: {
              operationalStatus: 'TRANSFORMED',
              availabilityStatus: 'OFF_MARKET',
              isActive: false,
              isPublished: false,
            },
          })
          await tx.unitStatusHistory.create({
            data: {
              companyId,
              unitId: su.id,
              dimension: 'OPERATIONAL',
              previousValue: su.operationalStatus,
              newValue: 'TRANSFORMED',
              reason: `${data.transformationType} (${header.id})`,
              changedByUserId: ctx.userProfileId,
            },
          })
        }

        const baseCount = await tx.unit.count({ where: { companyId } })
        for (let idx = 0; idx < data.resultingUnits.length; idx++) {
          const ru = data.resultingUnits[idx]
          const newUnit = await tx.unit.create({
            data: {
              companyId,
              propertyId: data.propertyId,
              buildingId: refSource.buildingId,
              floorId: refSource.floorId,
              code: `UNT-${String(baseCount + idx + 1).padStart(4, '0')}`,
              unitNumber: ru.unitNumber,
              nameEn: ru.nameEn,
              nameAr: ru.nameAr,
              unitType: ru.unitType,
              totalAreaSqm: ru.totalAreaSqm,
              netAreaSqm: ru.netAreaSqm,
              bedrooms: ru.bedrooms ?? null,
              bathrooms: ru.bathrooms ?? null,
              physicalCondition: refSource.physicalCondition,
              operationalStatus: 'ACTIVE',
              legalStatus: 'CLEAR',
              availabilityStatus: 'AVAILABLE',
              createdByUserId: ctx.userProfileId,
            },
          })
          await tx.unitTransformationItem.create({
            data: {
              companyId,
              transformationId: header.id,
              unitId: newUnit.id,
              itemRole: 'RESULT',
              areaSnapshotSqm: ru.totalAreaSqm,
            },
          })
        }
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: `properties.unit.${data.transformationType.toLowerCase()}`,
        module: 'properties',
        entityType: 'unit_transformation',
        entityId: header.id,
        newValues: {
          type: data.transformationType,
          status: header.status,
          sourceCount: sourceUnits.length,
          resultCount: data.resultingUnits.length,
        },
        reason: data.reason,
      })

      return { id: header.id, status: header.status, idempotentReplay: false }
    })
  })

export const reviewUnitTransformationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      decision: z.enum(['APPROVE', 'REJECT']),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('approvals.request.approve')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const tr = await tx.unitTransformation.findFirst({
        where: { companyId, id: data.id },
        include: { items: { include: { unit: true } }, approvalRequest: true },
      })
      if (!tr) throw AppError.notFound('Transformation not found.')
      if (tr.status !== 'PENDING_APPROVAL') {
        throw AppError.domain('INVALID_STATE', `Transformation is already ${tr.status}.`)
      }
      if (
        !canUserApproveRecord({
          actorUserId: ctx.userProfileId,
          creatorUserId: tr.createdByUserId,
          isPlatformSuperAdmin: ctx.isPlatformSuperAdmin,
        })
      ) {
        throw AppError.domain('SOD_VIOLATION', 'Creator cannot approve their own unit transformation.')
      }

      if (data.decision === 'REJECT') {
        await tx.unitTransformation.update({
          where: { id: tr.id },
          data: { status: 'REJECTED', rejectionReason: data.reason ?? null, approvedByUserId: ctx.userProfileId },
        })
        if (tr.approvalRequestId) {
          await tx.approvalRequest.update({
            where: { id: tr.approvalRequestId },
            data: { status: 'REJECTED', reviewedByUserId: ctx.userProfileId, reviewedAt: new Date(), reviewComment: data.reason ?? null },
          })
        }
        return { ok: true as const, status: 'REJECTED' }
      }

      // Re-check obligations at execution time!
      const sourceItems = tr.items.filter((i) => i.itemRole === 'SOURCE')
      const sourceIds = sourceItems.map((i) => i.unitId)
      const obl = await obligationChecker.checkUnits(tx, companyId, sourceIds)
      if (obl.blocked) {
        throw AppError.domain('UNIT_HAS_ACTIVE_OBLIGATIONS', obl.reasons.join(' '))
      }

      const payload = (tr.approvalRequest?.payload ?? {}) as {
        resultingUnits?: {
          unitNumber: string
          nameEn: string
          nameAr: string
          unitType: 'APARTMENT' | 'VILLA' | 'OFFICE' | 'SHOP' | 'WAREHOUSE' | 'STUDIO' | 'PENTHOUSE' | 'LAND_PLOT' | 'PARKING' | 'OTHER'
          totalAreaSqm: number
          netAreaSqm: number
          bedrooms?: number | null
          bathrooms?: number | null
        }[]
      }
      const resultingUnits = payload.resultingUnits ?? []
      const refSource = sourceItems[0]?.unit

      for (const si of sourceItems) {
        await tx.unit.update({
          where: { id: si.unitId },
          data: { operationalStatus: 'TRANSFORMED', availabilityStatus: 'OFF_MARKET', isActive: false, isPublished: false },
        })
        await tx.unitStatusHistory.create({
          data: {
            companyId,
            unitId: si.unitId,
            dimension: 'OPERATIONAL',
            previousValue: si.unit.operationalStatus,
            newValue: 'TRANSFORMED',
            reason: `Approved ${tr.transformationType} (${tr.id})`,
            changedByUserId: ctx.userProfileId,
          },
        })
      }

      const baseCount = await tx.unit.count({ where: { companyId } })
      for (let idx = 0; idx < resultingUnits.length; idx++) {
        const ru = resultingUnits[idx]
        const newUnit = await tx.unit.create({
          data: {
            companyId,
            propertyId: tr.propertyId,
            buildingId: refSource?.buildingId ?? null,
            floorId: refSource?.floorId ?? null,
            code: `UNT-${String(baseCount + idx + 1).padStart(4, '0')}`,
            unitNumber: ru.unitNumber,
            nameEn: ru.nameEn,
            nameAr: ru.nameAr,
            unitType: ru.unitType,
            totalAreaSqm: ru.totalAreaSqm,
            netAreaSqm: ru.netAreaSqm,
            bedrooms: ru.bedrooms ?? null,
            bathrooms: ru.bathrooms ?? null,
            physicalCondition: refSource?.physicalCondition ?? 'GOOD',
            operationalStatus: 'ACTIVE',
            legalStatus: 'CLEAR',
            availabilityStatus: 'AVAILABLE',
            createdByUserId: tr.createdByUserId,
          },
        })
        await tx.unitTransformationItem.create({
          data: {
            companyId,
            transformationId: tr.id,
            unitId: newUnit.id,
            itemRole: 'RESULT',
            areaSnapshotSqm: ru.totalAreaSqm,
          },
        })
      }

      await tx.unitTransformation.update({
        where: { id: tr.id },
        data: {
          status: 'EXECUTED',
          approvedByUserId: ctx.userProfileId,
          executedByUserId: ctx.userProfileId,
          executedAt: new Date(),
        },
      })
      if (tr.approvalRequestId) {
        await tx.approvalRequest.update({
          where: { id: tr.approvalRequestId },
          data: { status: 'APPROVED', reviewedByUserId: ctx.userProfileId, reviewedAt: new Date(), reviewComment: data.reason ?? null },
        })
      }
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.unit_transformation.approve',
        module: 'properties',
        entityType: 'unit_transformation',
        entityId: tr.id,
        reason: data.reason,
      })

      return { ok: true as const, status: 'EXECUTED' }
    })
  })

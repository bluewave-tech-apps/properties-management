import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { isValidFeatureValue } from '../domain/validation-rules'
import { toRlsCtx } from '../application/pm-helpers'
import { EntityTargetTypeEnum, FeatureDataTypeEnum, UuidSchema } from './pm-schemas'

// ---- Property Types ----

export const listPropertyTypesFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.type.view')
  const companyId = ctx.activeCompanyId
  return withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.propertyTypeConfig.findMany({
      where: {
        OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])],
      },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    }),
  )
})

export const upsertPropertyTypeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema.optional(),
      code: z.string().trim().min(2).max(60).regex(/^[a-z0-9_]+$/),
      nameEn: z.string().trim().min(2).max(140),
      nameAr: z.string().trim().min(2).max(140),
      descriptionEn: z.string().trim().max(500).optional().nullable(),
      descriptionAr: z.string().trim().max(500).optional().nullable(),
      allowsBuildings: z.boolean().default(true),
      allowsDirectUnits: z.boolean().default(true),
      requiresFloors: z.boolean().default(false),
      requiresOwnerRegistration: z.boolean().default(false),
      requiresValuation: z.boolean().default(false),
      requiredFields: z.array(z.string()).default([]),
      isActive: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.type.manage')
    const companyId = requireCompanyContext(ctx)
    if (!data.allowsBuildings && !data.allowsDirectUnits) {
      throw AppError.validation('Property type must allow buildings or direct units.')
    }
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      if (data.id) {
        const updated = await tx.propertyTypeConfig.update({
          where: { id: data.id },
          data: {
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            descriptionEn: data.descriptionEn ?? null,
            descriptionAr: data.descriptionAr ?? null,
            allowsBuildings: data.allowsBuildings,
            allowsDirectUnits: data.allowsDirectUnits,
            requiresFloors: data.requiresFloors,
            requiresOwnerRegistration: data.requiresOwnerRegistration,
            requiresValuation: data.requiresValuation,
            requiredFields: data.requiredFields,
            isActive: data.isActive,
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'properties.type.update',
          module: 'properties',
          entityType: 'property_type',
          entityId: updated.id,
        })
        return updated
      }
      const created = await tx.propertyTypeConfig.create({
        data: {
          companyId,
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          descriptionEn: data.descriptionEn ?? null,
          descriptionAr: data.descriptionAr ?? null,
          allowsBuildings: data.allowsBuildings,
          allowsDirectUnits: data.allowsDirectUnits,
          requiresFloors: data.requiresFloors,
          requiresOwnerRegistration: data.requiresOwnerRegistration,
          requiresValuation: data.requiresValuation,
          requiredFields: data.requiredFields,
          isSystem: false,
          isActive: data.isActive,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.type.create',
        module: 'properties',
        entityType: 'property_type',
        entityId: created.id,
        newValues: { code: created.code },
      })
      return created
    })
  })

// ---- Classifications ----

export const listClassificationsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.classification.view')
  const companyId = ctx.activeCompanyId
  return withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.propertyClassification.findMany({
      where: { OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])] },
      orderBy: [{ depth: 'asc' }, { sortOrder: 'asc' }, { nameEn: 'asc' }],
    }),
  )
})

export const createClassificationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      parentId: UuidSchema.optional().nullable(),
      code: z.string().trim().min(2).max(60).regex(/^[a-z0-9_]+$/),
      nameEn: z.string().trim().min(2).max(140),
      nameAr: z.string().trim().min(2).max(140),
      descriptionEn: z.string().trim().max(400).optional().nullable(),
      descriptionAr: z.string().trim().max(400).optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.classification.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const created = await tx.propertyClassification.create({
        data: {
          companyId,
          parentId: data.parentId ?? null,
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          descriptionEn: data.descriptionEn ?? null,
          descriptionAr: data.descriptionAr ?? null,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.classification.create',
        module: 'properties',
        entityType: 'property_classification',
        entityId: created.id,
        newValues: data,
      })
      return created
    })
  })

export const assignClassificationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      propertyId: UuidSchema,
      classificationId: UuidSchema,
      isPrimary: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.classification.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const row = await tx.propertyClassificationAssignment.create({
        data: {
          companyId,
          propertyId: data.propertyId,
          classificationId: data.classificationId,
          isPrimary: data.isPrimary,
          assignedByUserId: ctx.userProfileId,
        },
      })
      return { id: row.id }
    })
  })

export const removeClassificationAssignmentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.classification.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.propertyClassificationAssignment.deleteMany({ where: { companyId, id: data.id } })
      return { ok: true as const }
    })
  })

// ---- Features ----

export const listFeatureDefinitionsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.feature.view')
  const companyId = ctx.activeCompanyId
  return withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.propertyFeatureDefinition.findMany({
      where: { OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])] },
      orderBy: [{ categoryEn: 'asc' }, { sortOrder: 'asc' }],
    }),
  )
})

export const createFeatureDefinitionFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      categoryEn: z.string().trim().min(2).max(100),
      categoryAr: z.string().trim().min(2).max(100),
      code: z.string().trim().min(2).max(60).regex(/^[a-z0-9_]+$/),
      nameEn: z.string().trim().min(2).max(140),
      nameAr: z.string().trim().min(2).max(140),
      dataType: FeatureDataTypeEnum,
      unitLabel: z.string().trim().max(40).optional().nullable(),
      applicableTargets: z.array(z.enum(['PROPERTY', 'BUILDING', 'UNIT'])).min(1),
      isRequired: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.feature.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.propertyFeatureDefinition.create({
        data: {
          companyId,
          categoryEn: data.categoryEn,
          categoryAr: data.categoryAr,
          code: data.code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          dataType: data.dataType,
          unitLabel: data.unitLabel ?? null,
          applicableTargets: data.applicableTargets,
          isRequired: data.isRequired,
        },
      }),
    )
  })

export const setFeatureValueFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      featureDefinitionId: UuidSchema,
      targetType: z.enum(['PROPERTY', 'BUILDING', 'UNIT']),
      targetId: UuidSchema,
      valueText: z.string().optional().nullable(),
      valueNumber: z.number().optional().nullable(),
      valueBoolean: z.boolean().optional().nullable(),
      valueDate: z.string().optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.feature.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const def = await tx.propertyFeatureDefinition.findUnique({
        where: { id: data.featureDefinitionId },
      })
      if (!def) throw AppError.notFound('Feature definition not found.')
      if (!isValidFeatureValue(def.dataType, data)) {
        throw AppError.validation(`Invalid value for feature data type ${def.dataType}.`)
      }

      const targetWhere =
        data.targetType === 'PROPERTY'
          ? { propertyId: data.targetId }
          : data.targetType === 'BUILDING'
            ? { buildingId: data.targetId }
            : { unitId: data.targetId }

      const existing = await tx.propertyFeatureValue.findFirst({
        where: { companyId, featureDefinitionId: data.featureDefinitionId, ...targetWhere },
      })

      const valData = {
        valueText: def.dataType === 'TEXT' ? (data.valueText ?? null) : null,
        valueNumber: def.dataType === 'NUMBER' ? (data.valueNumber ?? null) : null,
        valueBoolean: def.dataType === 'BOOLEAN' ? (data.valueBoolean ?? null) : null,
        valueDate: def.dataType === 'DATE' && data.valueDate ? new Date(data.valueDate) : null,
      }

      if (existing) {
        await tx.propertyFeatureValue.update({ where: { id: existing.id }, data: valData })
        return { id: existing.id }
      }
      const created = await tx.propertyFeatureValue.create({
        data: {
          companyId,
          featureDefinitionId: data.featureDefinitionId,
          targetType: data.targetType,
          propertyId: data.targetType === 'PROPERTY' ? data.targetId : null,
          buildingId: data.targetType === 'BUILDING' ? data.targetId : null,
          unitId: data.targetType === 'UNIT' ? data.targetId : null,
          ...valData,
        },
      })
      return { id: created.id }
    })
  })

// ---- Amenities ----

export const listAmenitiesFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.amenity.view')
  const companyId = ctx.activeCompanyId
  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const [categories, definitions] = await Promise.all([
      tx.amenityCategory.findMany({
        where: { OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])] },
        orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
      }),
      tx.amenityDefinition.findMany({
        where: { OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])] },
        include: { category: { select: { id: true, nameEn: true, nameAr: true } } },
        orderBy: { nameEn: 'asc' },
      }),
    ])
    return { categories, definitions }
  })
})

export const createAmenityCategoryFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      code: z.string().trim().min(2).max(60).regex(/^[a-z0-9_]+$/),
      nameEn: z.string().trim().min(2).max(120),
      nameAr: z.string().trim().min(2).max(120),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.amenity.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.amenityCategory.create({ data: { companyId, ...data } }),
    )
  })

export const createAmenityDefinitionFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      categoryId: UuidSchema,
      code: z.string().trim().min(2).max(60).regex(/^[a-z0-9_]+$/),
      nameEn: z.string().trim().min(2).max(140),
      nameAr: z.string().trim().min(2).max(140),
      iconName: z.string().trim().max(60).optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.amenity.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.amenityDefinition.create({
        data: { companyId, ...data, iconName: data.iconName ?? null },
      }),
    )
  })

export const assignAmenityFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      amenityId: UuidSchema,
      targetType: EntityTargetTypeEnum.refine((v) => v !== 'AGREEMENT'),
      targetId: UuidSchema,
      notes: z.string().trim().max(400).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.amenity.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const created = await tx.amenityAssignment.create({
        data: {
          companyId,
          amenityId: data.amenityId,
          targetType: data.targetType,
          propertyId: data.targetType === 'PROPERTY' ? data.targetId : null,
          buildingId: data.targetType === 'BUILDING' ? data.targetId : null,
          unitId: data.targetType === 'UNIT' ? data.targetId : null,
          notes: data.notes ?? null,
          assignedByUserId: ctx.userProfileId,
        },
      })
      return { id: created.id }
    })
  })

export const removeAmenityAssignmentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.amenity.manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.amenityAssignment.deleteMany({ where: { companyId, id: data.id } })
      return { ok: true as const }
    })
  })

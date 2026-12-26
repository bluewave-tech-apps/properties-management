import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { notifyPermissionHolders, toRlsCtx } from '../application/pm-helpers'
import {
  EntityTargetTypeEnum,
  MediaTypeEnum,
  MediaVisibilityEnum,
  OptionalDateStr,
  UuidSchema,
} from './pm-schemas'

// ---- Document Types ----

export const listDocumentTypesFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.document.view')
  const companyId = ctx.activeCompanyId
  return withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.propertyDocumentType.findMany({
      where: { OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])] },
      orderBy: [{ categoryEn: 'asc' }, { nameEn: 'asc' }],
    }),
  )
})

export const createDocumentTypeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      code: z.string().trim().min(2).max(60).regex(/^[a-z0-9_]+$/),
      nameEn: z.string().trim().min(2).max(140),
      nameAr: z.string().trim().min(2).max(140),
      categoryEn: z.string().trim().min(2).max(100),
      categoryAr: z.string().trim().min(2).max(100),
      requiresExpiryDate: z.boolean().default(false),
      requiresVerification: z.boolean().default(true),
      requiresApproval: z.boolean().default(false),
      isMandatory: z.boolean().default(false),
      applicableTargets: z.array(EntityTargetTypeEnum).min(1),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.document.approve')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.propertyDocumentType.create({ data: { companyId, ...data } }),
    )
  })

// ---- Documents ----

export const listPropertyDocumentsFn = createServerFn({ method: 'GET' })
  .validator(
    z
      .object({
        propertyId: UuidSchema.optional(),
        buildingId: UuidSchema.optional(),
        unitId: UuidSchema.optional(),
        agreementId: UuidSchema.optional(),
        verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional(),
        approvalStatus: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED']).optional(),
        expiringWithinDays: z.number().int().min(1).max(365).optional(),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.document.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const expiryFilter = data?.expiringWithinDays
        ? (() => {
            const d = new Date()
            d.setDate(d.getDate() + data.expiringWithinDays)
            return { expiryDate: { not: null, lte: d } }
          })()
        : {}

      const rows = await tx.propertyDocument.findMany({
        where: {
          companyId,
          isArchived: false,
          ...(data?.propertyId ? { propertyId: data.propertyId } : {}),
          ...(data?.buildingId ? { buildingId: data.buildingId } : {}),
          ...(data?.unitId ? { unitId: data.unitId } : {}),
          ...(data?.agreementId ? { agreementId: data.agreementId } : {}),
          ...(data?.verificationStatus ? { verificationStatus: data.verificationStatus } : {}),
          ...(data?.approvalStatus ? { approvalStatus: data.approvalStatus } : {}),
          ...expiryFilter,
        },
        include: {
          documentType: true,
          property: { select: { code: true, nameEn: true } },
          building: { select: { code: true, nameEn: true } },
          unit: { select: { code: true, unitNumber: true } },
          agreement: { select: { agreementNumber: true, titleEn: true } },
          versions: { orderBy: { versionNo: 'desc' }, include: { fileAttachment: { select: { id: true, fileName: true, mimeType: true } } } },
        },
        orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
      })

      return rows.map((d) => ({
        ...d,
        issueDate: d.issueDate?.toISOString().slice(0, 10) ?? null,
        expiryDate: d.expiryDate?.toISOString().slice(0, 10) ?? null,
        verifiedAt: d.verifiedAt?.toISOString() ?? null,
        approvedAt: d.approvedAt?.toISOString() ?? null,
      }))
    })
  })

export const createPropertyDocumentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      documentTypeId: UuidSchema,
      targetType: EntityTargetTypeEnum,
      targetId: UuidSchema,
      titleEn: z.string().trim().min(2).max(200),
      titleAr: z.string().trim().min(2).max(200),
      referenceNumber: z.string().trim().max(100).optional(),
      issueDate: OptionalDateStr,
      expiryDate: OptionalDateStr,
      fileAttachmentId: UuidSchema,
      changeNote: z.string().trim().max(400).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.document.upload')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const [docType, settings] = await Promise.all([
        tx.propertyDocumentType.findUnique({ where: { id: data.documentTypeId } }),
        tx.companySettings.findUnique({ where: { companyId }, select: { requireDocumentApproval: true } }),
      ])
      if (!docType) throw AppError.notFound('Document type not found.')
      if (docType.requiresExpiryDate && !data.expiryDate) {
        throw AppError.validation(`Document type "${docType.nameEn}" requires an expiry date.`)
      }

      const requiresAppr = docType.requiresApproval || (settings?.requireDocumentApproval ?? false)
      const doc = await tx.propertyDocument.create({
        data: {
          companyId,
          documentTypeId: data.documentTypeId,
          targetType: data.targetType,
          propertyId: data.targetType === 'PROPERTY' ? data.targetId : null,
          buildingId: data.targetType === 'BUILDING' ? data.targetId : null,
          unitId: data.targetType === 'UNIT' ? data.targetId : null,
          agreementId: data.targetType === 'AGREEMENT' ? data.targetId : null,
          titleEn: data.titleEn,
          titleAr: data.titleAr,
          referenceNumber: data.referenceNumber ?? null,
          issueDate: data.issueDate ? new Date(data.issueDate) : null,
          expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
          currentVersionNo: 1,
          verificationStatus: docType.requiresVerification ? 'PENDING' : 'VERIFIED',
          approvalStatus: requiresAppr ? 'PENDING_APPROVAL' : 'APPROVED',
          createdByUserId: ctx.userProfileId,
        },
      })

      await tx.propertyDocumentVersion.create({
        data: {
          companyId,
          documentId: doc.id,
          versionNo: 1,
          fileAttachmentId: data.fileAttachmentId,
          changeNote: data.changeNote ?? 'Initial upload',
          uploadedByUserId: ctx.userProfileId,
        },
      })

      if (requiresAppr) {
        await tx.approvalRequest.create({
          data: {
            companyId,
            requestType: 'PROPERTY_DOCUMENT',
            entityType: 'property_document',
            entityId: doc.id,
            payload: { titleEn: doc.titleEn, titleAr: doc.titleAr, docType: docType.code },
            requestedByUserId: ctx.userProfileId,
          },
        })
        await notifyPermissionHolders(tx, {
          companyId,
          permissionCode: 'properties.document.approve',
          excludeUserProfileId: ctx.userProfileId,
          category: 'PROPERTY_DOCUMENT',
          titleEn: 'Document Pending Approval',
          titleAr: 'مستند بانتظار الاعتماد',
          bodyEn: `${doc.titleEn} requires review.`,
          bodyAr: `${doc.titleAr} يتطلب المراجعة.`,
          actionUrl: '/admin/properties/documents',
        })
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.document.upload',
        module: 'properties',
        entityType: 'property_document',
        entityId: doc.id,
        newValues: { titleEn: doc.titleEn, targetType: data.targetType },
      })
      return { id: doc.id }
    })
  })

export const uploadDocumentVersionFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      documentId: UuidSchema,
      fileAttachmentId: UuidSchema,
      changeNote: z.string().trim().min(2).max(400),
      expiryDate: OptionalDateStr,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.document.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const doc = await tx.propertyDocument.findFirst({ where: { companyId, id: data.documentId } })
      if (!doc) throw AppError.notFound('Document not found.')
      const nextVersion = doc.currentVersionNo + 1
      await tx.propertyDocumentVersion.create({
        data: {
          companyId,
          documentId: doc.id,
          versionNo: nextVersion,
          fileAttachmentId: data.fileAttachmentId,
          changeNote: data.changeNote,
          uploadedByUserId: ctx.userProfileId,
        },
      })
      await tx.propertyDocument.update({
        where: { id: doc.id },
        data: {
          currentVersionNo: nextVersion,
          verificationStatus: 'PENDING',
          ...(data.expiryDate ? { expiryDate: new Date(data.expiryDate) } : {}),
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.document.new_version',
        module: 'properties',
        entityType: 'property_document',
        entityId: doc.id,
        newValues: { versionNo: nextVersion },
      })
      return { versionNo: nextVersion }
    })
  })

export const verifyPropertyDocumentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, decision: z.enum(['VERIFY', 'REJECT']), reason: z.string().trim().max(400).optional() }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.document.verify')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.propertyDocument.updateMany({
        where: { companyId, id: data.id },
        data: {
          verificationStatus: data.decision === 'VERIFY' ? 'VERIFIED' : 'REJECTED',
          verifiedByUserId: ctx.userProfileId,
          verifiedAt: new Date(),
          rejectionReason: data.decision === 'REJECT' ? (data.reason ?? null) : null,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.document.verify',
        module: 'properties',
        entityType: 'property_document',
        entityId: data.id,
        newValues: { decision: data.decision },
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

export const reviewPropertyDocumentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, decision: z.enum(['APPROVE', 'REJECT']), reason: z.string().trim().max(400).optional() }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.document.approve')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.propertyDocument.updateMany({
        where: { companyId, id: data.id },
        data: {
          approvalStatus: data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          approvedByUserId: ctx.userProfileId,
          approvedAt: new Date(),
          rejectionReason: data.decision === 'REJECT' ? (data.reason ?? null) : null,
        },
      })
      await tx.approvalRequest.updateMany({
        where: { companyId, entityType: 'property_document', entityId: data.id, status: 'PENDING' },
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
        action: 'properties.document.approve',
        module: 'properties',
        entityType: 'property_document',
        entityId: data.id,
        newValues: { decision: data.decision },
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

export const archivePropertyDocumentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.document.delete')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.propertyDocument.updateMany({
        where: { companyId, id: data.id },
        data: { isArchived: true },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.document.delete',
        module: 'properties',
        entityType: 'property_document',
        entityId: data.id,
      })
      return { ok: true as const }
    })
  })

// ---- Media Categories & Media Library ----

export const listMediaCategoriesFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('properties.media.view')
  const companyId = ctx.activeCompanyId
  return withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.propertyMediaCategory.findMany({
      where: { OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])] },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    }),
  )
})

export const listPropertyMediaFn = createServerFn({ method: 'GET' })
  .validator(
    z
      .object({
        propertyId: UuidSchema.optional(),
        buildingId: UuidSchema.optional(),
        unitId: UuidSchema.optional(),
        approvalStatus: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED']).optional(),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.media.view')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.propertyMedia.findMany({
        where: {
          companyId,
          ...(data?.propertyId ? { propertyId: data.propertyId } : {}),
          ...(data?.buildingId ? { buildingId: data.buildingId } : {}),
          ...(data?.unitId ? { unitId: data.unitId } : {}),
          ...(data?.approvalStatus ? { approvalStatus: data.approvalStatus } : {}),
        },
        include: {
          category: true,
          property: { select: { code: true, nameEn: true } },
          building: { select: { code: true, nameEn: true } },
          unit: { select: { code: true, unitNumber: true } },
        },
        orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }, { createdAt: 'desc' }],
      }),
    )
  })

export const createPropertyMediaFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      categoryId: UuidSchema.optional().nullable(),
      targetType: z.enum(['PROPERTY', 'BUILDING', 'UNIT']),
      targetId: UuidSchema,
      mediaType: MediaTypeEnum.default('IMAGE'),
      fileAttachmentId: UuidSchema.optional().nullable(),
      externalUrl: z.string().url().optional().nullable(),
      titleEn: z.string().trim().max(200).optional(),
      titleAr: z.string().trim().max(200).optional(),
      altText: z.string().trim().max(255).optional(),
      displayOrder: z.number().int().min(0).default(0),
      isPrimary: z.boolean().default(false),
      visibility: MediaVisibilityEnum.default('INTERNAL'),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.media.upload')
    const companyId = requireCompanyContext(ctx)
    if (!data.fileAttachmentId && !data.externalUrl) {
      throw AppError.validation('Either an uploaded file or an external URL is required.')
    }
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const settings = await tx.companySettings.findUnique({
        where: { companyId },
        select: { requireMediaApproval: true },
      })
      const requiresAppr = settings?.requireMediaApproval ?? false

      if (data.isPrimary) {
        const whereTarget =
          data.targetType === 'PROPERTY'
            ? { propertyId: data.targetId }
            : data.targetType === 'BUILDING'
              ? { buildingId: data.targetId }
              : { unitId: data.targetId }
        await tx.propertyMedia.updateMany({
          where: { companyId, ...whereTarget, isPrimary: true },
          data: { isPrimary: false },
        })
      }

      const media = await tx.propertyMedia.create({
        data: {
          companyId,
          categoryId: data.categoryId ?? null,
          targetType: data.targetType,
          propertyId: data.targetType === 'PROPERTY' ? data.targetId : null,
          buildingId: data.targetType === 'BUILDING' ? data.targetId : null,
          unitId: data.targetType === 'UNIT' ? data.targetId : null,
          mediaType: data.mediaType,
          fileAttachmentId: data.fileAttachmentId ?? null,
          externalUrl: data.externalUrl ?? null,
          titleEn: data.titleEn ?? null,
          titleAr: data.titleAr ?? null,
          altText: data.altText ?? null,
          displayOrder: data.displayOrder,
          isPrimary: data.isPrimary,
          visibility: data.visibility,
          approvalStatus: requiresAppr ? 'PENDING_APPROVAL' : 'APPROVED',
          isPublished: false,
          uploadedByUserId: ctx.userProfileId,
        },
      })

      if (requiresAppr) {
        await tx.approvalRequest.create({
          data: {
            companyId,
            requestType: 'PROPERTY_MEDIA',
            entityType: 'property_media',
            entityId: media.id,
            payload: { titleEn: media.titleEn, mediaType: media.mediaType },
            requestedByUserId: ctx.userProfileId,
          },
        })
      }
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.media.upload',
        module: 'properties',
        entityType: 'property_media',
        entityId: media.id,
      })
      return { id: media.id }
    })
  })

export const reviewPropertyMediaFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, decision: z.enum(['APPROVE', 'REJECT']), reason: z.string().trim().max(400).optional() }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.media.approve')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.propertyMedia.updateMany({
        where: { companyId, id: data.id },
        data: {
          approvalStatus: data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          approvedByUserId: ctx.userProfileId,
          approvedAt: new Date(),
          isPublished: data.decision === 'REJECT' ? false : undefined,
          rejectionReason: data.decision === 'REJECT' ? (data.reason ?? null) : null,
        },
      })
      await tx.approvalRequest.updateMany({
        where: { companyId, entityType: 'property_media', entityId: data.id, status: 'PENDING' },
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

export const publishPropertyMediaFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      isPublished: z.boolean(),
      visibility: MediaVisibilityEnum.optional(),
      isPrimary: z.boolean().optional(),
      displayOrder: z.number().int().min(0).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('properties.media.publish')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const m = await tx.propertyMedia.findFirst({ where: { companyId, id: data.id } })
      if (!m) throw AppError.notFound('Media item not found.')
      const nextVisibility = data.visibility ?? m.visibility
      if (data.isPublished) {
        if (m.approvalStatus !== 'APPROVED') {
          throw AppError.domain('MEDIA_NOT_APPROVED', 'Unapproved media cannot be published.')
        }
        if (nextVisibility !== 'PUBLIC') {
          throw AppError.domain('MEDIA_INTERNAL', 'Set visibility to PUBLIC before publishing.')
        }
      }
      if (data.isPrimary) {
        const whereTarget =
          m.propertyId ? { propertyId: m.propertyId } : m.buildingId ? { buildingId: m.buildingId } : { unitId: m.unitId }
        await tx.propertyMedia.updateMany({
          where: { companyId, ...whereTarget, isPrimary: true },
          data: { isPrimary: false },
        })
      }
      await tx.propertyMedia.update({
        where: { id: m.id },
        data: {
          isPublished: data.isPublished,
          visibility: nextVisibility,
          ...(data.isPrimary !== undefined ? { isPrimary: data.isPrimary } : {}),
          ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
          publishedAt: data.isPublished ? new Date() : null,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'properties.media.publish',
        module: 'properties',
        entityType: 'property_media',
        entityId: m.id,
        newValues: data,
      })
      return { ok: true as const }
    })
  })

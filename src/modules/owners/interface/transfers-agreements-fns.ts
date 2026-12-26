import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { canUserApproveRecord } from '@/modules/properties/domain/validation-rules'
import {
  canTransitionTransferStatus,
  fromBasisPoints,
  toBasisPoints,
  validateTransferShare,
} from '../domain/validation-rules'
import {
  decNum,
  isoDate,
  isoTs,
  nextOwnerSeqCode,
  optDecNum,
  toRlsCtx,
} from '../application/owners-helpers'
import {
  CreateTransferSchema,
  DateStr,
  DistributionMethodEnum,
  OptionalDateStr,
  OwnerAgreementTypeEnum,
  UuidSchema,
} from './owners-schemas'

// ---- Ownership Transfers ----

export const listOwnershipTransfersFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.transfer.view')
  const companyId = requireCompanyContext(ctx)

  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const rows = await tx.ownershipTransfer.findMany({
      where: { companyId },
      include: {
        property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        building: { select: { id: true, code: true, nameEn: true } },
        unit: { select: { id: true, code: true, unitNumber: true } },
        currency: { select: { id: true, code: true, symbol: true } },
        createdBy: { select: { displayName: true, email: true } },
        approvedBy: { select: { displayName: true, email: true } },
        executedBy: { select: { displayName: true, email: true } },
        details: {
          include: {
            fromOwner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
            toOwner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return rows.map((t) => ({
      ...t,
      effectiveDate: isoDate(t.effectiveDate)!,
      entitlementCutoffDate: isoDate(t.entitlementCutoffDate),
      transferPrice: optDecNum(t.transferPrice),
      reviewedAt: isoTs(t.reviewedAt),
      approvedAt: isoTs(t.approvedAt),
      executedAt: isoTs(t.executedAt),
      completedAt: isoTs(t.completedAt),
      createdAt: t.createdAt.toISOString(),
      details: t.details.map((d) => ({
        ...d,
        transferredPercentage: decNum(d.transferredPercentage),
        beforePercentage: optDecNum(d.beforePercentage),
        afterPercentage: optDecNum(d.afterPercentage),
        allocatedPrice: optDecNum(d.allocatedPrice),
      })),
    }))
  })
})

export const createOwnershipTransferFn = createServerFn({ method: 'POST' })
  .validator(CreateTransferSchema)
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.transfer.create')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      // Validate available share for each transfer line that specifies a source ownership
      for (const line of data.lines) {
        const targetOwner = await tx.owner.findFirst({
          where: { companyId, id: line.toOwnerId, status: { not: 'ARCHIVED' } },
          select: { id: true },
        })
        if (!targetOwner) throw AppError.notFound('Destination owner not found or archived.')

        if (line.fromOwnershipId) {
          const src = await tx.propertyOwnership.findFirst({
            where: { companyId, id: line.fromOwnershipId, isActive: true },
          })
          if (!src) throw AppError.notFound('Source ownership share is not active.')
          const check = validateTransferShare(src.ownershipPercentage.toString(), line.transferredPercentage)
          if (!check.valid) {
            throw AppError.domain(
              'TRANSFER_EXCEEDS_SHARE',
              `Cannot transfer ${line.transferredPercentage}% — only ${check.availablePercentage}% is available.`,
            )
          }
        }
      }

      const transferNumber = await nextOwnerSeqCode(tx, companyId, 'transfer')
      const transfer = await tx.ownershipTransfer.create({
        data: {
          companyId,
          transferNumber,
          transferType: data.transferType,
          status: 'DRAFT',
          scopeLevel: data.scopeLevel,
          propertyId: data.propertyId,
          buildingId: data.scopeLevel === 'BUILDING' ? (data.buildingId ?? null) : null,
          unitId: data.scopeLevel === 'UNIT' ? (data.unitId ?? null) : null,
          effectiveDate: new Date(data.effectiveDate),
          entitlementCutoffDate: data.entitlementCutoffDate ? new Date(data.entitlementCutoffDate) : null,
          transferPrice: data.transferPrice ?? null,
          currencyId: data.currencyId ?? null,
          liabilitiesExcluded: data.liabilitiesExcluded,
          preserveActiveLeases: data.preserveActiveLeases,
          idempotencyKey: data.idempotencyKey,
          reason: data.reason ?? null,
          createdByUserId: ctx.userProfileId,
        },
      })

      for (const line of data.lines) {
        let beforePct: number | null = null
        let afterPct: number | null = null
        if (line.fromOwnershipId) {
          const src = await tx.propertyOwnership.findUnique({ where: { id: line.fromOwnershipId } })
          if (src) {
            beforePct = decNum(src.ownershipPercentage)
            afterPct = Number(
              fromBasisPoints(
                toBasisPoints(src.ownershipPercentage.toString()) - toBasisPoints(line.transferredPercentage),
              ),
            )
          }
        }
        await tx.ownershipTransferDetail.create({
          data: {
            companyId,
            transferId: transfer.id,
            fromOwnerId: line.fromOwnerId ?? null,
            toOwnerId: line.toOwnerId,
            fromOwnershipId: line.fromOwnershipId ?? null,
            rightType: line.rightType,
            transferredPercentage: line.transferredPercentage,
            beforePercentage: beforePct,
            afterPercentage: afterPct,
            allocatedPrice: line.allocatedPrice ?? null,
            notes: line.notes ?? null,
          },
        })
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.transfer.create',
        module: 'owners',
        entityType: 'ownership_transfer',
        entityId: transfer.id,
        newValues: { transferNumber, transferType: data.transferType, lines: data.lines.length },
      })
      return { id: transfer.id, transferNumber }
    })
  })

export const advanceOwnershipTransferFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      targetStatus: z.enum([
        'OWNERSHIP_VERIFICATION',
        'DOCUMENT_REVIEW',
        'PENDING_APPROVAL',
        'APPROVED',
        'REJECTED',
        'CANCELLED',
        'EXECUTED',
        'FINANCIAL_RECONCILIATION',
        'COMPLETED',
      ]),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const neededPerm =
      data.targetStatus === 'OWNERSHIP_VERIFICATION' || data.targetStatus === 'DOCUMENT_REVIEW'
        ? 'owners.transfer.review'
        : data.targetStatus === 'APPROVED' || data.targetStatus === 'REJECTED'
          ? 'owners.transfer.approve'
          : data.targetStatus === 'EXECUTED' || data.targetStatus === 'FINANCIAL_RECONCILIATION' || data.targetStatus === 'COMPLETED'
            ? 'owners.transfer.execute'
            : 'owners.transfer.create'

    const ctx = await requirePermission(neededPerm)
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const trf = await tx.ownershipTransfer.findFirst({
        where: { companyId, id: data.id },
        include: { details: true },
      })
      if (!trf) throw AppError.notFound('Transfer request not found.')
      if (!canTransitionTransferStatus(trf.status, data.targetStatus)) {
        throw AppError.domain(
          'INVALID_STATE',
          `Cannot move transfer from ${trf.status} to ${data.targetStatus}.`,
        )
      }

      // Segregation of Duties on approval
      if (data.targetStatus === 'APPROVED') {
        const ok = canUserApproveRecord({
          actorUserId: ctx.userProfileId,
          creatorUserId: trf.createdByUserId,
          isPlatformSuperAdmin: ctx.isPlatformSuperAdmin,
        })
        if (!ok) {
          throw AppError.domain(
            'SOD_VIOLATION',
            'The creator of an ownership transfer cannot self-approve it.',
          )
        }
      }

      // Atomic Execution: end old share(s) immutably, issue replacement remaining share (if partial), create recipient share(s)
      if (data.targetStatus === 'EXECUTED') {
        for (const d of trf.details) {
          if (d.fromOwnershipId) {
            const src = await tx.propertyOwnership.findFirst({
              where: { companyId, id: d.fromOwnershipId, isActive: true },
            })
            if (!src) throw AppError.notFound('Source ownership share is no longer active.')
            const check = validateTransferShare(src.ownershipPercentage.toString(), d.transferredPercentage.toString())
            if (!check.valid) {
              throw AppError.domain('TRANSFER_EXCEEDS_SHARE', `Transfer exceeds available share (${check.availablePercentage}%).`)
            }

            // Preserve historical record — end prior row without overwriting its original percentage
            await tx.propertyOwnership.update({
              where: { id: src.id },
              data: {
                isActive: false,
                verificationStatus: 'ENDED',
                effectiveTo: trf.effectiveDate,
                endedReason: `Transferred via ${trf.transferNumber}`,
              },
            })

            // Partial transfer: issue new active remainder share for seller
            if (check.remainingPercentage > 0) {
              const remainder = await tx.propertyOwnership.create({
                data: {
                  companyId,
                  scopeLevel: src.scopeLevel,
                  propertyId: src.propertyId,
                  buildingId: src.buildingId,
                  unitId: src.unitId,
                  ownerId: src.ownerId,
                  ownershipType: 'FRACTIONAL',
                  rightType: src.rightType,
                  ownershipGroupId: src.ownershipGroupId,
                  ownershipPercentage: check.remainingPercentage,
                  isPrimaryContact: src.isPrimaryContact,
                  verificationStatus: 'APPROVED',
                  sourceTransferId: trf.id,
                  effectiveFrom: trf.effectiveDate,
                  createdByUserId: ctx.userProfileId,
                  approvedByUserId: ctx.userProfileId,
                  approvedAt: new Date(),
                },
              })
              await tx.propertyOwnership.update({
                where: { id: src.id },
                data: { supersededByOwnershipId: remainder.id },
              })
            }
          }

          // Create new verified ownership record for recipient
          await tx.propertyOwnership.create({
            data: {
              companyId,
              scopeLevel: trf.scopeLevel,
              propertyId: trf.propertyId,
              buildingId: trf.buildingId,
              unitId: trf.unitId,
              ownerId: d.toOwnerId,
              ownershipType: Number(d.transferredPercentage) === 100 ? 'FULL' : 'FRACTIONAL',
              rightType: d.rightType,
              ownershipPercentage: d.transferredPercentage,
              verificationStatus: 'APPROVED',
              sourceTransferId: trf.id,
              effectiveFrom: trf.effectiveDate,
              createdByUserId: ctx.userProfileId,
              approvedByUserId: ctx.userProfileId,
              approvedAt: new Date(),
              notes: `Acquired via transfer ${trf.transferNumber}. Existing active leases preserved.`,
            },
          })
        }
      }

      await tx.ownershipTransfer.update({
        where: { id: trf.id },
        data: {
          status: data.targetStatus,
          ...(data.targetStatus === 'DOCUMENT_REVIEW' || data.targetStatus === 'OWNERSHIP_VERIFICATION'
            ? { reviewedByUserId: ctx.userProfileId, reviewedAt: new Date() }
            : {}),
          ...(data.targetStatus === 'APPROVED'
            ? { approvedByUserId: ctx.userProfileId, approvedAt: new Date() }
            : {}),
          ...(data.targetStatus === 'EXECUTED'
            ? { executedByUserId: ctx.userProfileId, executedAt: new Date() }
            : {}),
          ...(data.targetStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
          ...(data.targetStatus === 'REJECTED' ? { rejectionReason: data.reason ?? 'Rejected' } : {}),
        },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: `owners.transfer.${data.targetStatus.toLowerCase()}`,
        module: 'owners',
        entityType: 'ownership_transfer',
        entityId: trf.id,
        previousValues: { status: trf.status },
        newValues: { status: data.targetStatus },
        reason: data.reason ?? null,
      })

      return { ok: true as const }
    })
  })

export const reverseCompletedTransferFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      transferId: UuidSchema,
      reason: z.string().trim().min(5).max(500),
      effectiveDate: DateStr,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.transfer.reverse')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const orig = await tx.ownershipTransfer.findFirst({
        where: { companyId, id: data.transferId },
        include: { details: true },
      })
      if (!orig) throw AppError.notFound('Transfer not found.')
      if (orig.status !== 'COMPLETED') {
        throw AppError.domain('INVALID_STATE', 'Only COMPLETED transfers can be reversed.')
      }

      const revNo = await nextOwnerSeqCode(tx, companyId, 'transfer')
      const rev = await tx.ownershipTransfer.create({
        data: {
          companyId,
          transferNumber: revNo,
          transferType: 'OWNERSHIP_CORRECTION',
          status: 'DRAFT',
          scopeLevel: orig.scopeLevel,
          propertyId: orig.propertyId,
          buildingId: orig.buildingId,
          unitId: orig.unitId,
          effectiveDate: new Date(data.effectiveDate),
          reversalOfTransferId: orig.id,
          idempotencyKey: `rev-${orig.id}-${Date.now()}`,
          reason: `Reversal of ${orig.transferNumber}: ${data.reason}`,
          createdByUserId: ctx.userProfileId,
        },
      })

      for (const d of orig.details) {
        if (!d.fromOwnerId) continue
        await tx.ownershipTransferDetail.create({
          data: {
            companyId,
            transferId: rev.id,
            fromOwnerId: d.toOwnerId,
            toOwnerId: d.fromOwnerId,
            rightType: d.rightType,
            transferredPercentage: d.transferredPercentage,
            notes: `Controlled reversal line for ${orig.transferNumber}`,
          },
        })
      }

      await tx.ownershipTransfer.update({
        where: { id: orig.id },
        data: { status: 'REVERSED' },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.transfer.reverse',
        module: 'owners',
        entityType: 'ownership_transfer',
        entityId: orig.id,
        newValues: { reversalTransferId: rev.id, reversalNumber: revNo },
        reason: data.reason,
      })

      return { reversalTransferId: rev.id, transferNumber: revNo }
    })
  })

// ---- Owner Agreements, Immutable Versions, Distribution Rules & Signatures ----

export const listOwnerAgreementsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.agreement.view')
  const companyId = requireCompanyContext(ctx)

  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const rows = await tx.managementAgreement.findMany({
      where: { companyId },
      include: {
        branch: { select: { id: true, nameEn: true, nameAr: true } },
        parties: {
          include: { owner: { select: { id: true, code: true, nameEn: true, nameAr: true } } },
        },
        scopes: {
          include: {
            property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
            building: { select: { id: true, code: true, nameEn: true } },
            unit: { select: { id: true, code: true, unitNumber: true } },
          },
        },
        versions: {
          orderBy: { versionNo: 'desc' },
          include: {
            distributionRules: {
              include: {
                owner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
                currency: { select: { code: true, symbol: true } },
              },
            },
            signatures: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return rows.map((a) => ({
      ...a,
      startDate: isoDate(a.startDate)!,
      endDate: isoDate(a.endDate)!,
      maintenanceApprovalLimit: optDecNum(a.maintenanceApprovalLimit),
      approvedAt: isoTs(a.approvedAt),
      terminatedAt: isoTs(a.terminatedAt),
      versions: a.versions.map((v) => ({
        ...v,
        effectiveFrom: isoDate(v.effectiveFrom)!,
        effectiveTo: isoDate(v.effectiveTo),
        approvedAt: isoTs(v.approvedAt),
        createdAt: v.createdAt.toISOString(),
        distributionRules: v.distributionRules.map((dr) => ({
          ...dr,
          fixedPercentage: optDecNum(dr.fixedPercentage),
          fixedAmount: optDecNum(dr.fixedAmount),
          capAmount: optDecNum(dr.capAmount),
        })),
        signatures: v.signatures.map((s) => ({ ...s, signedAt: s.signedAt.toISOString() })),
      })),
    }))
  })
})

export const createOwnerAgreementFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      branchId: UuidSchema,
      agreementType: OwnerAgreementTypeEnum.default('OWNER_FINANCIAL'),
      titleEn: z.string().trim().min(3).max(200),
      titleAr: z.string().trim().min(3).max(200),
      startDate: DateStr,
      endDate: DateStr,
      isExclusive: z.boolean().default(true),
      autoRenew: z.boolean().default(false),
      allowOverlap: z.boolean().default(false),
      ownerApprovalRequired: z.boolean().default(true),
      maintenanceApprovalLimit: z.number().nonnegative().optional().nullable(),
      paymentSchedule: z.string().trim().max(60).optional(),
      termsSummary: z.string().trim().max(3000).optional(),
      propertyId: UuidSchema.optional(),
      ownerIds: z.array(UuidSchema).min(1),
      distributionRules: z
        .array(
          z.object({
            ownerId: UuidSchema,
            category: z.string().trim().min(2).max(60).default('RENTAL_INCOME'),
            method: DistributionMethodEnum,
            fixedPercentage: z.number().min(0).max(100).optional().nullable(),
            fixedAmount: z.number().nonnegative().optional().nullable(),
            priorityOrder: z.number().int().min(1).default(1),
            capAmount: z.number().nonnegative().optional().nullable(),
            currencyId: UuidSchema.optional().nullable(),
            customFormulaNote: z.string().trim().max(500).optional(),
          }),
        )
        .default([]),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.agreement.create')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const count = await tx.managementAgreement.count({ where: { companyId } })
      const agreementNumber = `MGA-${String(count + 1).padStart(4, '0')}-${Date.now().toString(36).slice(-3).toUpperCase()}`

      const agr = await tx.managementAgreement.create({
        data: {
          companyId,
          branchId: data.branchId,
          agreementNumber,
          agreementType: data.agreementType,
          titleEn: data.titleEn,
          titleAr: data.titleAr,
          startDate: new Date(data.startDate),
          endDate: new Date(data.endDate),
          isExclusive: data.isExclusive,
          autoRenew: data.autoRenew,
          allowOverlap: data.allowOverlap,
          ownerApprovalRequired: data.ownerApprovalRequired,
          maintenanceApprovalLimit: data.maintenanceApprovalLimit ?? null,
          paymentSchedule: data.paymentSchedule ?? 'MONTHLY',
          termsSummary: data.termsSummary ?? null,
          currentVersionNo: 1,
          status: 'DRAFT',
          approvalStatus: 'DRAFT',
          createdByUserId: ctx.userProfileId,
        },
      })

      const owners = await tx.owner.findMany({
        where: { companyId, id: { in: data.ownerIds } },
        select: { id: true, nameEn: true, email: true, phone: true },
      })
      for (const o of owners) {
        await tx.managementAgreementParty.create({
          data: {
            companyId,
            agreementId: agr.id,
            ownerId: o.id,
            partyRole: 'OWNER',
            partyName: o.nameEn,
            contactEmail: o.email,
            contactPhone: o.phone,
          },
        })
      }

      if (data.propertyId) {
        await tx.managementAgreementScope.create({
          data: {
            companyId,
            agreementId: agr.id,
            targetType: 'PROPERTY',
            propertyId: data.propertyId,
          },
        })
      }

      const ver = await tx.agreementVersion.create({
        data: {
          companyId,
          agreementId: agr.id,
          versionNo: 1,
          status: 'DRAFT',
          effectiveFrom: new Date(data.startDate),
          effectiveTo: new Date(data.endDate),
          termsJson: {
            agreementType: data.agreementType,
            titleEn: data.titleEn,
            titleAr: data.titleAr,
            maintenanceApprovalLimit: data.maintenanceApprovalLimit ?? null,
            paymentSchedule: data.paymentSchedule ?? 'MONTHLY',
            termsSummary: data.termsSummary ?? null,
          },
          changeSummary: 'Initial version',
          createdByUserId: ctx.userProfileId,
        },
      })

      if (data.distributionRules.length > 0) {
        await tx.agreementDistributionRule.createMany({
          data: data.distributionRules.map((dr) => ({
            companyId,
            agreementVersionId: ver.id,
            ownerId: dr.ownerId,
            category: dr.category,
            method: dr.method,
            fixedPercentage: dr.fixedPercentage ?? null,
            fixedAmount: dr.fixedAmount ?? null,
            priorityOrder: dr.priorityOrder,
            capAmount: dr.capAmount ?? null,
            currencyId: dr.currencyId ?? null,
            customFormulaNote: dr.customFormulaNote ?? null,
          })),
        })
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.agreement.create',
        module: 'owners',
        entityType: 'management_agreement',
        entityId: agr.id,
        newValues: { agreementNumber, agreementType: data.agreementType },
      })

      return { id: agr.id, versionId: ver.id, agreementNumber }
    })
  })

export const createAgreementVersionFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      agreementId: UuidSchema,
      effectiveFrom: DateStr,
      effectiveTo: OptionalDateStr,
      changeSummary: z.string().trim().min(5).max(1000),
      termsSummary: z.string().trim().max(3000).optional(),
      distributionRules: z
        .array(
          z.object({
            ownerId: UuidSchema,
            category: z.string().trim().min(2).max(60).default('RENTAL_INCOME'),
            method: DistributionMethodEnum,
            fixedPercentage: z.number().min(0).max(100).optional().nullable(),
            fixedAmount: z.number().nonnegative().optional().nullable(),
            priorityOrder: z.number().int().min(1).default(1),
            capAmount: z.number().nonnegative().optional().nullable(),
            currencyId: UuidSchema.optional().nullable(),
          }),
        )
        .default([]),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.agreement.update')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const agr = await tx.managementAgreement.findFirst({ where: { companyId, id: data.agreementId } })
      if (!agr) throw AppError.notFound('Agreement not found.')

      const nextVerNo = agr.currentVersionNo + 1
      const ver = await tx.agreementVersion.create({
        data: {
          companyId,
          agreementId: agr.id,
          versionNo: nextVerNo,
          status: 'DRAFT',
          effectiveFrom: new Date(data.effectiveFrom),
          effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
          termsJson: { termsSummary: data.termsSummary ?? agr.termsSummary ?? null },
          changeSummary: data.changeSummary,
          createdByUserId: ctx.userProfileId,
        },
      })
      if (data.distributionRules.length > 0) {
        await tx.agreementDistributionRule.createMany({
          data: data.distributionRules.map((dr) => ({
            companyId,
            agreementVersionId: ver.id,
            ...dr,
          })),
        })
      }
      await tx.managementAgreement.update({
        where: { id: agr.id },
        data: { currentVersionNo: nextVerNo },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.agreement.version_create',
        module: 'owners',
        entityType: 'agreement_version',
        entityId: ver.id,
        newValues: { agreementId: agr.id, versionNo: nextVerNo, changeSummary: data.changeSummary },
      })
      return { id: ver.id, versionNo: nextVerNo }
    })
  })

export const approveAgreementVersionFn = createServerFn({ method: 'POST' })
  .validator(z.object({ versionId: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.agreement.approve')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const ver = await tx.agreementVersion.findFirst({ where: { companyId, id: data.versionId } })
      if (!ver) throw AppError.notFound('Agreement version not found.')
      if (ver.status === 'APPROVED') throw AppError.domain('AGREEMENT_VERSION_IMMUTABLE', 'Version is already approved.')

      await tx.agreementVersion.update({
        where: { id: ver.id },
        data: { status: 'APPROVED', approvedByUserId: ctx.userProfileId, approvedAt: new Date() },
      })
      await tx.managementAgreement.update({
        where: { id: ver.agreementId },
        data: { status: 'ACTIVE', approvalStatus: 'APPROVED', approvedByUserId: ctx.userProfileId, approvedAt: new Date() },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.agreement.version_approve',
        module: 'owners',
        entityType: 'agreement_version',
        entityId: ver.id,
        newValues: { versionNo: ver.versionNo, status: 'APPROVED' },
      })
      return { ok: true as const }
    })
  })

export const terminateOwnerAgreementFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, reason: z.string().trim().min(5).max(500) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.agreement.terminate')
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
        action: 'owners.agreement.terminate',
        module: 'owners',
        entityType: 'management_agreement',
        entityId: data.id,
        reason: data.reason,
      })
      return { ok: true as const }
    })
  })

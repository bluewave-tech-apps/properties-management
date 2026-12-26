import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError, normalizePageRequest, pageOffset, toPage } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import {
  computeBlindIndex,
  decryptPii,
  sealPiiField,
} from '../domain/pii-crypto'
import {
  canTransitionOwnerStatus,
  evaluateOwnershipCompleteness,
  fromCents,
  toCents,
} from '../domain/validation-rules'
import {
  decNum,
  isoDate,
  isoTs,
  nextOwnerSeqCode,
  notifyOwnersModuleHolders,
  optDecNum,
  toRlsCtx,
} from '../application/owners-helpers'
import {
  DateStr,
  OptionalDateStr,
  OwnerAddressTypeEnum,
  OwnerClassificationEnum,
  OwnerContactTypeEnum,
  OwnerStatusEnum,
  OwnerTypeEnum,
  UpsertOwnerSchema,
  UuidSchema,
} from './owners-schemas'
import { generateGenericTableExcelBase64 } from '../application/statement-export-service'

// ---- Dashboard ----

export const getOwnersDashboardFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.dashboard.view')
  const companyId = requireCompanyContext(ctx)

  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const settings = await tx.companySettings.findUnique({
      where: { companyId },
      select: { ownerDocExpiryWarningDays: true, agreementExpiryWarningDays: true },
    })
    const now = new Date()
    const docWarn = new Date(now)
    docWarn.setDate(docWarn.getDate() + (settings?.ownerDocExpiryWarningDays ?? 30))
    const agrWarn = new Date(now)
    agrWarn.setDate(agrWarn.getDate() + (settings?.agreementExpiryWarningDays ?? 30))

    const [
      totalOwners,
      activeOwners,
      pendingVerification,
      managedProperties,
      activeAgreements,
      expiringAgreements,
      pendingTransfers,
      pendingPayouts,
      failedPayouts,
      expiringDocuments,
      openDisputes,
      byType,
      allActiveShares,
      entitlementRows,
      recentAudit,
      pendingApprovals,
    ] = await Promise.all([
      tx.owner.count({ where: { companyId, status: { not: 'ARCHIVED' } } }),
      tx.owner.count({ where: { companyId, status: 'ACTIVE' } }),
      tx.owner.count({ where: { companyId, status: 'PENDING_VERIFICATION' } }),
      tx.property.count({ where: { companyId, lifecycleStatus: { not: 'ARCHIVED' } } }),
      tx.managementAgreement.count({ where: { companyId, status: 'ACTIVE' } }),
      tx.managementAgreement.count({
        where: { companyId, status: 'ACTIVE', endDate: { lte: agrWarn, gte: now } },
      }),
      tx.ownershipTransfer.count({
        where: {
          companyId,
          status: { in: ['DRAFT', 'OWNERSHIP_VERIFICATION', 'DOCUMENT_REVIEW', 'PENDING_APPROVAL', 'APPROVED'] },
        },
      }),
      tx.ownerPayout.count({
        where: { companyId, status: { in: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PROCESSING'] } },
      }),
      tx.ownerPayout.count({ where: { companyId, status: 'FAILED' } }),
      tx.propertyDocument.count({
        where: {
          companyId,
          isArchived: false,
          targetType: { in: ['OWNER', 'TRANSFER', 'JOINT_GROUP'] },
          expiryDate: { not: null, lte: docWarn },
        },
      }),
      tx.ownershipDispute.count({
        where: { companyId, status: { in: ['OPEN', 'UNDER_REVIEW', 'ESCALATED'] } },
      }),
      tx.owner.groupBy({
        by: ['ownerType'],
        where: { companyId, status: { not: 'ARCHIVED' } },
        _count: { _all: true },
      }),
      tx.propertyOwnership.findMany({
        where: {
          companyId,
          isActive: true,
          rightType: 'LEGAL_OWNERSHIP',
          verificationStatus: { notIn: ['REJECTED', 'ENDED'] },
        },
        select: {
          scopeLevel: true,
          propertyId: true,
          buildingId: true,
          unitId: true,
          ownershipPercentage: true,
          verificationStatus: true,
        },
      }),
      tx.ownerEntitlement.findMany({
        where: { companyId, status: { in: ['PENDING', 'APPROVED', 'POSTED'] } },
        select: { netEntitlement: true },
      }),
      tx.auditLog.findMany({
        where: { companyId, module: 'owners' },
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
      tx.approvalRequest.count({
        where: {
          companyId,
          status: 'PENDING',
          requestType: {
            in: [
              'OWNER_VERIFICATION',
              'OWNER_MERGE',
              'OWNERSHIP_APPROVAL',
              'OWNERSHIP_TRANSFER',
              'OWNER_AGREEMENT',
              'OWNER_PAYOUT',
              'OWNER_PAYOUT_REVERSAL',
            ],
          },
        },
      }),
    ])

    // Compute verified vs incomplete ownership targets accurately
    const buckets = new Map<string, { pcts: number[]; allVerified: boolean }>()
    for (const s of allActiveShares) {
      const targetKey = `${s.scopeLevel}:${s.unitId ?? s.buildingId ?? s.propertyId}`
      const cur = buckets.get(targetKey) ?? { pcts: [], allVerified: true }
      cur.pcts.push(decNum(s.ownershipPercentage))
      if (s.verificationStatus !== 'VERIFIED' && s.verificationStatus !== 'APPROVED') {
        cur.allVerified = false
      }
      buckets.set(targetKey, cur)
    }

    let verifiedOwnershipTargets = 0
    let incompleteOwnershipTargets = 0
    for (const [, b] of buckets) {
      const c = evaluateOwnershipCompleteness(b.pcts)
      if (b.allVerified && (c.isExactComplete || c.isCompleteWithRoundingRemainder)) {
        verifiedOwnershipTargets += 1
      } else {
        incompleteOwnershipTargets += 1
      }
    }

    let outstandingCents = 0n
    for (const e of entitlementRows) {
      outstandingCents += toCents(e.netEntitlement.toString())
    }

    return {
      totalOwners,
      activeOwners,
      pendingVerification,
      managedProperties,
      verifiedOwnershipTargets,
      incompleteOwnershipTargets,
      pendingTransfers,
      activeAgreements,
      expiringAgreements,
      outstandingEntitlements: fromCents(outstandingCents),
      pendingPayouts,
      failedPayouts,
      expiringDocuments,
      openDisputes,
      pendingApprovals,
      distributionByType: byType.map((b) => ({ type: b.ownerType, count: b._count._all })),
      recentAudit: recentAudit.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
    }
  })
})

// ---- Configurable Legal Entity Types ----

export const listOwnerEntityTypesFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.owner.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.ownerEntityTypeConfig.findMany({
      where: { OR: [{ companyId: null }, { companyId }], isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    }),
  )
})

// ---- Owners CRUD, Duplicates, Lifecycle & Merge ----

export const listOwnersDirectoryFn = createServerFn({ method: 'GET' })
  .validator(
    z
      .object({
        search: z.string().trim().max(120).optional(),
        status: OwnerStatusEnum.optional(),
        ownerType: OwnerTypeEnum.optional(),
        classification: OwnerClassificationEnum.optional(),
        page: z.number().int().positive().default(1),
        pageSize: z.number().int().min(5).max(100).default(20),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.view')
    const companyId = requireCompanyContext(ctx)
    const req = normalizePageRequest({ page: data?.page ?? 1, pageSize: data?.pageSize ?? 20 })

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const where = {
        companyId,
        ...(data?.status ? { status: data.status } : {}),
        ...(data?.ownerType ? { ownerType: data.ownerType } : {}),
        ...(data?.classification ? { classification: data.classification } : {}),
        ...(data?.search
          ? {
              OR: [
                { nameEn: { contains: data.search, mode: 'insensitive' as const } },
                { nameAr: { contains: data.search, mode: 'insensitive' as const } },
                { code: { contains: data.search, mode: 'insensitive' as const } },
                { email: { contains: data.search, mode: 'insensitive' as const } },
                { phone: { contains: data.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      }

      const [total, items] = await Promise.all([
        tx.owner.count({ where }),
        tx.owner.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }],
          skip: pageOffset(req),
          take: req.pageSize,
          select: {
            id: true,
            code: true,
            ownerType: true,
            status: true,
            classification: true,
            nameEn: true,
            nameAr: true,
            email: true,
            phone: true,
            nationalOrRegMasked: true,
            taxRegistrationNoMasked: true,
            commercialRegistrationNoMasked: true,
            payoutPolicy: true,
            isActive: true,
            verifiedAt: true,
            mergedIntoOwnerId: true,
            createdAt: true,
            _count: {
              select: {
                ownerships: { where: { isActive: true } },
                documents: { where: { isArchived: false } },
                bankAccounts: { where: { isActive: true } },
              },
            },
          },
        }),
      ])

      return toPage(
        items.map((o) => ({
          ...o,
          verifiedAt: isoTs(o.verifiedAt),
          createdAt: o.createdAt.toISOString(),
        })),
        total,
        req,
      )
    })
  })

export const getOwnerDetailFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.view')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const owner = await tx.owner.findFirst({
        where: { companyId, id: data.id },
        include: {
          legalEntityType: { select: { id: true, nameEn: true, nameAr: true } },
          nationalityCountry: { select: { id: true, nameEn: true, nameAr: true, iso2: true } },
          contacts: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
          addresses: {
            include: {
              country: { select: { nameEn: true, nameAr: true } },
              city: { select: { nameEn: true, nameAr: true } },
            },
            orderBy: [{ isPrimary: 'desc' }],
          },
          bankAccounts: {
            where: { isActive: true },
            select: {
              id: true,
              bankName: true,
              branchName: true,
              accountHolderName: true,
              ibanMasked: true,
              accountNoMasked: true,
              swiftCode: true,
              isPrimary: true,
              verificationStatus: true,
              verifiedAt: true,
              rejectionReason: true,
              currency: { select: { id: true, code: true, symbol: true } },
            },
          },
          representatives: {
            where: { isActive: true },
            select: {
              id: true,
              fullNameEn: true,
              fullNameAr: true,
              roleTitle: true,
              email: true,
              phone: true,
              nationalIdMasked: true,
              poaNumber: true,
              scopeDescription: true,
              canSignAgreements: true,
              canApproveTransfers: true,
              canReceivePayouts: true,
              authorityLimit: true,
              effectiveFrom: true,
              effectiveTo: true,
            },
          },
          ownerships: {
            include: {
              property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
              building: { select: { id: true, code: true, nameEn: true, nameAr: true } },
              unit: { select: { id: true, code: true, unitNumber: true, nameEn: true } },
            },
            orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }],
          },
          communications: {
            include: { loggedBy: { select: { displayName: true, email: true } } },
            orderBy: { communicatedAt: 'desc' },
            take: 30,
          },
          documents: {
            where: { isArchived: false },
            include: { documentType: { select: { nameEn: true, nameAr: true } } },
            orderBy: { createdAt: 'desc' },
          },
        },
      })
      if (!owner) throw AppError.notFound('Owner not found.')

      const [agreementParties, recentAudit, ledgerSummary] = await Promise.all([
        tx.managementAgreementParty.findMany({
          where: { companyId, ownerId: owner.id },
          include: {
            agreement: {
              select: {
                id: true,
                agreementNumber: true,
                titleEn: true,
                titleAr: true,
                agreementType: true,
                status: true,
                startDate: true,
                endDate: true,
              },
            },
          },
        }),
        tx.auditLog.findMany({
          where: { companyId, entityType: 'owner', entityId: owner.id },
          orderBy: { createdAt: 'desc' },
          take: 25,
        }),
        tx.ownerLedgerEntry.findMany({
          where: { companyId, ownerId: owner.id },
          select: { basis: true, entryType: true, debitAmount: true, creditAmount: true },
        }),
      ])

      let accrued = 0n
      let collected = 0n
      let payouts = 0n
      let balance = 0n
      for (const l of ledgerSummary) {
        const net = toCents(l.creditAmount.toString()) - toCents(l.debitAmount.toString())
        balance += net
        if (l.basis === 'ACCRUED' && (l.entryType === 'RENTAL_INCOME' || l.entryType === 'OTHER_INCOME')) {
          accrued += net
        }
        if (l.basis !== 'ACCRUED' && (l.entryType === 'RENTAL_INCOME' || l.entryType === 'OTHER_INCOME')) {
          collected += net
        }
        if (l.entryType === 'OWNER_PAYOUT') payouts += toCents(l.debitAmount.toString())
      }

      // Never return encrypted ciphertext columns to client UI
      return {
        id: owner.id,
        code: owner.code,
        ownerType: owner.ownerType,
        status: owner.status,
        classification: owner.classification,
        legalEntityType: owner.legalEntityType,
        nameEn: owner.nameEn,
        nameAr: owner.nameAr,
        email: owner.email,
        phone: owner.phone,
        nationalOrRegMasked: owner.nationalOrRegMasked,
        hasEncryptedNationalId: Boolean(owner.nationalIdEncrypted),
        hasEncryptedPassport: Boolean(owner.passportNoEncrypted),
        taxRegistrationNoMasked: owner.taxRegistrationNoMasked,
        commercialRegistrationNoMasked: owner.commercialRegistrationNoMasked,
        nationalityCountry: owner.nationalityCountry,
        dateOfBirth: isoDate(owner.dateOfBirth),
        preferredLocale: owner.preferredLocale,
        payoutPolicy: owner.payoutPolicy,
        payoutThresholdAmount: optDecNum(owner.payoutThresholdAmount),
        isActive: owner.isActive,
        notes: owner.notes,
        verifiedAt: isoTs(owner.verifiedAt),
        rejectionReason: owner.rejectionReason,
        suspendedReason: owner.suspendedReason,
        archivedReason: owner.archivedReason,
        mergedIntoOwnerId: owner.mergedIntoOwnerId,
        createdAt: owner.createdAt.toISOString(),
        contacts: owner.contacts,
        addresses: owner.addresses,
        bankAccounts: owner.bankAccounts.map((b) => ({ ...b, verifiedAt: isoTs(b.verifiedAt) })),
        representatives: owner.representatives.map((r) => ({
          ...r,
          authorityLimit: optDecNum(r.authorityLimit),
          effectiveFrom: isoDate(r.effectiveFrom)!,
          effectiveTo: isoDate(r.effectiveTo),
        })),
        ownerships: owner.ownerships.map((s) => ({
          ...s,
          ownershipPercentage: decNum(s.ownershipPercentage),
          effectiveFrom: isoDate(s.effectiveFrom)!,
          effectiveTo: isoDate(s.effectiveTo),
        })),
        agreements: agreementParties.map((ap) => ({
          ...ap.agreement,
          startDate: isoDate(ap.agreement.startDate)!,
          endDate: isoDate(ap.agreement.endDate)!,
        })),
        documents: owner.documents.map((d) => ({
          ...d,
          issueDate: isoDate(d.issueDate),
          expiryDate: isoDate(d.expiryDate),
        })),
        communications: owner.communications.map((c) => ({
          ...c,
          communicatedAt: c.communicatedAt.toISOString(),
        })),
        financialSummary: {
          accruedTotal: fromCents(accrued),
          collectedTotal: fromCents(collected),
          payoutsTotal: fromCents(payouts),
          netBalance: fromCents(balance),
        },
        recentAudit: recentAudit.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
      }
    })
  })

export const upsertOwnerFn = createServerFn({ method: 'POST' })
  .validator(UpsertOwnerSchema)
  .handler(async ({ data }) => {
    const isEdit = Boolean(data.id)
    const ctx = await requirePermission(isEdit ? 'owners.owner.update' : 'owners.owner.create')
    const companyId = requireCompanyContext(ctx)

    const nidSealed = data.nationalId ? sealPiiField(data.nationalId, 'id') : null
    const passSealed = data.passportNo ? sealPiiField(data.passportNo, 'id') : null
    const taxSealed = data.taxRegistrationNo ? sealPiiField(data.taxRegistrationNo, 'id') : null
    const crSealed = data.commercialRegistrationNo ? sealPiiField(data.commercialRegistrationNo, 'id') : null

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      // Blind-index duplicate detection
      const dupOr = [
        ...(nidSealed?.hash ? [{ nationalIdHash: nidSealed.hash }] : []),
        ...(passSealed?.hash ? [{ passportNoHash: passSealed.hash }] : []),
        ...(taxSealed?.hash ? [{ taxRegistrationNoHash: taxSealed.hash }] : []),
        ...(crSealed?.hash ? [{ commercialRegistrationNoHash: crSealed.hash }] : []),
      ]
      if (dupOr.length > 0 && !data.allowDuplicateOverride) {
        const dup = await tx.owner.findFirst({
          where: {
            companyId,
            status: { not: 'ARCHIVED' },
            ...(data.id ? { id: { not: data.id } } : {}),
            OR: dupOr,
          },
          select: { id: true, code: true, nameEn: true },
        })
        if (dup) {
          throw AppError.domain(
            'OWNER_DUPLICATE_DETECTED',
            `Possible duplicate owner detected: ${dup.nameEn} (${dup.code}). Review and merge or confirm override.`,
            JSON.stringify(dup),
          )
        }
      }

      if (data.id) {
        const existing = await tx.owner.findFirst({ where: { companyId, id: data.id } })
        if (!existing) throw AppError.notFound('Owner not found.')
        if (existing.status === 'ARCHIVED') {
          throw AppError.domain('OWNER_ARCHIVED', 'Archived owners cannot be edited.')
        }

        const updated = await tx.owner.update({
          where: { id: existing.id },
          data: {
            ownerType: data.ownerType,
            classification: data.classification,
            legalEntityTypeId: data.legalEntityTypeId ?? null,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            email: data.email || null,
            phone: data.phone ?? null,
            nationalityCountryId: data.nationalityCountryId ?? null,
            dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
            preferredLocale: data.preferredLocale,
            payoutPolicy: data.payoutPolicy,
            payoutThresholdAmount: data.payoutThresholdAmount ?? null,
            notes: data.notes ?? null,
            ...(nidSealed?.encrypted
              ? {
                  nationalIdEncrypted: nidSealed.encrypted,
                  nationalIdHash: nidSealed.hash,
                  nationalOrRegMasked: nidSealed.masked,
                }
              : {}),
            ...(passSealed?.encrypted
              ? { passportNoEncrypted: passSealed.encrypted, passportNoHash: passSealed.hash }
              : {}),
            ...(taxSealed?.encrypted
              ? {
                  taxRegistrationNoEncrypted: taxSealed.encrypted,
                  taxRegistrationNoHash: taxSealed.hash,
                  taxRegistrationNoMasked: taxSealed.masked,
                }
              : {}),
            ...(crSealed?.encrypted
              ? {
                  commercialRegistrationNoEncrypted: crSealed.encrypted,
                  commercialRegistrationNoHash: crSealed.hash,
                  commercialRegistrationNoMasked: crSealed.masked,
                }
              : {}),
          },
        })
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'owners.owner.update',
          module: 'owners',
          entityType: 'owner',
          entityId: updated.id,
          previousValues: { nameEn: existing.nameEn, classification: existing.classification },
          newValues: { nameEn: updated.nameEn, classification: updated.classification },
        })
        return { id: updated.id, code: updated.code }
      }

      const settings = await tx.companySettings.findUnique({
        where: { companyId },
        select: { requireOwnerVerification: true },
      })
      const code = await nextOwnerSeqCode(tx, companyId, 'owner')
      const initialStatus = settings?.requireOwnerVerification === false ? 'ACTIVE' : 'DRAFT'

      const created = await tx.owner.create({
        data: {
          companyId,
          code,
          ownerType: data.ownerType,
          classification: data.classification,
          status: initialStatus,
          legalEntityTypeId: data.legalEntityTypeId ?? null,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          email: data.email || null,
          phone: data.phone ?? null,
          nationalOrRegMasked: nidSealed?.masked ?? crSealed?.masked ?? null,
          nationalIdEncrypted: nidSealed?.encrypted ?? null,
          nationalIdHash: nidSealed?.hash ?? null,
          passportNoEncrypted: passSealed?.encrypted ?? null,
          passportNoHash: passSealed?.hash ?? null,
          taxRegistrationNoEncrypted: taxSealed?.encrypted ?? null,
          taxRegistrationNoMasked: taxSealed?.masked ?? null,
          taxRegistrationNoHash: taxSealed?.hash ?? null,
          commercialRegistrationNoEncrypted: crSealed?.encrypted ?? null,
          commercialRegistrationNoMasked: crSealed?.masked ?? null,
          commercialRegistrationNoHash: crSealed?.hash ?? null,
          nationalityCountryId: data.nationalityCountryId ?? null,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          preferredLocale: data.preferredLocale,
          payoutPolicy: data.payoutPolicy,
          payoutThresholdAmount: data.payoutThresholdAmount ?? null,
          notes: data.notes ?? null,
          createdByUserId: ctx.userProfileId,
        },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.owner.create',
        module: 'owners',
        entityType: 'owner',
        entityId: created.id,
        newValues: { code, ownerType: data.ownerType, nameEn: data.nameEn },
      })
      return { id: created.id, code: created.code }
    })
  })

export const changeOwnerStatusFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      targetStatus: OwnerStatusEnum,
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const neededPerm =
      data.targetStatus === 'ACTIVE' || data.targetStatus === 'REJECTED'
        ? 'owners.owner.verify'
        : data.targetStatus === 'SUSPENDED'
          ? 'owners.owner.suspend'
          : data.targetStatus === 'ARCHIVED'
            ? 'owners.owner.archive'
            : 'owners.owner.update'
    const ctx = await requirePermission(neededPerm)
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const owner = await tx.owner.findFirst({ where: { companyId, id: data.ownerId } })
      if (!owner) throw AppError.notFound('Owner not found.')
      if (!canTransitionOwnerStatus(owner.status, data.targetStatus)) {
        throw AppError.domain(
          'INVALID_STATE',
          `Cannot transition owner from ${owner.status} to ${data.targetStatus}.`,
        )
      }
      await tx.owner.update({
        where: { id: owner.id },
        data: {
          status: data.targetStatus,
          isActive: data.targetStatus !== 'ARCHIVED' && data.targetStatus !== 'INACTIVE',
          ...(data.targetStatus === 'ACTIVE'
            ? { verifiedByUserId: ctx.userProfileId, verifiedAt: new Date(), rejectionReason: null }
            : {}),
          ...(data.targetStatus === 'REJECTED' ? { rejectionReason: data.reason ?? 'Rejected' } : {}),
          ...(data.targetStatus === 'SUSPENDED'
            ? { suspendedReason: data.reason ?? 'Suspended', suspendedAt: new Date() }
            : {}),
          ...(data.targetStatus === 'ARCHIVED'
            ? { archivedReason: data.reason ?? 'Archived', archivedAt: new Date() }
            : {}),
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: `owners.owner.status_${data.targetStatus.toLowerCase()}`,
        module: 'owners',
        entityType: 'owner',
        entityId: owner.id,
        previousValues: { status: owner.status },
        newValues: { status: data.targetStatus },
        reason: data.reason ?? null,
      })
      if (data.targetStatus === 'PENDING_VERIFICATION') {
        await notifyOwnersModuleHolders(tx, {
          companyId,
          permissionCode: 'owners.owner.verify',
          excludeUserProfileId: ctx.userProfileId,
          category: 'owner_verification',
          titleEn: 'Owner Pending Verification',
          titleAr: 'مالك بانتظار التحقق',
          bodyEn: `${owner.nameEn} (${owner.code}) was submitted for verification.`,
          bodyAr: `تم إرسال بيانات المالك ${owner.nameAr} (${owner.code}) للتحقق.`,
          actionUrl: `/admin/owners/${owner.id}`,
        })
      }
      return { ok: true as const }
    })
  })

export const revealOwnerPiiFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      field: z.enum(['nationalId', 'passportNo', 'taxRegistrationNo', 'commercialRegistrationNo']),
      reason: z.string().trim().min(5).max(300),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.pii_view')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const owner = await tx.owner.findFirst({ where: { companyId, id: data.ownerId } })
      if (!owner) throw AppError.notFound('Owner not found.')
      const encMap = {
        nationalId: owner.nationalIdEncrypted,
        passportNo: owner.passportNoEncrypted,
        taxRegistrationNo: owner.taxRegistrationNoEncrypted,
        commercialRegistrationNo: owner.commercialRegistrationNoEncrypted,
      }
      const cipher = encMap[data.field]
      if (!cipher) return { value: null }
      const value = decryptPii(cipher)

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.owner.pii_reveal',
        module: 'owners',
        entityType: 'owner',
        entityId: owner.id,
        newValues: { field: data.field },
        reason: data.reason,
      })
      return { value }
    })
  })

export const mergeOwnersFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      sourceOwnerId: UuidSchema,
      targetOwnerId: UuidSchema,
      reason: z.string().trim().min(5).max(500),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.merge')
    const companyId = requireCompanyContext(ctx)
    if (data.sourceOwnerId === data.targetOwnerId) {
      throw AppError.validation('Source and target owner must be different.')
    }

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const [source, target] = await Promise.all([
        tx.owner.findFirst({ where: { companyId, id: data.sourceOwnerId } }),
        tx.owner.findFirst({ where: { companyId, id: data.targetOwnerId } }),
      ])
      if (!source || !target) throw AppError.notFound('Source or target owner not found.')
      if (source.status === 'ARCHIVED') throw AppError.domain('OWNER_ARCHIVED', 'Source owner is already archived.')
      if (target.status === 'ARCHIVED') throw AppError.domain('OWNER_ARCHIVED', 'Target owner cannot be archived.')

      // Reassign only mutable/non-finalized operational records; preserve immutable historical rows
      const [contactsMoved, commsMoved, draftsMoved] = await Promise.all([
        tx.ownerContact.updateMany({ where: { companyId, ownerId: source.id, isPrimary: false }, data: { ownerId: target.id } }),
        tx.ownerAddress.updateMany({ where: { companyId, ownerId: source.id, isPrimary: false }, data: { ownerId: target.id } }),
        tx.propertyOwnership.updateMany({
          where: { companyId, ownerId: source.id, verificationStatus: 'DRAFT' },
          data: { ownerId: target.id },
        }),
      ])

      await tx.owner.update({
        where: { id: source.id },
        data: {
          status: 'ARCHIVED',
          isActive: false,
          mergedIntoOwnerId: target.id,
          archivedAt: new Date(),
          archivedReason: `Merged into ${target.code}: ${data.reason}`,
        },
      })

      const summary = {
        nonPrimaryContactsMoved: contactsMoved.count,
        nonPrimaryAddressesMoved: commsMoved.count,
        draftOwnershipsMoved: draftsMoved.count,
        historicalRecordsPreservedOnSource: true,
      }

      const log = await tx.ownerMergeLog.create({
        data: {
          companyId,
          sourceOwnerId: source.id,
          targetOwnerId: target.id,
          reassignedSummary: summary,
          reason: data.reason,
          mergedByUserId: ctx.userProfileId,
        },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.owner.merge',
        module: 'owners',
        entityType: 'owner',
        entityId: source.id,
        newValues: { targetOwnerId: target.id, summary },
        reason: data.reason,
      })

      return { mergeLogId: log.id, summary }
    })
  })

// ---- Contacts, Addresses, Bank Accounts, Representatives, Communications ----

export const addOwnerContactFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      contactType: OwnerContactTypeEnum,
      label: z.string().trim().max(80).optional(),
      value: z.string().trim().min(3).max(255),
      isPrimary: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      if (data.isPrimary) {
        await tx.ownerContact.updateMany({
          where: { companyId, ownerId: data.ownerId, contactType: data.contactType, isPrimary: true },
          data: { isPrimary: false },
        })
      }
      return tx.ownerContact.create({ data: { companyId, ...data } })
    })
  })

export const addOwnerAddressFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      addressType: OwnerAddressTypeEnum.default('MAILING'),
      label: z.string().trim().max(80).optional(),
      countryId: UuidSchema,
      cityId: UuidSchema.optional().nullable(),
      district: z.string().trim().max(140).optional(),
      addressLine1: z.string().trim().min(3).max(255),
      addressLine2: z.string().trim().max(255).optional(),
      postalCode: z.string().trim().max(30).optional(),
      isPrimary: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      if (data.isPrimary) {
        await tx.ownerAddress.updateMany({
          where: { companyId, ownerId: data.ownerId, isPrimary: true },
          data: { isPrimary: false },
        })
      }
      return tx.ownerAddress.create({ data: { companyId, ...data } })
    })
  })

export const addOwnerBankAccountFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      bankName: z.string().trim().min(2).max(160),
      branchName: z.string().trim().max(160).optional(),
      accountHolderName: z.string().trim().min(2).max(200),
      iban: z.string().trim().min(8).max(40).optional(),
      accountNo: z.string().trim().min(4).max(40).optional(),
      swiftCode: z.string().trim().max(20).optional(),
      currencyId: UuidSchema,
      isPrimary: z.boolean().default(false),
      proofDocumentId: UuidSchema.optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.bank_account.manage')
    const companyId = requireCompanyContext(ctx)
    const ibanSealed = sealPiiField(data.iban, 'iban')
    const acctSealed = sealPiiField(data.accountNo, 'id')

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      if (data.isPrimary) {
        await tx.ownerBankAccount.updateMany({
          where: { companyId, ownerId: data.ownerId, currencyId: data.currencyId, isPrimary: true },
          data: { isPrimary: false },
        })
      }
      const created = await tx.ownerBankAccount.create({
        data: {
          companyId,
          ownerId: data.ownerId,
          bankName: data.bankName,
          branchName: data.branchName ?? null,
          accountHolderName: data.accountHolderName,
          ibanEncrypted: ibanSealed.encrypted,
          ibanMasked: ibanSealed.masked,
          ibanHash: ibanSealed.hash,
          accountNoEncrypted: acctSealed.encrypted,
          accountNoMasked: acctSealed.masked,
          swiftCode: data.swiftCode ?? null,
          currencyId: data.currencyId,
          isPrimary: data.isPrimary,
          proofDocumentId: data.proofDocumentId ?? null,
        },
        select: { id: true, bankName: true, ibanMasked: true, verificationStatus: true },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.bank_account.create',
        module: 'owners',
        entityType: 'owner_bank_account',
        entityId: created.id,
        newValues: { ownerId: data.ownerId, bankName: data.bankName, ibanMasked: created.ibanMasked },
      })
      return created
    })
  })

export const verifyOwnerBankAccountFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      decision: z.enum(['VERIFIED', 'REJECTED', 'SUSPENDED']),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.bank_account.verify')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const updated = await tx.ownerBankAccount.updateMany({
        where: { companyId, id: data.id },
        data: {
          verificationStatus: data.decision,
          verifiedByUserId: ctx.userProfileId,
          verifiedAt: new Date(),
          rejectionReason: data.decision === 'REJECTED' ? (data.reason ?? 'Rejected') : null,
        },
      })
      if (updated.count === 0) throw AppError.notFound('Bank account not found.')
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.bank_account.verify',
        module: 'owners',
        entityType: 'owner_bank_account',
        entityId: data.id,
        newValues: { decision: data.decision },
        reason: data.reason ?? null,
      })
      return { ok: true as const }
    })
  })

export const addOwnerRepresentativeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      fullNameEn: z.string().trim().min(2).max(200),
      fullNameAr: z.string().trim().max(200).optional(),
      roleTitle: z.string().trim().max(120).optional(),
      email: z.string().email().optional().or(z.literal('')),
      phone: z.string().trim().max(40).optional(),
      nationalId: z.string().trim().max(60).optional(),
      poaNumber: z.string().trim().max(100).optional(),
      poaDocumentId: UuidSchema.optional().nullable(),
      scopeDescription: z.string().trim().max(1000).optional(),
      canSignAgreements: z.boolean().default(false),
      canApproveTransfers: z.boolean().default(false),
      canReceivePayouts: z.boolean().default(false),
      authorityLimit: z.number().nonnegative().optional().nullable(),
      effectiveFrom: DateStr,
      effectiveTo: OptionalDateStr,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.representative.manage')
    const companyId = requireCompanyContext(ctx)
    const sealed = sealPiiField(data.nationalId, 'id')
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const rep = await tx.ownerRepresentative.create({
        data: {
          companyId,
          ownerId: data.ownerId,
          fullNameEn: data.fullNameEn,
          fullNameAr: data.fullNameAr ?? null,
          roleTitle: data.roleTitle ?? null,
          email: data.email || null,
          phone: data.phone ?? null,
          nationalIdEncrypted: sealed.encrypted,
          nationalIdMasked: sealed.masked,
          poaNumber: data.poaNumber ?? null,
          poaDocumentId: data.poaDocumentId ?? null,
          scopeDescription: data.scopeDescription ?? null,
          canSignAgreements: data.canSignAgreements,
          canApproveTransfers: data.canApproveTransfers,
          canReceivePayouts: data.canReceivePayouts,
          authorityLimit: data.authorityLimit ?? null,
          effectiveFrom: new Date(data.effectiveFrom),
          effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
        },
        select: { id: true, fullNameEn: true },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.representative.create',
        module: 'owners',
        entityType: 'owner_representative',
        entityId: rep.id,
        newValues: { ownerId: data.ownerId, fullNameEn: data.fullNameEn, poaNumber: data.poaNumber },
      })
      return rep
    })
  })

export const logOwnerCommunicationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      channel: z.enum(['EMAIL', 'PHONE', 'WHATSAPP', 'MEETING', 'LETTER', 'PORTAL']),
      direction: z.enum(['INBOUND', 'OUTBOUND']),
      subject: z.string().trim().min(2).max(200),
      body: z.string().trim().min(2).max(4000),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.update')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.ownerCommunication.create({
        data: { companyId, ...data, loggedByUserId: ctx.userProfileId },
      }),
    )
  })

export const checkDuplicateOwnerHashFn = createServerFn({ method: 'POST' })
  .validator(z.object({ identifier: z.string().trim().min(3).max(80) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.owner.view')
    const companyId = requireCompanyContext(ctx)
    const hash = computeBlindIndex(data.identifier)
    if (!hash) return []
    return withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.owner.findMany({
        where: {
          companyId,
          status: { not: 'ARCHIVED' },
          OR: [
            { nationalIdHash: hash },
            { passportNoHash: hash },
            { taxRegistrationNoHash: hash },
            { commercialRegistrationNoHash: hash },
          ],
        },
        select: { id: true, code: true, nameEn: true, nameAr: true, status: true },
      }),
    )
  })

export const exportOwnersExcelFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.report.export')
  const companyId = requireCompanyContext(ctx)
  const owners = await withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.owner.findMany({
      where: { companyId, status: { not: 'ARCHIVED' } },
      orderBy: { code: 'asc' },
      select: {
        code: true,
        nameEn: true,
        nameAr: true,
        ownerType: true,
        classification: true,
        status: true,
        email: true,
        phone: true,
        payoutPolicy: true,
      },
    }),
  )
  return generateGenericTableExcelBase64({
    sheetName: 'Owners',
    fileName: `owners-export-${new Date().toISOString().slice(0, 10)}.xlsx`,
    columns: [
      { header: 'Code', key: 'code', width: 16 },
      { header: 'Name (EN)', key: 'nameEn', width: 28 },
      { header: 'Name (AR)', key: 'nameAr', width: 28 },
      { header: 'Type', key: 'ownerType', width: 16 },
      { header: 'Classification', key: 'classification', width: 18 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Phone', key: 'phone', width: 18 },
      { header: 'Payout Policy', key: 'payoutPolicy', width: 18 },
    ],
    rows: owners,
  })
})

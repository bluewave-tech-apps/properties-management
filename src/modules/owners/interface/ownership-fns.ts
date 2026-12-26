import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import {
  evaluateJointOwnershipVotes,
  evaluateOwnershipCompleteness,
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
  CreateOwnershipShareSchema,
  DateStr,
  JointApprovalPolicyEnum,
  OwnershipScopeLevelEnum,
  RealRightTypeEnum,
  UuidSchema,
} from './owners-schemas'

// ---- Ownership Registry (Property / Building / Unit) ----

export const listOwnershipRegistryFn = createServerFn({ method: 'GET' })
  .validator(
    z
      .object({
        propertyId: UuidSchema.optional(),
        ownerId: UuidSchema.optional(),
        scopeLevel: OwnershipScopeLevelEnum.optional(),
        rightType: RealRightTypeEnum.optional(),
        includeHistory: z.boolean().default(false),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.share.view')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const shares = await tx.propertyOwnership.findMany({
        where: {
          companyId,
          ...(data?.includeHistory ? {} : { isActive: true }),
          ...(data?.propertyId ? { propertyId: data.propertyId } : {}),
          ...(data?.ownerId ? { ownerId: data.ownerId } : {}),
          ...(data?.scopeLevel ? { scopeLevel: data.scopeLevel } : {}),
          ...(data?.rightType ? { rightType: data.rightType } : {}),
        },
        include: {
          owner: { select: { id: true, code: true, nameEn: true, nameAr: true, ownerType: true, status: true } },
          property: { select: { id: true, code: true, nameEn: true, nameAr: true, ownershipScopeMode: true } },
          building: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          unit: { select: { id: true, code: true, unitNumber: true, nameEn: true, nameAr: true } },
          ownershipGroup: { select: { id: true, code: true, nameEn: true, approvalPolicy: true } },
        },
        orderBy: [{ propertyId: 'asc' }, { scopeLevel: 'asc' }, { isActive: 'desc' }, { effectiveFrom: 'desc' }],
      })

      // Group active shares by (scopeLevel, targetId, rightType) to compute completeness alerts
      const groups = new Map<
        string,
        {
          key: string
          scopeLevel: string
          propertyId: string
          buildingId: string | null
          unitId: string | null
          targetLabelEn: string
          targetLabelAr: string
          rightType: string
          shares: typeof shares
        }
      >()
      for (const s of shares) {
        const targetId = s.unitId ?? s.buildingId ?? s.propertyId
        const key = `${s.scopeLevel}:${targetId}:${s.rightType}`
        const targetLabelEn =
          s.scopeLevel === 'UNIT' && s.unit
            ? `${s.property.nameEn} / ${s.unit.unitNumber}`
            : s.scopeLevel === 'BUILDING' && s.building
              ? `${s.property.nameEn} / ${s.building.nameEn}`
              : s.property.nameEn
        const targetLabelAr =
          s.scopeLevel === 'UNIT' && s.unit
            ? `${s.property.nameAr} / ${s.unit.unitNumber}`
            : s.scopeLevel === 'BUILDING' && s.building
              ? `${s.property.nameAr} / ${s.building.nameAr}`
              : s.property.nameAr
        const existing = groups.get(key) ?? {
          key,
          scopeLevel: s.scopeLevel,
          propertyId: s.propertyId,
          buildingId: s.buildingId,
          unitId: s.unitId,
          targetLabelEn,
          targetLabelAr,
          rightType: s.rightType,
          shares: [],
        }
        existing.shares.push(s)
        groups.set(key, existing)
      }

      return [...groups.values()].map((g) => {
        const activeShares = g.shares.filter(
          (s) => s.isActive && s.verificationStatus !== 'REJECTED' && s.verificationStatus !== 'ENDED',
        )
        const completeness = evaluateOwnershipCompleteness(
          activeShares.map((s) => s.ownershipPercentage.toString()),
        )
        return {
          ...g,
          completeness,
          shares: g.shares.map((s) => ({
            id: s.id,
            scopeLevel: s.scopeLevel,
            ownershipType: s.ownershipType,
            rightType: s.rightType,
            ownershipPercentage: decNum(s.ownershipPercentage),
            isPrimaryContact: s.isPrimaryContact,
            verificationStatus: s.verificationStatus,
            isActive: s.isActive,
            effectiveFrom: isoDate(s.effectiveFrom)!,
            effectiveTo: isoDate(s.effectiveTo),
            endedReason: s.endedReason,
            verifiedAt: isoTs(s.verifiedAt),
            approvedAt: isoTs(s.approvedAt),
            rejectionReason: s.rejectionReason,
            owner: s.owner,
            ownershipGroup: s.ownershipGroup,
          })),
        }
      })
    })
  })

export const createOwnershipShareFn = createServerFn({ method: 'POST' })
  .validator(CreateOwnershipShareSchema)
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.share.create')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const created = await tx.propertyOwnership.create({
        data: {
          companyId,
          scopeLevel: data.scopeLevel,
          propertyId: data.propertyId,
          buildingId: data.scopeLevel === 'BUILDING' ? (data.buildingId ?? null) : null,
          unitId: data.scopeLevel === 'UNIT' ? (data.unitId ?? null) : null,
          ownerId: data.ownerId,
          ownershipType: data.ownershipType,
          rightType: data.rightType,
          ownershipGroupId: data.ownershipGroupId ?? null,
          ownershipPercentage: data.ownershipPercentage,
          isPrimaryContact: data.isPrimaryContact,
          verificationStatus: 'PENDING_VERIFICATION',
          evidenceDocumentId: data.evidenceDocumentId ?? null,
          effectiveFrom: new Date(data.effectiveFrom),
          effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
          notes: data.notes ?? null,
          createdByUserId: ctx.userProfileId,
        },
        select: { id: true },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.share.create',
        module: 'owners',
        entityType: 'property_ownership',
        entityId: created.id,
        newValues: data,
      })
      return created
    })
  })

export const reviewOwnershipShareFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      decision: z.enum(['VERIFIED', 'APPROVED', 'REJECTED']),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const perm = data.decision === 'VERIFIED' ? 'owners.share.verify' : 'owners.share.approve'
    const ctx = await requirePermission(perm)
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const share = await tx.propertyOwnership.findFirst({ where: { companyId, id: data.id } })
      if (!share) throw AppError.notFound('Ownership share not found.')

      await tx.propertyOwnership.update({
        where: { id: share.id },
        data: {
          verificationStatus: data.decision,
          ...(data.decision === 'VERIFIED'
            ? { verifiedByUserId: ctx.userProfileId, verifiedAt: new Date() }
            : {}),
          ...(data.decision === 'APPROVED'
            ? { approvedByUserId: ctx.userProfileId, approvedAt: new Date() }
            : {}),
          ...(data.decision === 'REJECTED'
            ? { isActive: false, rejectionReason: data.reason ?? 'Rejected' }
            : {}),
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: `owners.share.${data.decision.toLowerCase()}`,
        module: 'owners',
        entityType: 'property_ownership',
        entityId: share.id,
        previousValues: { verificationStatus: share.verificationStatus },
        newValues: { verificationStatus: data.decision },
        reason: data.reason ?? null,
      })
      return { ok: true as const }
    })
  })

// ---- Joint Ownership Groups, Members, Votes & Disputes ----

export const listJointGroupsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.joint_group.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const rows = await tx.ownershipGroup.findMany({
      where: { companyId },
      include: {
        property: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        building: { select: { id: true, code: true, nameEn: true } },
        unit: { select: { id: true, code: true, unitNumber: true } },
        primaryOwner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        members: {
          where: { isActive: true },
          include: { owner: { select: { id: true, code: true, nameEn: true, nameAr: true } } },
        },
        approvalRecords: {
          include: { owner: { select: { id: true, nameEn: true, nameAr: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        disputes: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return rows.map((g) => {
      const voteOutcome =
        g.approvalRecords.length > 0
          ? evaluateJointOwnershipVotes({
              policy: g.approvalPolicy,
              quorumPercent: decNum(g.quorumPercent),
              silenceCountsAsApproval: g.silenceCountsAsApproval,
              members: g.members.map((m) => {
                const rec = g.approvalRecords.find((r) => r.ownerId === m.ownerId)
                return {
                  ownerId: m.ownerId,
                  weightPercent: optDecNum(m.votingWeightOverride) ?? decNum(m.ownershipPercentage),
                  decision: rec?.decision ?? 'PENDING',
                  viaAuthorizedRepresentative: Boolean(rec?.representativeId),
                }
              }),
            })
          : null

      return {
        ...g,
        quorumPercent: decNum(g.quorumPercent),
        voteOutcome,
        members: g.members.map((m) => ({
          ...m,
          ownershipPercentage: decNum(m.ownershipPercentage),
          votingWeightOverride: optDecNum(m.votingWeightOverride),
          effectiveFrom: isoDate(m.effectiveFrom)!,
          effectiveTo: isoDate(m.effectiveTo),
        })),
        approvalRecords: g.approvalRecords.map((r) => ({
          ...r,
          weightSnapshot: decNum(r.weightSnapshot),
          decidedAt: isoTs(r.decidedAt),
        })),
        disputes: g.disputes.map((d) => ({
          ...d,
          resolvedAt: isoTs(d.resolvedAt),
          createdAt: d.createdAt.toISOString(),
        })),
      }
    })
  })
})

export const createJointGroupFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      nameEn: z.string().trim().min(2).max(180),
      nameAr: z.string().trim().min(2).max(180),
      scopeLevel: OwnershipScopeLevelEnum.default('PROPERTY'),
      propertyId: UuidSchema,
      buildingId: UuidSchema.optional().nullable(),
      unitId: UuidSchema.optional().nullable(),
      primaryOwnerId: UuidSchema.optional().nullable(),
      approvalPolicy: JointApprovalPolicyEnum.default('OWNERSHIP_WEIGHTED_MAJORITY'),
      quorumPercent: z.number().positive().max(100).default(50.01),
      silenceCountsAsApproval: z.boolean().default(false),
      policyNotes: z.string().trim().max(1000).optional(),
      members: z
        .array(
          z.object({
            ownerId: UuidSchema,
            ownershipPercentage: z.number().positive().max(100),
            votingWeightOverride: z.number().min(0).max(100).optional().nullable(),
            isPrimaryContact: z.boolean().default(false),
            effectiveFrom: DateStr,
          }),
        )
        .min(1),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.joint_group.create')
    const companyId = requireCompanyContext(ctx)

    const completeness = evaluateOwnershipCompleteness(data.members.map((m) => m.ownershipPercentage))
    if (completeness.exceedsLimit) {
      throw AppError.domain(
        'OWNERSHIP_EXCEEDS_100',
        `Joint group member percentages sum to ${completeness.totalPercentage}% (max 100%).`,
      )
    }

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const code = await nextOwnerSeqCode(tx, companyId, 'group')
      const group = await tx.ownershipGroup.create({
        data: {
          companyId,
          code,
          nameEn: data.nameEn,
          nameAr: data.nameAr,
          scopeLevel: data.scopeLevel,
          propertyId: data.propertyId,
          buildingId: data.scopeLevel === 'BUILDING' ? (data.buildingId ?? null) : null,
          unitId: data.scopeLevel === 'UNIT' ? (data.unitId ?? null) : null,
          primaryOwnerId: data.primaryOwnerId ?? data.members[0].ownerId,
          approvalPolicy: data.approvalPolicy,
          quorumPercent: data.quorumPercent,
          silenceCountsAsApproval: data.silenceCountsAsApproval,
          policyNotes: data.policyNotes ?? null,
        },
      })
      await tx.ownershipGroupMember.createMany({
        data: data.members.map((m) => ({
          companyId,
          groupId: group.id,
          ownerId: m.ownerId,
          ownershipPercentage: m.ownershipPercentage,
          votingWeightOverride: m.votingWeightOverride ?? null,
          isPrimaryContact: m.isPrimaryContact,
          effectiveFrom: new Date(m.effectiveFrom),
        })),
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.joint_group.create',
        module: 'owners',
        entityType: 'ownership_group',
        entityId: group.id,
        newValues: { code, approvalPolicy: data.approvalPolicy, memberCount: data.members.length },
      })
      return { id: group.id, code }
    })
  })

export const recordOwnerVoteFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      groupId: UuidSchema,
      entityType: z.string().trim().min(2).max(60).default('GROUP_DECISION'),
      entityId: UuidSchema,
      ownerId: UuidSchema,
      representativeId: UuidSchema.optional().nullable(),
      decision: z.enum(['APPROVED', 'REJECTED', 'ABSTAINED']),
      comment: z.string().trim().max(1000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.joint_group.approve')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const member = await tx.ownershipGroupMember.findFirst({
        where: { companyId, groupId: data.groupId, ownerId: data.ownerId, isActive: true },
      })
      if (!member) throw AppError.notFound('Owner is not an active member of this joint group.')
      const weight = optDecNum(member.votingWeightOverride) ?? decNum(member.ownershipPercentage)

      const rec = await tx.ownershipApprovalRecord.upsert({
        where: {
          companyId_entityType_entityId_ownerId: {
            companyId,
            entityType: data.entityType,
            entityId: data.entityId,
            ownerId: data.ownerId,
          },
        },
        update: {
          decision: data.decision,
          representativeId: data.representativeId ?? null,
          weightSnapshot: weight,
          comment: data.comment ?? null,
          decidedAt: new Date(),
        },
        create: {
          companyId,
          groupId: data.groupId,
          entityType: data.entityType,
          entityId: data.entityId,
          ownerId: data.ownerId,
          representativeId: data.representativeId ?? null,
          decision: data.decision,
          weightSnapshot: weight,
          comment: data.comment ?? null,
          decidedAt: new Date(),
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.joint_group.vote',
        module: 'owners',
        entityType: 'ownership_approval_record',
        entityId: rec.id,
        newValues: { decision: data.decision, weight },
      })
      return { id: rec.id }
    })
  })

export const createOwnershipDisputeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      groupId: UuidSchema.optional().nullable(),
      propertyId: UuidSchema,
      buildingId: UuidSchema.optional().nullable(),
      unitId: UuidSchema.optional().nullable(),
      raisedByOwnerId: UuidSchema.optional().nullable(),
      title: z.string().trim().min(3).max(200),
      description: z.string().trim().min(5).max(3000),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.joint_group.disputes_manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const dispute = await tx.ownershipDispute.create({
        data: { companyId, ...data },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.dispute.create',
        module: 'owners',
        entityType: 'ownership_dispute',
        entityId: dispute.id,
        newValues: { title: data.title, propertyId: data.propertyId },
      })
      return { id: dispute.id }
    })
  })

export const resolveOwnershipDisputeFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      status: z.enum(['UNDER_REVIEW', 'ESCALATED', 'RESOLVED', 'DISMISSED']),
      resolution: z.string().trim().min(3).max(2000),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.joint_group.disputes_manage')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      await tx.ownershipDispute.updateMany({
        where: { companyId, id: data.id },
        data: {
          status: data.status,
          resolution: data.resolution,
          ...(data.status === 'RESOLVED' || data.status === 'DISMISSED' ? { resolvedAt: new Date() } : {}),
        },
      })
      return { ok: true as const }
    })
  })

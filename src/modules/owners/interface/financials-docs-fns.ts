import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireCompanyContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { canUserApproveRecord } from '@/modules/properties/domain/validation-rules'
import { NoopOwnerAccountingAdapter } from '../domain/ports'
import {
  canTransitionPayoutStatus,
  classifyDocumentExpiry,
  computeOwnerBalances,
  fromCents,
  requiresDualApprovalForPayout,
  toCents,
  validatePayoutRequest,
} from '../domain/validation-rules'
import {
  decNum,
  decStr,
  getPeriodYm,
  isoDate,
  isoTs,
  nextOwnerSeqCode,
  toRlsCtx,
} from '../application/owners-helpers'
import {
  generateGenericTableExcelBase64,
  generateStatementExcelBase64,
  generateStatementPdfBase64,
} from '../application/statement-export-service'
import {
  CreatePayoutSchema,
  DateStr,
  OptionalDateStr,
  PostLedgerEntrySchema,
  UuidSchema,
} from './owners-schemas'

const accountingPort = new NoopOwnerAccountingAdapter()

// ---- Financial Dashboard & Ledger ----

export const getOwnerFinancialOverviewFn = createServerFn({ method: 'GET' })
  .validator(z.object({ ownerId: UuidSchema.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.financial.view')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const entries = await tx.ownerLedgerEntry.findMany({
        where: { companyId, ...(data?.ownerId ? { ownerId: data.ownerId } : {}) },
        include: {
          owner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          property: { select: { id: true, code: true, nameEn: true } },
          currency: { select: { id: true, code: true, symbol: true } },
        },
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
        take: 200,
      })

      const bal = computeOwnerBalances(
        entries.map((e) => ({
          entryType: e.entryType,
          basis: e.basis,
          debitCents: toCents(e.debitAmount.toString()),
          creditCents: toCents(e.creditAmount.toString()),
          isDisputed: e.isDisputed,
        })),
      )

      return {
        summary: {
          accrued: fromCents(bal.accruedCents),
          collected: fromCents(bal.collectedCents),
          payable: fromCents(bal.payableBalanceCents),
          paid: fromCents(bal.payoutsCents),
          fees: fromCents(bal.feesCents),
          expenses: fromCents(bal.expensesCents),
          retained: fromCents(bal.retentionsHeldCents),
          adjustments: fromCents(bal.adjustmentsCents),
          disputed: fromCents(bal.disputedCents),
          closingBalance: fromCents(bal.closingBalanceCents),
        },
        ledger: entries.map((e) => ({
          ...e,
          debitAmount: decStr(e.debitAmount),
          creditAmount: decStr(e.creditAmount),
          entryDate: isoDate(e.entryDate)!,
          createdAt: e.createdAt.toISOString(),
        })),
      }
    })
  })

export const postOwnerLedgerEntryFn = createServerFn({ method: 'POST' })
  .validator(PostLedgerEntrySchema)
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.entitlement.calculate')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const amountCents = toCents(data.amount)
      const debitStr = data.direction === 'DEBIT' ? fromCents(amountCents) : '0.00'
      const creditStr = data.direction === 'CREDIT' ? fromCents(amountCents) : '0.00'
      const entryNo = await nextOwnerSeqCode(tx, companyId, 'ledger')

      const created = await tx.ownerLedgerEntry.create({
        data: {
          companyId,
          entryNo,
          ownerId: data.ownerId,
          propertyId: data.propertyId ?? null,
          buildingId: data.buildingId ?? null,
          unitId: data.unitId ?? null,
          agreementVersionId: data.agreementVersionId ?? null,
          entryType: data.entryType,
          basis: data.basis,
          debitAmount: debitStr,
          creditAmount: creditStr,
          currencyId: data.currencyId,
          entryDate: new Date(data.entryDate),
          effectivePeriod: getPeriodYm(data.entryDate),
          sourceType: data.sourceType,
          sourceId: data.sourceId ?? null,
          idempotencyKey: data.idempotencyKey,
          isDisputed: data.isDisputed,
          description: data.description,
          createdByUserId: ctx.userProfileId,
        },
      })

      await accountingPort.onLedgerEntryPosted(tx, {
        companyId,
        ledgerEntryId: created.id,
        entryNo,
        ownerId: data.ownerId,
        entryType: data.entryType,
        basis: data.basis,
        debitAmount: debitStr,
        creditAmount: creditStr,
        currencyId: data.currencyId,
        entryDate: new Date(data.entryDate),
        idempotencyKey: data.idempotencyKey,
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.ledger.post',
        module: 'owners',
        entityType: 'owner_ledger_entry',
        entityId: created.id,
        newValues: { entryNo, entryType: data.entryType, basis: data.basis, debitStr, creditStr },
      })

      return { id: created.id, entryNo }
    })
  })

// ---- Owner Statements & PDF/Excel Export ----

export const listOwnerStatementsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.statement.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const rows = await tx.ownerStatement.findMany({
      where: { companyId },
      include: {
        owner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        property: { select: { id: true, code: true, nameEn: true } },
        currency: { select: { id: true, code: true, symbol: true } },
        lines: { orderBy: { lineDate: 'asc' } },
      },
      orderBy: [{ periodStart: 'desc' }, { createdAt: 'desc' }],
    })
    return rows.map((s) => ({
      ...s,
      periodStart: isoDate(s.periodStart)!,
      periodEnd: isoDate(s.periodEnd)!,
      openingBalance: decStr(s.openingBalance),
      accruedTotal: decStr(s.accruedTotal),
      collectedTotal: decStr(s.collectedTotal),
      feesTotal: decStr(s.feesTotal),
      expensesTotal: decStr(s.expensesTotal),
      retentionsTotal: decStr(s.retentionsTotal),
      adjustmentsTotal: decStr(s.adjustmentsTotal),
      payoutsTotal: decStr(s.payoutsTotal),
      closingBalance: decStr(s.closingBalance),
      approvedAt: isoTs(s.approvedAt),
      finalizedAt: isoTs(s.finalizedAt),
      lines: s.lines.map((l) => ({
        ...l,
        debitAmount: decStr(l.debitAmount),
        creditAmount: decStr(l.creditAmount),
        lineDate: isoDate(l.lineDate)!,
      })),
    }))
  })
})

export const generateOwnerStatementFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ownerId: UuidSchema,
      propertyId: UuidSchema.optional().nullable(),
      unitId: UuidSchema.optional().nullable(),
      currencyId: UuidSchema,
      periodStart: DateStr,
      periodEnd: DateStr,
      notes: z.string().trim().max(1000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.statement.generate')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const start = new Date(data.periodStart)
      const end = new Date(data.periodEnd)

      const priorEntries = await tx.ownerLedgerEntry.findMany({
        where: {
          companyId,
          ownerId: data.ownerId,
          currencyId: data.currencyId,
          ...(data.propertyId ? { propertyId: data.propertyId } : {}),
          entryDate: { lt: start },
        },
        select: { debitAmount: true, creditAmount: true },
      })
      let openingCents = 0n
      for (const p of priorEntries) {
        openingCents += toCents(p.creditAmount.toString()) - toCents(p.debitAmount.toString())
      }

      const periodEntries = await tx.ownerLedgerEntry.findMany({
        where: {
          companyId,
          ownerId: data.ownerId,
          currencyId: data.currencyId,
          ...(data.propertyId ? { propertyId: data.propertyId } : {}),
          entryDate: { gte: start, lte: end },
        },
        orderBy: [{ entryDate: 'asc' }, { createdAt: 'asc' }],
      })

      const bal = computeOwnerBalances(
        periodEntries.map((e) => ({
          entryType: e.entryType,
          basis: e.basis,
          debitCents: toCents(e.debitAmount.toString()),
          creditCents: toCents(e.creditAmount.toString()),
          isDisputed: e.isDisputed,
        })),
        openingCents,
      )

      const statementNumber = await nextOwnerSeqCode(tx, companyId, 'statement')
      const stmt = await tx.ownerStatement.create({
        data: {
          companyId,
          statementNumber,
          ownerId: data.ownerId,
          propertyId: data.propertyId ?? null,
          unitId: data.unitId ?? null,
          currencyId: data.currencyId,
          periodStart: start,
          periodEnd: end,
          status: 'DRAFT',
          openingBalance: fromCents(openingCents),
          accruedTotal: fromCents(bal.accruedCents),
          collectedTotal: fromCents(bal.collectedCents),
          feesTotal: fromCents(bal.feesCents),
          expensesTotal: fromCents(bal.expensesCents),
          retentionsTotal: fromCents(bal.retentionsHeldCents),
          adjustmentsTotal: fromCents(bal.adjustmentsCents),
          payoutsTotal: fromCents(bal.payoutsCents),
          closingBalance: fromCents(bal.closingBalanceCents),
          notes: data.notes ?? null,
          generatedByUserId: ctx.userProfileId,
        },
      })

      if (periodEntries.length > 0) {
        await tx.ownerStatementLine.createMany({
          data: periodEntries.map((e) => ({
            companyId,
            statementId: stmt.id,
            ledgerEntryId: e.id,
            category: e.entryType,
            basis: e.basis,
            debitAmount: e.debitAmount,
            creditAmount: e.creditAmount,
            lineDate: e.entryDate,
            description: e.description,
          })),
        })
      }

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.statement.generate',
        module: 'owners',
        entityType: 'owner_statement',
        entityId: stmt.id,
        newValues: { statementNumber, lines: periodEntries.length, closingBalance: fromCents(bal.closingBalanceCents) },
      })

      return { id: stmt.id, statementNumber }
    })
  })

export const finalizeOwnerStatementFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, action: z.enum(['APPROVED', 'FINALIZED']) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.statement.approve')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const stmt = await tx.ownerStatement.findFirst({ where: { companyId, id: data.id } })
      if (!stmt) throw AppError.notFound('Statement not found.')
      if (stmt.status === 'FINALIZED' || stmt.status === 'SUPERSEDED') {
        throw AppError.domain('STATEMENT_IMMUTABLE', 'Statement is already finalized.')
      }
      await tx.ownerStatement.update({
        where: { id: stmt.id },
        data: {
          status: data.action,
          approvedByUserId: ctx.userProfileId,
          approvedAt: new Date(),
          ...(data.action === 'FINALIZED' ? { finalizedAt: new Date() } : {}),
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: `owners.statement.${data.action.toLowerCase()}`,
        module: 'owners',
        entityType: 'owner_statement',
        entityId: stmt.id,
      })
      return { ok: true as const }
    })
  })

export const exportOwnerStatementFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, format: z.enum(['pdf', 'xlsx']) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.statement.export')
    const companyId = requireCompanyContext(ctx)

    const stmt = await withRlsContext(toRlsCtx(ctx), async (tx) =>
      tx.ownerStatement.findFirst({
        where: { companyId, id: data.id },
        include: {
          owner: { select: { code: true, nameEn: true, nameAr: true } },
          property: { select: { code: true, nameEn: true } },
          currency: { select: { code: true } },
          lines: { orderBy: { lineDate: 'asc' } },
        },
      }),
    )
    if (!stmt) throw AppError.notFound('Statement not found.')

    const payload = {
      statementNumber: stmt.statementNumber,
      ownerNameEn: stmt.owner.nameEn,
      ownerNameAr: stmt.owner.nameAr,
      ownerCode: stmt.owner.code,
      propertyLabel: stmt.property ? `${stmt.property.nameEn} (${stmt.property.code})` : null,
      currencyCode: stmt.currency.code,
      periodStart: isoDate(stmt.periodStart)!,
      periodEnd: isoDate(stmt.periodEnd)!,
      status: stmt.status,
      openingBalance: decStr(stmt.openingBalance),
      accruedTotal: decStr(stmt.accruedTotal),
      collectedTotal: decStr(stmt.collectedTotal),
      feesTotal: decStr(stmt.feesTotal),
      expensesTotal: decStr(stmt.expensesTotal),
      retentionsTotal: decStr(stmt.retentionsTotal),
      adjustmentsTotal: decStr(stmt.adjustmentsTotal),
      payoutsTotal: decStr(stmt.payoutsTotal),
      closingBalance: decStr(stmt.closingBalance),
      lines: stmt.lines.map((l) => ({
        lineDate: isoDate(l.lineDate)!,
        category: l.category,
        basis: l.basis,
        description: l.description,
        debitAmount: decStr(l.debitAmount),
        creditAmount: decStr(l.creditAmount),
      })),
    }

    return data.format === 'pdf'
      ? generateStatementPdfBase64(payload)
      : generateStatementExcelBase64(payload)
  })

// ---- Owner Payouts ----

export const listOwnerPayoutsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.payout.view')
  const companyId = requireCompanyContext(ctx)

  return withRlsContext(toRlsCtx(ctx), async (tx) => {
    const rows = await tx.ownerPayout.findMany({
      where: { companyId },
      include: {
        owner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
        bankAccount: { select: { id: true, bankName: true, ibanMasked: true, verificationStatus: true } },
        currency: { select: { id: true, code: true, symbol: true } },
        createdBy: { select: { displayName: true, email: true } },
        approvedBy: { select: { displayName: true, email: true } },
        executedBy: { select: { displayName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return rows.map((p) => ({
      ...p,
      requestedAmount: decStr(p.requestedAmount),
      deductionsAmount: decStr(p.deductionsAmount),
      retentionsAmount: decStr(p.retentionsAmount),
      netPayableAmount: decStr(p.netPayableAmount),
      paidAmount: decStr(p.paidAmount),
      approvedAt: isoTs(p.approvedAt),
      executedAt: isoTs(p.executedAt),
      createdAt: p.createdAt.toISOString(),
    }))
  })
})

export const createOwnerPayoutFn = createServerFn({ method: 'POST' })
  .validator(CreatePayoutSchema)
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.payout.create')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const ledgerRows = await tx.ownerLedgerEntry.findMany({
        where: { companyId, ownerId: data.ownerId, currencyId: data.currencyId },
        select: { entryType: true, basis: true, debitAmount: true, creditAmount: true, isDisputed: true },
      })
      const balances = computeOwnerBalances(
        ledgerRows.map((l) => ({
          entryType: l.entryType,
          basis: l.basis,
          debitCents: toCents(l.debitAmount.toString()),
          creditCents: toCents(l.creditAmount.toString()),
          isDisputed: l.isDisputed,
        })),
      )

      let bankVerified = false
      if (data.bankAccountId) {
        const bank = await tx.ownerBankAccount.findFirst({
          where: { companyId, id: data.bankAccountId, ownerId: data.ownerId, isActive: true },
        })
        if (!bank) throw AppError.notFound('Bank account not found for owner.')
        bankVerified = bank.verificationStatus === 'VERIFIED'
      }

      const check = validatePayoutRequest({
        requestedCents: toCents(data.requestedAmount),
        deductionsCents: toCents(data.deductionsAmount),
        retentionsCents: toCents(data.retentionsAmount),
        availablePayableCents: balances.payableBalanceCents,
        bankAccountVerified: bankVerified,
        paymentMethod: data.paymentMethod,
      })
      if (!check.valid) {
        throw AppError.domain('PAYOUT_EXCEEDS_BALANCE', check.error ?? 'Invalid payout request.')
      }

      const settings = await tx.companySettings.findUnique({
        where: { companyId },
        select: { payoutDualApprovalThreshold: true },
      })
      const needsDual = requiresDualApprovalForPayout(
        check.netPayableCents,
        toCents(settings?.payoutDualApprovalThreshold?.toString() ?? '50000.00'),
      )

      const payoutNumber = await nextOwnerSeqCode(tx, companyId, 'payout')
      const created = await tx.ownerPayout.create({
        data: {
          companyId,
          payoutNumber,
          ownerId: data.ownerId,
          bankAccountId: data.bankAccountId ?? null,
          currencyId: data.currencyId,
          policy: data.policy,
          paymentMethod: data.paymentMethod,
          status: 'PENDING_APPROVAL',
          requestedAmount: fromCents(toCents(data.requestedAmount)),
          deductionsAmount: fromCents(toCents(data.deductionsAmount)),
          retentionsAmount: fromCents(toCents(data.retentionsAmount)),
          netPayableAmount: fromCents(check.netPayableCents),
          idempotencyKey: data.idempotencyKey,
          notes: data.notes ?? (needsDual ? 'Requires dual approval (above threshold).' : null),
          createdByUserId: ctx.userProfileId,
        },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.payout.create',
        module: 'owners',
        entityType: 'owner_payout',
        entityId: created.id,
        newValues: { payoutNumber, netPayable: fromCents(check.netPayableCents), needsDual },
      })

      return { id: created.id, payoutNumber, needsDualApproval: needsDual }
    })
  })

export const transitionOwnerPayoutFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      targetStatus: z.enum(['APPROVED', 'PROCESSING', 'PAID', 'PARTIALLY_PAID', 'FAILED', 'CANCELLED', 'REVERSED']),
      paidAmount: z.number().nonnegative().optional(),
      externalReference: z.string().trim().max(160).optional(),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const neededPerm =
      data.targetStatus === 'APPROVED'
        ? 'owners.payout.approve'
        : data.targetStatus === 'REVERSED'
          ? 'owners.payout.reverse'
          : data.targetStatus === 'CANCELLED'
            ? 'owners.payout.create'
            : 'owners.payout.execute'

    const ctx = await requirePermission(neededPerm)
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const p = await tx.ownerPayout.findFirst({ where: { companyId, id: data.id } })
      if (!p) throw AppError.notFound('Payout not found.')
      if (!canTransitionPayoutStatus(p.status, data.targetStatus)) {
        throw AppError.domain('INVALID_STATE', `Cannot transition payout from ${p.status} to ${data.targetStatus}.`)
      }

      if (data.targetStatus === 'APPROVED') {
        const ok = canUserApproveRecord({
          actorUserId: ctx.userProfileId,
          creatorUserId: p.createdByUserId,
          isPlatformSuperAdmin: ctx.isPlatformSuperAdmin,
        })
        if (!ok) {
          throw AppError.domain('SOD_VIOLATION', 'Payout creator cannot self-approve the payout.')
        }
      }

      let ledgerEntryId = p.ledgerEntryId
      let newPaidStr = p.paidAmount.toString()

      if (data.targetStatus === 'PAID' || data.targetStatus === 'PARTIALLY_PAID') {
        const paidCents =
          data.paidAmount != null ? toCents(data.paidAmount) : toCents(p.netPayableAmount.toString())
        newPaidStr = fromCents(paidCents)
        const entryNo = await nextOwnerSeqCode(tx, companyId, 'ledger')
        const entry = await tx.ownerLedgerEntry.create({
          data: {
            companyId,
            entryNo,
            ownerId: p.ownerId,
            entryType: 'OWNER_PAYOUT',
            basis: 'SETTLEMENT',
            debitAmount: newPaidStr,
            creditAmount: '0.00',
            currencyId: p.currencyId,
            entryDate: new Date(),
            effectivePeriod: new Date().toISOString().slice(0, 7),
            sourceType: 'OWNER_PAYOUT',
            sourceId: p.id,
            idempotencyKey: `payout-exec-${p.id}-${paidCents.toString()}`,
            description: `Payout ${p.payoutNumber} executed (${data.externalReference ?? p.paymentMethod})`,
            createdByUserId: ctx.userProfileId,
          },
        })
        ledgerEntryId = entry.id
      } else if (data.targetStatus === 'REVERSED' && p.ledgerEntryId) {
        const entryNo = await nextOwnerSeqCode(tx, companyId, 'ledger')
        await tx.ownerLedgerEntry.create({
          data: {
            companyId,
            entryNo,
            ownerId: p.ownerId,
            entryType: 'REVERSAL',
            basis: 'SETTLEMENT',
            debitAmount: '0.00',
            creditAmount: decStr(p.paidAmount),
            currencyId: p.currencyId,
            entryDate: new Date(),
            effectivePeriod: new Date().toISOString().slice(0, 7),
            sourceType: 'PAYOUT_REVERSAL',
            sourceId: p.id,
            reversalOfEntryId: p.ledgerEntryId,
            idempotencyKey: `payout-rev-${p.id}`,
            description: `Reversal of payout ${p.payoutNumber}: ${data.reason ?? 'Controlled reversal'}`,
            createdByUserId: ctx.userProfileId,
          },
        })
      }

      await tx.ownerPayout.update({
        where: { id: p.id },
        data: {
          status: data.targetStatus,
          paidAmount: newPaidStr,
          ledgerEntryId,
          ...(data.externalReference ? { externalReference: data.externalReference } : {}),
          ...(data.targetStatus === 'FAILED' ? { failureReason: data.reason ?? 'Execution failed' } : {}),
          ...(data.targetStatus === 'APPROVED' ? { approvedByUserId: ctx.userProfileId, approvedAt: new Date() } : {}),
          ...(data.targetStatus === 'PAID' || data.targetStatus === 'PARTIALLY_PAID'
            ? { executedByUserId: ctx.userProfileId, executedAt: new Date() }
            : {}),
        },
      })

      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: `owners.payout.${data.targetStatus.toLowerCase()}`,
        module: 'owners',
        entityType: 'owner_payout',
        entityId: p.id,
        previousValues: { status: p.status },
        newValues: { status: data.targetStatus, paidAmount: newPaidStr, externalReference: data.externalReference },
        reason: data.reason ?? null,
      })

      return { ok: true as const }
    })
  })

// ---- Owner Documents (Reuses `property_documents`) ----

export const listOwnerDocumentsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ ownerId: UuidSchema.optional(), expiringOnly: z.boolean().optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.document.view')
    const companyId = requireCompanyContext(ctx)

    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const settings = await tx.companySettings.findUnique({
        where: { companyId },
        select: { ownerDocExpiryWarningDays: true },
      })
      const warnDays = settings?.ownerDocExpiryWarningDays ?? 30
      const rows = await tx.propertyDocument.findMany({
        where: {
          companyId,
          isArchived: false,
          targetType: { in: ['OWNER', 'TRANSFER', 'JOINT_GROUP'] },
          ...(data?.ownerId ? { ownerId: data.ownerId } : {}),
        },
        include: {
          documentType: { select: { id: true, code: true, nameEn: true, nameAr: true, categoryEn: true } },
          owner: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          ownershipTransfer: { select: { id: true, transferNumber: true } },
          ownershipGroup: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          versions: {
            orderBy: { versionNo: 'desc' },
            take: 3,
            include: { fileAttachment: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true } } },
          },
        },
        orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
      })

      const mapped = rows.map((d) => ({
        ...d,
        issueDate: isoDate(d.issueDate),
        expiryDate: isoDate(d.expiryDate),
        expiryState: classifyDocumentExpiry(d.expiryDate, warnDays),
        verifiedAt: isoTs(d.verifiedAt),
        approvedAt: isoTs(d.approvedAt),
        createdAt: d.createdAt.toISOString(),
        versions: d.versions.map((v) => ({
          ...v,
          uploadedAt: v.uploadedAt.toISOString(),
          fileAttachment: { ...v.fileAttachment, sizeBytes: Number(v.fileAttachment.sizeBytes) },
        })),
      }))
      return data?.expiringOnly
        ? mapped.filter((m) => m.expiryState === 'EXPIRED' || m.expiryState === 'EXPIRING_SOON')
        : mapped
    })
  })

export const listOwnerDocumentTypesFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.document.view')
  const companyId = requireCompanyContext(ctx)
  return withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.propertyDocumentType.findMany({
      where: {
        OR: [{ companyId: null }, { companyId }],
        isActive: true,
        applicableTargets: { hasSome: ['OWNER', 'TRANSFER', 'JOINT_GROUP'] },
      },
      orderBy: [{ categoryEn: 'asc' }, { nameEn: 'asc' }],
    }),
  )
})

export const createOwnerDocumentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      targetType: z.enum(['OWNER', 'TRANSFER', 'JOINT_GROUP']),
      targetId: UuidSchema,
      documentTypeId: UuidSchema,
      titleEn: z.string().trim().min(2).max(200),
      titleAr: z.string().trim().min(2).max(200),
      referenceNumber: z.string().trim().max(100).optional(),
      issueDate: OptionalDateStr,
      expiryDate: OptionalDateStr,
      fileAttachmentId: UuidSchema,
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.document.upload')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const doc = await tx.propertyDocument.create({
        data: {
          companyId,
          documentTypeId: data.documentTypeId,
          targetType: data.targetType,
          ownerId: data.targetType === 'OWNER' ? data.targetId : null,
          ownershipTransferId: data.targetType === 'TRANSFER' ? data.targetId : null,
          ownershipGroupId: data.targetType === 'JOINT_GROUP' ? data.targetId : null,
          titleEn: data.titleEn,
          titleAr: data.titleAr,
          referenceNumber: data.referenceNumber ?? null,
          issueDate: data.issueDate ? new Date(data.issueDate) : null,
          expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
          currentVersionNo: 1,
          verificationStatus: 'PENDING',
          approvalStatus: 'DRAFT',
          createdByUserId: ctx.userProfileId,
        },
      })
      await tx.propertyDocumentVersion.create({
        data: {
          companyId,
          documentId: doc.id,
          versionNo: 1,
          fileAttachmentId: data.fileAttachmentId,
          changeNote: 'Initial upload',
          uploadedByUserId: ctx.userProfileId,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: 'owners.document.upload',
        module: 'owners',
        entityType: 'property_document',
        entityId: doc.id,
        newValues: { targetType: data.targetType, titleEn: data.titleEn },
      })
      return { id: doc.id }
    })
  })

export const verifyOwnerDocumentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: UuidSchema,
      decision: z.enum(['VERIFIED', 'REJECTED']),
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.document.verify')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const doc = await tx.propertyDocument.findFirst({ where: { companyId, id: data.id } })
      if (!doc) throw AppError.notFound('Document not found.')
      if (doc.createdByUserId && doc.createdByUserId === ctx.userProfileId && !ctx.isPlatformSuperAdmin) {
        throw AppError.domain('SOD_VIOLATION', 'Document uploader cannot verify their own uploaded document.')
      }
      await tx.propertyDocument.update({
        where: { id: doc.id },
        data: {
          verificationStatus: data.decision,
          verifiedByUserId: ctx.userProfileId,
          verifiedAt: new Date(),
          rejectionReason: data.decision === 'REJECTED' ? (data.reason ?? 'Rejected') : null,
        },
      })
      await recordAuditEvent(tx, {
        companyId,
        actorUserProfileId: ctx.userProfileId,
        actorEmail: ctx.email,
        action: `owners.document.${data.decision.toLowerCase()}`,
        module: 'owners',
        entityType: 'property_document',
        entityId: doc.id,
        reason: data.reason ?? null,
      })
      return { ok: true as const }
    })
  })

export const archiveOwnerDocumentFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema, reason: z.string().trim().min(5).max(500) }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('owners.document.delete')
    const companyId = requireCompanyContext(ctx)
    return withRlsContext(toRlsCtx(ctx), async (tx) => {
      const [evCount, bankCount, poaCount] = await Promise.all([
        tx.propertyOwnership.count({ where: { companyId, evidenceDocumentId: data.id } }),
        tx.ownerBankAccount.count({ where: { companyId, proofDocumentId: data.id } }),
        tx.ownerRepresentative.count({ where: { companyId, poaDocumentId: data.id } }),
      ])
      if (evCount + bankCount + poaCount > 0) {
        throw AppError.domain(
          'DOCUMENT_RETENTION_LOCKED',
          'Document is linked to legal ownership, bank proof, or POA records and cannot be archived/deleted.',
        )
      }
      await tx.propertyDocument.updateMany({
        where: { companyId, id: data.id },
        data: { isArchived: true, rejectionReason: data.reason },
      })
      return { ok: true as const }
    })
  })

// ---- Reports ----

export const exportOwnershipReportExcelFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('owners.report.export')
  const companyId = requireCompanyContext(ctx)
  const shares = await withRlsContext(toRlsCtx(ctx), async (tx) =>
    tx.propertyOwnership.findMany({
      where: { companyId, isActive: true },
      include: {
        owner: { select: { code: true, nameEn: true } },
        property: { select: { code: true, nameEn: true } },
        building: { select: { code: true } },
        unit: { select: { unitNumber: true } },
      },
      orderBy: [{ propertyId: 'asc' }, { ownerId: 'asc' }],
    }),
  )
  return generateGenericTableExcelBase64({
    sheetName: 'Ownership Registry',
    fileName: `ownership-report-${new Date().toISOString().slice(0, 10)}.xlsx`,
    columns: [
      { header: 'Property', key: 'property', width: 28 },
      { header: 'Scope', key: 'scope', width: 14 },
      { header: 'Target', key: 'target', width: 18 },
      { header: 'Owner Code', key: 'ownerCode', width: 16 },
      { header: 'Owner Name', key: 'ownerName', width: 28 },
      { header: 'Right Type', key: 'rightType', width: 20 },
      { header: 'Share %', key: 'pct', width: 12 },
      { header: 'Status', key: 'status', width: 22 },
      { header: 'Effective From', key: 'from', width: 14 },
    ],
    rows: shares.map((s) => ({
      property: `${s.property.nameEn} (${s.property.code})`,
      scope: s.scopeLevel,
      target: s.unit?.unitNumber ?? s.building?.code ?? s.property.code,
      ownerCode: s.owner.code,
      ownerName: s.owner.nameEn,
      rightType: s.rightType,
      pct: decNum(s.ownershipPercentage),
      status: s.verificationStatus,
      from: isoDate(s.effectiveFrom),
    })),
  })
})

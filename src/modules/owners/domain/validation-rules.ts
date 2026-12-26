/**
 * Pure domain validation & exact financial math for the Owners & Ownership Module.
 * Zero Prisma or framework dependencies — fully unit-testable.
 * All monetary arithmetic uses integer minor units (BigInt cents) — NEVER floats.
 */

export type OwnerLifecycleStatus =
  | 'DRAFT'
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'INACTIVE'
  | 'ARCHIVED'

const OWNER_TRANSITIONS: Record<OwnerLifecycleStatus, readonly OwnerLifecycleStatus[]> = {
  DRAFT: ['PENDING_VERIFICATION', 'ACTIVE', 'ARCHIVED'],
  PENDING_VERIFICATION: ['ACTIVE', 'REJECTED', 'DRAFT'],
  ACTIVE: ['SUSPENDED', 'INACTIVE', 'ARCHIVED'],
  REJECTED: ['DRAFT', 'PENDING_VERIFICATION', 'ARCHIVED'],
  SUSPENDED: ['ACTIVE', 'INACTIVE', 'ARCHIVED'],
  INACTIVE: ['ACTIVE', 'ARCHIVED'],
  ARCHIVED: [],
}

export function canTransitionOwnerStatus(
  from: OwnerLifecycleStatus,
  to: OwnerLifecycleStatus,
): boolean {
  return OWNER_TRANSITIONS[from].includes(to)
}

export type TransferStatus =
  | 'DRAFT'
  | 'OWNERSHIP_VERIFICATION'
  | 'DOCUMENT_REVIEW'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'EXECUTED'
  | 'FINANCIAL_RECONCILIATION'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REVERSED'

const TRANSFER_TRANSITIONS: Record<TransferStatus, readonly TransferStatus[]> = {
  DRAFT: ['OWNERSHIP_VERIFICATION', 'CANCELLED'],
  OWNERSHIP_VERIFICATION: ['DOCUMENT_REVIEW', 'REJECTED', 'CANCELLED'],
  DOCUMENT_REVIEW: ['PENDING_APPROVAL', 'REJECTED', 'CANCELLED'],
  PENDING_APPROVAL: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['EXECUTED', 'CANCELLED'],
  EXECUTED: ['FINANCIAL_RECONCILIATION', 'COMPLETED'],
  FINANCIAL_RECONCILIATION: ['COMPLETED'],
  COMPLETED: ['REVERSED'],
  REJECTED: ['DRAFT', 'CANCELLED'],
  CANCELLED: [],
  REVERSED: [],
}

export function canTransitionTransferStatus(from: TransferStatus, to: TransferStatus): boolean {
  return TRANSFER_TRANSITIONS[from].includes(to)
}

export type PayoutLifecycleStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PROCESSING'
  | 'PAID'
  | 'PARTIALLY_PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'REVERSED'

const PAYOUT_TRANSITIONS: Record<PayoutLifecycleStatus, readonly PayoutLifecycleStatus[]> = {
  DRAFT: ['PENDING_APPROVAL', 'CANCELLED'],
  PENDING_APPROVAL: ['APPROVED', 'CANCELLED'],
  APPROVED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['PAID', 'PARTIALLY_PAID', 'FAILED'],
  PARTIALLY_PAID: ['PAID', 'REVERSED'],
  PAID: ['REVERSED'],
  FAILED: ['PENDING_APPROVAL', 'CANCELLED'],
  CANCELLED: [],
  REVERSED: [],
}

export function canTransitionPayoutStatus(
  from: PayoutLifecycleStatus,
  to: PayoutLifecycleStatus,
): boolean {
  return PAYOUT_TRANSITIONS[from].includes(to)
}

/**
 * Exact cent conversion without float drift for DECIMAL(18,2) strings/numbers.
 */
export function toCents(amount: string | number): bigint {
  const str = typeof amount === 'number' ? amount.toFixed(2) : amount.trim()
  const negative = str.startsWith('-')
  const abs = negative ? str.slice(1) : str
  const match = abs.match(/^(\d+)(?:\.(\d{1,2}))?$/)
  if (!match) {
    throw new Error(`Invalid monetary amount: ${amount}`)
  }
  const whole = BigInt(match[1]) * 100n
  const frac = BigInt((match[2] ?? '').padEnd(2, '0'))
  return negative ? -(whole + frac) : whole + frac
}

export function fromCents(cents: bigint): string {
  const negative = cents < 0n
  const abs = negative ? -cents : cents
  const whole = abs / 100n
  const frac = (abs % 100n).toString().padStart(2, '0')
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`
}

/**
 * Basis-point conversion for Decimal(5, 2) percentages (100.00% = 10000 bp).
 */
export function toBasisPoints(pct: string | number): number {
  const str = typeof pct === 'number' ? pct.toFixed(2) : pct.trim()
  const match = str.match(/^(\d+)(?:\.(\d{1,2}))?$/)
  if (!match) throw new Error(`Invalid percentage: ${pct}`)
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

export function fromBasisPoints(bp: number): string {
  const whole = Math.floor(bp / 100)
  const frac = String(Math.abs(bp % 100)).padStart(2, '0')
  return `${whole}.${frac}`
}

export interface OwnershipCompletenessResult {
  readonly totalPercentage: number
  readonly totalBasisPoints: number
  readonly exceedsLimit: boolean
  readonly isExactComplete: boolean
  readonly isCompleteWithRoundingRemainder: boolean
  readonly isIncomplete: boolean
  readonly remainingPercentage: number
}

/**
 * Evaluates ownership completeness for Decimal(5, 2) shares.
 * Allows explicit 0.01% rounding remainder (99.99% = 9999 bp) on 3-way splits.
 */
export function evaluateOwnershipCompleteness(
  activePercentages: readonly (string | number)[],
): OwnershipCompletenessResult {
  const totalBp = activePercentages.reduce<number>((sum, p) => sum + toBasisPoints(p), 0)
  const exceedsLimit = totalBp > 10000
  const isExactComplete = totalBp === 10000
  const isCompleteWithRoundingRemainder = totalBp === 9999
  const remainingBp = Math.max(0, 10000 - totalBp)
  return {
    totalPercentage: Number(fromBasisPoints(totalBp)),
    totalBasisPoints: totalBp,
    exceedsLimit,
    isExactComplete,
    isCompleteWithRoundingRemainder,
    isIncomplete: totalBp < 9999,
    remainingPercentage: Number(fromBasisPoints(remainingBp)),
  }
}

export interface DateWindow {
  readonly from: string | Date
  readonly to?: string | Date | null
}

function toUtcDay(d: string | Date): number {
  const date = typeof d === 'string' ? new Date(d) : d
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

export function doOwnershipWindowsOverlap(a: DateWindow, b: DateWindow): boolean {
  const aStart = toUtcDay(a.from)
  const bStart = toUtcDay(b.from)
  const aEnd = a.to ? toUtcDay(a.to) : Number.MAX_SAFE_INTEGER
  const bEnd = b.to ? toUtcDay(b.to) : Number.MAX_SAFE_INTEGER
  return aStart <= bEnd && bStart <= aEnd
}

export interface TransferShareCheck {
  readonly availablePercentage: number
  readonly requestedPercentage: number
  readonly remainingPercentage: number
  readonly valid: boolean
}

export function validateTransferShare(
  availablePct: string | number,
  requestedPct: string | number,
): TransferShareCheck {
  const availBp = toBasisPoints(availablePct)
  const reqBp = toBasisPoints(requestedPct)
  if (reqBp <= 0 || reqBp > availBp) {
    return {
      availablePercentage: Number(fromBasisPoints(availBp)),
      requestedPercentage: Number(fromBasisPoints(reqBp)),
      remainingPercentage: Number(fromBasisPoints(availBp)),
      valid: false,
    }
  }
  return {
    availablePercentage: Number(fromBasisPoints(availBp)),
    requestedPercentage: Number(fromBasisPoints(reqBp)),
    remainingPercentage: Number(fromBasisPoints(availBp - reqBp)),
    valid: true,
  }
}

export interface JointVoteInput {
  readonly policy:
    | 'UNANIMOUS'
    | 'MAJORITY_OF_OWNERS'
    | 'OWNERSHIP_WEIGHTED_MAJORITY'
    | 'AUTHORIZED_REPRESENTATIVE'
    | 'CONTRACT_BASED'
    | 'LEGALLY_REQUIRED'
  readonly quorumPercent: number
  readonly silenceCountsAsApproval: boolean
  readonly members: readonly {
    readonly ownerId: string
    readonly weightPercent: number
    readonly decision: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ABSTAINED'
    readonly viaAuthorizedRepresentative?: boolean
  }[]
}

export interface JointVoteResult {
  readonly outcome: 'APPROVED' | 'REJECTED' | 'PENDING'
  readonly approvedCount: number
  readonly rejectedCount: number
  readonly pendingCount: number
  readonly approvedWeightBp: number
  readonly rejectedWeightBp: number
  readonly reason: string
}

/**
 * Evaluates joint ownership voting decisions.
 * Silence (PENDING) NEVER counts as approval unless explicitly permitted by approved policy.
 */
export function evaluateJointOwnershipVotes(input: JointVoteInput): JointVoteResult {
  const totalMembers = input.members.length
  if (totalMembers === 0) {
    return {
      outcome: 'PENDING',
      approvedCount: 0,
      rejectedCount: 0,
      pendingCount: 0,
      approvedWeightBp: 0,
      rejectedWeightBp: 0,
      reason: 'No members in joint ownership group.',
    }
  }

  let approvedCount = 0
  let rejectedCount = 0
  let pendingCount = 0
  let approvedWeightBp = 0
  let rejectedWeightBp = 0
  let repApproved = false

  for (const m of input.members) {
    const bp = toBasisPoints(m.weightPercent)
    const effectiveDecision =
      m.decision === 'PENDING' && input.silenceCountsAsApproval ? 'APPROVED' : m.decision
    if (effectiveDecision === 'APPROVED') {
      approvedCount += 1
      approvedWeightBp += bp
      if (m.viaAuthorizedRepresentative) repApproved = true
    } else if (effectiveDecision === 'REJECTED') {
      rejectedCount += 1
      rejectedWeightBp += bp
    } else {
      pendingCount += 1
    }
  }

  const quorumBp = toBasisPoints(input.quorumPercent)

  switch (input.policy) {
    case 'UNANIMOUS':
    case 'LEGALLY_REQUIRED': {
      if (rejectedCount > 0) {
        return { outcome: 'REJECTED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Unanimous/legal approval blocked by rejection.' }
      }
      if (approvedCount === totalMembers) {
        return { outcome: 'APPROVED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'All owners approved.' }
      }
      return { outcome: 'PENDING', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Awaiting remaining owner approvals.' }
    }
    case 'MAJORITY_OF_OWNERS': {
      const needed = Math.floor(totalMembers / 2) + 1
      if (approvedCount >= needed) {
        return { outcome: 'APPROVED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Majority of owners approved.' }
      }
      if (rejectedCount >= totalMembers - needed + 1) {
        return { outcome: 'REJECTED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Majority of owners cannot be reached.' }
      }
      return { outcome: 'PENDING', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Awaiting owner majority.' }
    }
    case 'OWNERSHIP_WEIGHTED_MAJORITY':
    case 'CONTRACT_BASED': {
      const totalWeightBp = input.members.reduce((s, m) => s + toBasisPoints(m.weightPercent), 0)
      if (approvedWeightBp >= quorumBp) {
        return { outcome: 'APPROVED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: `Weighted quorum (${input.quorumPercent}%) met.` }
      }
      if (totalWeightBp - rejectedWeightBp < quorumBp) {
        return { outcome: 'REJECTED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Weighted quorum can no longer be reached.' }
      }
      return { outcome: 'PENDING', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Awaiting weighted quorum.' }
    }
    case 'AUTHORIZED_REPRESENTATIVE': {
      if (repApproved) {
        return { outcome: 'APPROVED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Approved by authorized representative.' }
      }
      if (rejectedCount > 0) {
        return { outcome: 'REJECTED', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Rejected by owner/representative.' }
      }
      return { outcome: 'PENDING', approvedCount, rejectedCount, pendingCount, approvedWeightBp, rejectedWeightBp, reason: 'Awaiting authorized representative approval.' }
    }
  }
}

export interface DistributionRuleInput {
  readonly ownerId: string
  readonly method:
    | 'OWNERSHIP_PERCENTAGE'
    | 'FIXED_PERCENTAGE'
    | 'FIXED_AMOUNT'
    | 'CUSTOM'
    | 'PRIORITY_BASED'
    | 'HYBRID'
  readonly legalOwnershipPct: number
  readonly fixedPercentage?: number | null
  readonly fixedAmountCents?: bigint | null
  readonly priorityOrder?: number
  readonly capAmountCents?: bigint | null
}

/**
 * Computes financial distributions in exact integer cents, strictly decoupled
 * from legal ownership percentages when custom/fixed/priority rules apply.
 */
export function calculateDistributionCents(
  grossPoolCents: bigint,
  rules: readonly DistributionRuleInput[],
): Map<string, bigint> {
  if (grossPoolCents < 0n) throw new Error('Distribution pool cannot be negative.')
  const result = new Map<string, bigint>()
  let remaining = grossPoolCents

  const sorted = [...rules].sort((a, b) => (a.priorityOrder ?? 1) - (b.priorityOrder ?? 1))

  // First pass: FIXED_AMOUNT & PRIORITY_BASED / HYBRID fixed legs
  for (const r of sorted) {
    if (r.method === 'FIXED_AMOUNT' || (r.method === 'HYBRID' && r.fixedAmountCents)) {
      const desired = r.fixedAmountCents ?? 0n
      const capped = r.capAmountCents != null && desired > r.capAmountCents ? r.capAmountCents : desired
      const alloc = capped <= remaining ? capped : remaining
      result.set(r.ownerId, (result.get(r.ownerId) ?? 0n) + alloc)
      remaining -= alloc
    }
  }

  // Second pass: percentage-based rules against remaining pool (or gross pool for FIXED_PERCENTAGE when no fixed legs)
  const pctRules = sorted.filter(
    (r) =>
      r.method === 'OWNERSHIP_PERCENTAGE' ||
      r.method === 'FIXED_PERCENTAGE' ||
      r.method === 'CUSTOM' ||
      r.method === 'PRIORITY_BASED' ||
      (r.method === 'HYBRID' && r.fixedPercentage != null),
  )

  const baseForPct = remaining
  for (const r of pctRules) {
    if (remaining <= 0n) break
    const pct =
      r.method === 'OWNERSHIP_PERCENTAGE'
        ? r.legalOwnershipPct
        : (r.fixedPercentage ?? r.legalOwnershipPct)
    const bp = BigInt(toBasisPoints(pct))
    let alloc = (baseForPct * bp) / 10000n
    if (r.capAmountCents != null && alloc > r.capAmountCents) alloc = r.capAmountCents
    if (alloc > remaining) alloc = remaining
    result.set(r.ownerId, (result.get(r.ownerId) ?? 0n) + alloc)
    remaining -= alloc
  }

  return result
}

export interface LedgerBalanceSummary {
  readonly accruedCents: bigint
  readonly collectedCents: bigint
  readonly feesCents: bigint
  readonly expensesCents: bigint
  readonly retentionsHeldCents: bigint
  readonly adjustmentsCents: bigint
  readonly payoutsCents: bigint
  readonly disputedCents: bigint
  readonly payableBalanceCents: bigint
  readonly closingBalanceCents: bigint
}

export interface LedgerRowInput {
  readonly entryType:
    | 'RENTAL_INCOME'
    | 'OTHER_INCOME'
    | 'MANAGEMENT_FEE'
    | 'MAINTENANCE_EXPENSE'
    | 'UTILITIES'
    | 'INSURANCE'
    | 'TAXES'
    | 'RETENTION'
    | 'RETENTION_RELEASE'
    | 'ADJUSTMENT'
    | 'OWNER_PAYOUT'
    | 'REVERSAL'
  readonly basis: 'ACCRUED' | 'COLLECTED' | 'SETTLEMENT'
  readonly debitCents: bigint
  readonly creditCents: bigint
  readonly isDisputed?: boolean
}

export function computeOwnerBalances(
  rows: readonly LedgerRowInput[],
  openingBalanceCents = 0n,
): LedgerBalanceSummary {
  let accruedCents = 0n
  let collectedCents = 0n
  let feesCents = 0n
  let expensesCents = 0n
  let retentionsHeldCents = 0n
  let adjustmentsCents = 0n
  let payoutsCents = 0n
  let disputedCents = 0n
  let totalNetCashCents = openingBalanceCents
  let totalClosingCents = openingBalanceCents

  for (const row of rows) {
    const net = row.creditCents - row.debitCents
    totalClosingCents += net
    if (row.isDisputed) disputedCents += net > 0n ? net : -net

    if (row.basis === 'ACCRUED') {
      if (row.entryType === 'RENTAL_INCOME' || row.entryType === 'OTHER_INCOME') {
        accruedCents += net
      }
    } else {
      // COLLECTED or SETTLEMENT impacts payable cash balance
      totalNetCashCents += net
      if (row.entryType === 'RENTAL_INCOME' || row.entryType === 'OTHER_INCOME') {
        collectedCents += net
      }
    }

    switch (row.entryType) {
      case 'MANAGEMENT_FEE':
        feesCents += row.debitCents - row.creditCents
        break
      case 'MAINTENANCE_EXPENSE':
      case 'UTILITIES':
      case 'INSURANCE':
      case 'TAXES':
        expensesCents += row.debitCents - row.creditCents
        break
      case 'RETENTION':
        retentionsHeldCents += row.debitCents
        break
      case 'RETENTION_RELEASE':
        retentionsHeldCents -= row.creditCents
        break
      case 'ADJUSTMENT':
        adjustmentsCents += net
        break
      case 'OWNER_PAYOUT':
        payoutsCents += row.debitCents - row.creditCents
        break
      case 'REVERSAL':
        adjustmentsCents += net
        break
      default:
        break
    }
  }

  const payableBalanceCents = totalNetCashCents > 0n ? totalNetCashCents : 0n
  return {
    accruedCents,
    collectedCents,
    feesCents,
    expensesCents,
    retentionsHeldCents,
    adjustmentsCents,
    payoutsCents,
    disputedCents,
    payableBalanceCents,
    closingBalanceCents: totalClosingCents,
  }
}

export function validatePayoutRequest(params: {
  readonly requestedCents: bigint
  readonly deductionsCents: bigint
  readonly retentionsCents: bigint
  readonly availablePayableCents: bigint
  readonly bankAccountVerified: boolean
  readonly paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER'
}): { valid: boolean; netPayableCents: bigint; error?: string } {
  if (params.requestedCents <= 0n) {
    return { valid: false, netPayableCents: 0n, error: 'Requested payout amount must be positive.' }
  }
  if (params.deductionsCents < 0n || params.retentionsCents < 0n) {
    return { valid: false, netPayableCents: 0n, error: 'Deductions and retentions cannot be negative.' }
  }
  const net = params.requestedCents - params.deductionsCents - params.retentionsCents
  if (net <= 0n) {
    return { valid: false, netPayableCents: 0n, error: 'Net payable amount must be greater than zero.' }
  }
  if (net > params.availablePayableCents) {
    return {
      valid: false,
      netPayableCents: net,
      error: `Net payout (${fromCents(net)}) exceeds available payable balance (${fromCents(params.availablePayableCents)}).`,
    }
  }
  if (params.paymentMethod === 'BANK_TRANSFER' && !params.bankAccountVerified) {
    return {
      valid: false,
      netPayableCents: net,
      error: 'A verified bank account is required for bank transfer payouts.',
    }
  }
  return { valid: true, netPayableCents: net }
}

export function classifyDocumentExpiry(
  expiryDate: Date | string | null | undefined,
  warningDays = 30,
  now: Date = new Date(),
): 'NO_EXPIRY' | 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' {
  if (!expiryDate) return 'NO_EXPIRY'
  const expDay = toUtcDay(expiryDate)
  const today = toUtcDay(now)
  if (expDay < today) return 'EXPIRED'
  const warnMs = warningDays * 86_400_000
  if (expDay - today <= warnMs) return 'EXPIRING_SOON'
  return 'VALID'
}

export function requiresDualApprovalForPayout(
  netPayableCents: bigint,
  thresholdCents: bigint,
): boolean {
  return netPayableCents >= thresholdCents
}

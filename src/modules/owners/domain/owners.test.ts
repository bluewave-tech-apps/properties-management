import { describe, it, expect } from 'vitest'
import { randomBytes } from 'node:crypto'
import {
  computeBlindIndex,
  decryptPii,
  encryptPii,
  maskIban,
  maskIdentifier,
} from './pii-crypto'
import {
  calculateDistributionCents,
  canTransitionOwnerStatus,
  canTransitionPayoutStatus,
  canTransitionTransferStatus,
  classifyDocumentExpiry,
  computeOwnerBalances,
  doOwnershipWindowsOverlap,
  evaluateJointOwnershipVotes,
  evaluateOwnershipCompleteness,
  fromCents,
  requiresDualApprovalForPayout,
  toCents,
  validatePayoutRequest,
  validateTransferShare,
} from './validation-rules'

describe('Owners PII Crypto', () => {
  const key = randomBytes(32)
  const blindKey = randomBytes(32)

  it('encrypts and decrypts PII with AES-256-GCM', () => {
    const cipher = encryptPii('1098765432', key)
    expect(cipher).toBeTruthy()
    expect(cipher).not.toContain('1098765432')
    expect(decryptPii(cipher, key)).toBe('1098765432')
  })

  it('detects tampering via GCM auth tag', () => {
    const cipher = encryptPii('SA0380000000608010167519', key)!
    const parts = cipher.split(':')
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith('00') ? 'ff' : '00')
    expect(() => decryptPii(parts.join(':'), key)).toThrow()
  })

  it('produces normalized deterministic blind indexes for duplicate detection', () => {
    const h1 = computeBlindIndex('sa03-8000 0000', blindKey)
    const h2 = computeBlindIndex('SA0380000000', blindKey)
    expect(h1).toBe(h2)
    expect(h1).toHaveLength(64)
  })

  it('masks IDs and IBANs safely', () => {
    expect(maskIdentifier('1098765432', 4)).toBe('******5432')
    expect(maskIban('SA0380000000608010167519')).toBe('SA03****************7519')
  })
})

describe('Owners & Ownership Domain Rules', () => {
  it('enforces valid lifecycle transitions', () => {
    expect(canTransitionOwnerStatus('DRAFT', 'PENDING_VERIFICATION')).toBe(true)
    expect(canTransitionOwnerStatus('ARCHIVED', 'ACTIVE')).toBe(false)
    expect(canTransitionTransferStatus('APPROVED', 'EXECUTED')).toBe(true)
    expect(canTransitionTransferStatus('REVERSED', 'DRAFT')).toBe(false)
    expect(canTransitionPayoutStatus('PAID', 'REVERSED')).toBe(true)
    expect(canTransitionPayoutStatus('REVERSED', 'PAID')).toBe(false)
  })

  it('validates ownership completeness including 0.01% rounding remainder on 3-way splits', () => {
    const threeWay = evaluateOwnershipCompleteness([33.33, 33.33, 33.33])
    expect(threeWay.totalPercentage).toBe(99.99)
    expect(threeWay.isCompleteWithRoundingRemainder).toBe(true)
    expect(threeWay.isIncomplete).toBe(false)
    expect(threeWay.exceedsLimit).toBe(false)

    const exact = evaluateOwnershipCompleteness([60, 40])
    expect(exact.isExactComplete).toBe(true)

    const over = evaluateOwnershipCompleteness([60, 50])
    expect(over.exceedsLimit).toBe(true)

    const inc = evaluateOwnershipCompleteness([40, 30])
    expect(inc.isIncomplete).toBe(true)
    expect(inc.remainingPercentage).toBe(30)
  })

  it('detects overlapping ownership effective date windows', () => {
    expect(
      doOwnershipWindowsOverlap({ from: '2025-01-01', to: '2025-12-31' }, { from: '2025-06-01', to: null }),
    ).toBe(true)
    expect(
      doOwnershipWindowsOverlap({ from: '2024-01-01', to: '2024-12-31' }, { from: '2025-01-01', to: null }),
    ).toBe(false)
  })

  it('validates transfer percentage against available owner share', () => {
    expect(validateTransferShare(60, 25)).toMatchObject({ valid: true, remainingPercentage: 35 })
    expect(validateTransferShare(40, 50).valid).toBe(false)
    expect(validateTransferShare(40, 0).valid).toBe(false)
  })

  it('evaluates joint ownership votes and never treats silence as approval by default', () => {
    const unanimousPending = evaluateJointOwnershipVotes({
      policy: 'UNANIMOUS',
      quorumPercent: 100,
      silenceCountsAsApproval: false,
      members: [
        { ownerId: 'a', weightPercent: 60, decision: 'APPROVED' },
        { ownerId: 'b', weightPercent: 40, decision: 'PENDING' },
      ],
    })
    expect(unanimousPending.outcome).toBe('PENDING')

    const weighted = evaluateJointOwnershipVotes({
      policy: 'OWNERSHIP_WEIGHTED_MAJORITY',
      quorumPercent: 50.01,
      silenceCountsAsApproval: false,
      members: [
        { ownerId: 'a', weightPercent: 60, decision: 'APPROVED' },
        { ownerId: 'b', weightPercent: 40, decision: 'REJECTED' },
      ],
    })
    expect(weighted.outcome).toBe('APPROVED')

    const majority = evaluateJointOwnershipVotes({
      policy: 'MAJORITY_OF_OWNERS',
      quorumPercent: 50,
      silenceCountsAsApproval: false,
      members: [
        { ownerId: 'a', weightPercent: 70, decision: 'APPROVED' },
        { ownerId: 'b', weightPercent: 15, decision: 'REJECTED' },
        { ownerId: 'c', weightPercent: 15, decision: 'REJECTED' },
      ],
    })
    expect(majority.outcome).toBe('REJECTED')
  })

  it('calculates financial distributions in exact integer cents independent of legal shares', () => {
    const dist = calculateDistributionCents(toCents('10000.00'), [
      { ownerId: 'o1', method: 'FIXED_AMOUNT', legalOwnershipPct: 20, fixedAmountCents: toCents('2000.00'), priorityOrder: 1 },
      { ownerId: 'o1', method: 'FIXED_PERCENTAGE', legalOwnershipPct: 20, fixedPercentage: 50, priorityOrder: 2 },
      { ownerId: 'o2', method: 'FIXED_PERCENTAGE', legalOwnershipPct: 80, fixedPercentage: 50, priorityOrder: 3 },
    ])
    expect(fromCents(dist.get('o1') ?? 0n)).toBe('6000.00')
    expect(fromCents(dist.get('o2') ?? 0n)).toBe('4000.00')
  })

  it('distinguishes accrued vs collected vs payable vs paid balances accurately', () => {
    const bal = computeOwnerBalances([
      { entryType: 'RENTAL_INCOME', basis: 'ACCRUED', debitCents: 0n, creditCents: toCents('10000.00') },
      { entryType: 'RENTAL_INCOME', basis: 'COLLECTED', debitCents: 0n, creditCents: toCents('25000.00') },
      { entryType: 'MANAGEMENT_FEE', basis: 'COLLECTED', debitCents: toCents('1250.00'), creditCents: 0n },
      { entryType: 'RETENTION', basis: 'COLLECTED', debitCents: toCents('750.00'), creditCents: 0n },
      { entryType: 'OWNER_PAYOUT', basis: 'SETTLEMENT', debitCents: toCents('15000.00'), creditCents: 0n },
    ])
    expect(fromCents(bal.accruedCents)).toBe('10000.00')
    expect(fromCents(bal.collectedCents)).toBe('25000.00')
    expect(fromCents(bal.feesCents)).toBe('1250.00')
    expect(fromCents(bal.retentionsHeldCents)).toBe('750.00')
    expect(fromCents(bal.payoutsCents)).toBe('15000.00')
    expect(fromCents(bal.payableBalanceCents)).toBe('8000.00')
    expect(fromCents(bal.closingBalanceCents)).toBe('18000.00')
  })

  it('validates payout balance limits, bank verification, and dual approval thresholds', () => {
    expect(
      validatePayoutRequest({
        requestedCents: toCents('10000.00'),
        deductionsCents: 0n,
        retentionsCents: 0n,
        availablePayableCents: toCents('8000.00'),
        bankAccountVerified: true,
        paymentMethod: 'BANK_TRANSFER',
      }).valid,
    ).toBe(false)

    expect(
      validatePayoutRequest({
        requestedCents: toCents('5000.00'),
        deductionsCents: 0n,
        retentionsCents: 0n,
        availablePayableCents: toCents('8000.00'),
        bankAccountVerified: false,
        paymentMethod: 'BANK_TRANSFER',
      }).valid,
    ).toBe(false)

    expect(requiresDualApprovalForPayout(toCents('50000.00'), toCents('50000.00'))).toBe(true)
    expect(requiresDualApprovalForPayout(toCents('49999.99'), toCents('50000.00'))).toBe(false)
  })

  it('classifies document expiration windows correctly', () => {
    const now = new Date('2026-12-26T00:00:00Z')
    expect(classifyDocumentExpiry(null, 30, now)).toBe('NO_EXPIRY')
    expect(classifyDocumentExpiry('2026-12-20', 30, now)).toBe('EXPIRED')
    expect(classifyDocumentExpiry('2027-01-10', 30, now)).toBe('EXPIRING_SOON')
    expect(classifyDocumentExpiry('2027-06-01', 30, now)).toBe('VALID')
  })
})

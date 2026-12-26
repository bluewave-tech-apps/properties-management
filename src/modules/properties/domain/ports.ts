import type { PrismaTx } from '@/core/db/rls-context'

export interface UnitObligationResult {
  readonly blocked: boolean
  readonly reasons: readonly string[]
}

/**
 * Integration port for future Rental / Sales / Legal modules.
 * Called inside the transformation transaction before splitting or merging units.
 */
export interface UnitObligationChecker {
  checkUnits(tx: PrismaTx, companyId: string, unitIds: readonly string[]): Promise<UnitObligationResult>
}

/**
 * Default DB-backed stub checking the unit's manual `hasActiveExternalObligation`
 * and `legalLock` flags plus operational/availability statuses.
 */
export class DefaultUnitObligationChecker implements UnitObligationChecker {
  async checkUnits(
    tx: PrismaTx,
    companyId: string,
    unitIds: readonly string[],
  ): Promise<UnitObligationResult> {
    const units = await tx.unit.findMany({
      where: { companyId, id: { in: [...unitIds] } },
      select: {
        id: true,
        code: true,
        operationalStatus: true,
        availabilityStatus: true,
        legalStatus: true,
        hasActiveExternalObligation: true,
        legalLock: true,
      },
    })

    const reasons: string[] = []
    for (const u of units) {
      if (u.operationalStatus === 'TRANSFORMED' || u.operationalStatus === 'ARCHIVED') {
        reasons.push(`Unit ${u.code} is already ${u.operationalStatus}.`)
      }
      if (u.hasActiveExternalObligation) {
        reasons.push(`Unit ${u.code} has an active external contractual obligation.`)
      }
      if (u.legalLock || u.legalStatus === 'DISPUTED' || u.legalStatus === 'LIEN') {
        reasons.push(`Unit ${u.code} is legally locked (${u.legalStatus}).`)
      }
      if (u.availabilityStatus === 'RENTED' || u.availabilityStatus === 'SOLD' || u.availabilityStatus === 'OCCUPIED') {
        reasons.push(`Unit ${u.code} is currently ${u.availabilityStatus}.`)
      }
    }

    return { blocked: reasons.length > 0, reasons }
  }
}

export interface FeeRuleChangeEvent {
  readonly companyId: string
  readonly agreementId: string
  readonly feeRuleId: string
  readonly effectiveFrom: Date
  readonly effectiveTo: Date | null
}

/**
 * Integration port for future Finance / Billing modules to react to new
 * management fee rules without duplicating financial ledger tables here.
 */
export interface AgreementFinanceHook {
  onFeeRuleCreated(tx: PrismaTx, event: FeeRuleChangeEvent): Promise<void>
}

export class NoopAgreementFinanceHook implements AgreementFinanceHook {
  async onFeeRuleCreated(_tx: PrismaTx, _event: FeeRuleChangeEvent): Promise<void> {
    // Ready to plug in Finance/Accounting module when implemented.
  }
}

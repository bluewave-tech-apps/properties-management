import type { PrismaTx } from '@/core/db/rls-context'

export interface AccountingPostingEvent {
  readonly companyId: string
  readonly ledgerEntryId: string
  readonly entryNo: string
  readonly ownerId: string
  readonly entryType: string
  readonly basis: 'ACCRUED' | 'COLLECTED' | 'SETTLEMENT'
  readonly debitAmount: string
  readonly creditAmount: string
  readonly currencyId: string
  readonly entryDate: Date
  readonly idempotencyKey: string
}

/**
 * Integration port for future Accounting / General Ledger modules.
 * Called inside the ledger transaction whenever an owner financial entry is posted.
 */
export interface OwnerAccountingPort {
  onLedgerEntryPosted(tx: PrismaTx, event: AccountingPostingEvent): Promise<void>
}

export class NoopOwnerAccountingAdapter implements OwnerAccountingPort {
  async onLedgerEntryPosted(_tx: PrismaTx, _event: AccountingPostingEvent): Promise<void> {
    // Hook point for future double-entry GL posting when Accounting module is introduced.
  }
}

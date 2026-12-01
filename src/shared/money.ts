import { AppError } from './errors'

/**
 * Money in minor units (cents). Never use floats for money.
 */
export class Money {
  private constructor(
    readonly cents: number,
    readonly currency: string,
  ) {}

  static fromCents(cents: number, currency = 'USD'): Money {
    if (!Number.isInteger(cents)) throw AppError.validation('Money cents must be an integer')
    if (cents < 0) throw AppError.validation('Money cannot be negative')
    if (!/^[A-Z]{3}$/.test(currency)) throw AppError.validation('Currency must be ISO-4217 (3 letters)')
    return new Money(cents, currency)
  }

  static zero(currency = 'USD'): Money {
    return new Money(0, currency)
  }

  add(other: Money): Money {
    assertSameCurrency(this, other)
    return new Money(this.cents + other.cents, this.currency)
  }

  subtract(other: Money): Money {
    assertSameCurrency(this, other)
    const next = this.cents - other.cents
    if (next < 0) throw AppError.validation('Money cannot be negative')
    return new Money(next, this.currency)
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency
  }

  /** e.g. "$1,234.50" */
  format(locale = 'en-US'): string {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: this.currency }).format(
      this.cents / 100,
    )
  }

  toJSON(): { cents: number; currency: string } {
    return { cents: this.cents, currency: this.currency }
  }
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) throw AppError.validation('Currency mismatch')
}

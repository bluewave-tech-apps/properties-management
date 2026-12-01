import { describe, it, expect } from 'vitest'
import { Money } from './money'

describe('Money', () => {
  it('fromCents rejects non-integer', () => {
    expect(() => Money.fromCents(1.5)).toThrow()
  })
  it('fromCents rejects negative', () => {
    expect(() => Money.fromCents(-1)).toThrow()
  })
  it('fromCents rejects bad currency', () => {
    expect(() => Money.fromCents(100, 'usd')).toThrow()
    expect(() => Money.fromCents(100, 'US')).toThrow()
  })
  it('add/subtract same currency', () => {
    const a = Money.fromCents(100)
    const b = Money.fromCents(50)
    expect(a.add(b).cents).toBe(150)
    expect(a.subtract(b).cents).toBe(50)
  })
  it('subtract rejects going negative', () => {
    expect(() => Money.fromCents(50).subtract(Money.fromCents(100))).toThrow()
  })
  it('currency mismatch rejected', () => {
    expect(() => Money.fromCents(100, 'USD').add(Money.fromCents(100, 'EUR'))).toThrow()
  })
  it('format produces currency string', () => {
    expect(Money.fromCents(123450).format('en-US')).toContain('1,234.50')
  })
  it('zero', () => {
    expect(Money.zero().cents).toBe(0)
  })
})

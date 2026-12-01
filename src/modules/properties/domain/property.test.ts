import { describe, it, expect } from 'vitest'
import { createProperty, isAvailable, isForRent, isForSale } from './property'
import type { Property } from './property'

const base = {
  id: 'p1',
  title: 'Cozy Apartment',
  description: 'Nice place',
  type: 'APARTMENT' as const,
  listingType: 'SALE' as const,
  status: 'AVAILABLE' as const,
  priceCents: 25000000,
  currency: 'USD',
  bedrooms: 2,
  bathrooms: 1,
  areaSqm: 75,
  city: 'Austin',
  address: '123 Main St',
  imageUrls: ['https://example.com/a.jpg'],
  featured: true,
  published: true,
  createdAt: new Date('2024-01-01T00:00:00Z'),
  updatedAt: new Date('2024-01-01T00:00:00Z'),
}

describe('createProperty', () => {
  it('trims title and defaults imageUrls', () => {
    const r = createProperty({ ...base, title: '  Spacious House  ', imageUrls: undefined })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.title).toBe('Spacious House')
      expect(r.value.imageUrls).toEqual([])
    }
  })
  it('rejects empty title', () => {
    expect(createProperty({ ...base, title: '   ' }).ok).toBe(false)
  })
  it('rejects negative priceCents', () => {
    expect(createProperty({ ...base, priceCents: -1 }).ok).toBe(false)
  })
  it('rejects non-integer priceCents', () => {
    expect(createProperty({ ...base, priceCents: 10.5 }).ok).toBe(false)
  })
  it('rejects bad currency', () => {
    expect(createProperty({ ...base, currency: 'usd' }).ok).toBe(false)
  })
  it('rejects negative bedrooms', () => {
    expect(createProperty({ ...base, bedrooms: -1 }).ok).toBe(false)
  })
  it('allows null optional numerics', () => {
    const r = createProperty({ ...base, bedrooms: null, bathrooms: null, areaSqm: null })
    expect(r.ok).toBe(true)
  })
})

describe('predicates', () => {
  const p = base as unknown as Property
  it('isAvailable', () => expect(isAvailable(p)).toBe(true))
  it('isForRent false for sale', () => expect(isForRent(p)).toBe(false))
  it('isForSale true for sale', () => expect(isForSale(p)).toBe(true))
  it('isForRent true for rent', () => expect(isForRent({ ...p, listingType: 'RENT' })).toBe(true))
})

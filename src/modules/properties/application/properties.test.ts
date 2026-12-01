import { describe, it, expect } from 'vitest'
import { PropertyId } from '@/shared'
import type { Property } from '../domain'
import { InMemoryPropertyRepository } from './in-memory-property-repository'
import { listProperties, getProperty } from './list-properties'
import { getLandingStats } from './get-landing-stats'
import { listFeaturedProperties } from './list-featured'
import { createPropertyUseCase, updatePropertyUseCase, deletePropertyUseCase } from './manage-property'

let seq = 0
function makeProperty(overrides: Partial<Property> = {}): Property {
  seq++
  return {
    id: PropertyId(`p${seq}`),
    title: `Property ${seq}`,
    description: null,
    type: 'APARTMENT',
    listingType: 'SALE',
    status: 'AVAILABLE',
    priceCents: 10000000,
    currency: 'USD',
    bedrooms: 2,
    bathrooms: 1,
    areaSqm: 60,
    city: 'Austin',
    address: null,
    imageUrls: [],
    featured: false,
    published: true,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
    ...overrides,
  }
}

describe('listProperties', () => {
  it('filters + paginates + maps to DTO', async () => {
    const repo = new InMemoryPropertyRepository()
    repo.seed([
      makeProperty({ listingType: 'RENT', status: 'AVAILABLE' }),
      makeProperty({ listingType: 'RENT', status: 'RENTED' }),
      makeProperty({ listingType: 'SALE', status: 'AVAILABLE' }),
    ])
    const page = await listProperties(repo, { listingType: 'RENT' }, { page: 1, pageSize: 12 })
    expect(page.total).toBe(2)
    expect(page.items.every((p) => p.listingType === 'RENT')).toBe(true)
    expect(page.items[0].createdAt).toBe('2024-01-01T00:00:00.000Z')
    expect('coverImageUrl' in page.items[0]).toBe(true)
  })

  it('empty repo returns empty page', async () => {
    const repo = new InMemoryPropertyRepository()
    const page = await listProperties(repo, {}, { page: 1, pageSize: 12 })
    expect(page.items).toEqual([])
    expect(page.total).toBe(0)
    expect(page.totalPages).toBe(1)
  })

  it('getProperty returns null when missing', async () => {
    const repo = new InMemoryPropertyRepository()
    expect(await getProperty(repo, PropertyId('nope'))).toBeNull()
  })
})

describe('getLandingStats', () => {
  it('counts only published + available; forRent requires RENT', async () => {
    const repo = new InMemoryPropertyRepository()
    repo.seed([
      makeProperty({ status: 'AVAILABLE', listingType: 'SALE' }), // available
      makeProperty({ status: 'AVAILABLE', listingType: 'RENT' }), // available + forRent
      makeProperty({ status: 'RENTED', listingType: 'RENT' }), // not available
      makeProperty({ status: 'SOLD', listingType: 'SALE' }), // not available
      makeProperty({ status: 'AVAILABLE', listingType: 'RENT', published: false }), // draft, not counted
    ])
    const customers = { count: async () => 7 }
    const stats = await getLandingStats(repo, customers)
    expect(stats).toEqual({ availableCount: 2, forRentCount: 1, customerCount: 7 })
  })

  it('zero everything on empty data', async () => {
    const repo = new InMemoryPropertyRepository()
    const stats = await getLandingStats(repo, { count: async () => 0 })
    expect(stats).toEqual({ availableCount: 0, forRentCount: 0, customerCount: 0 })
  })
})

describe('listFeaturedProperties', () => {
  it('returns published featured up to limit', async () => {
    const repo = new InMemoryPropertyRepository()
    repo.seed([
      makeProperty({ featured: true }),
      makeProperty({ featured: true, published: false }),
      makeProperty({ featured: false }),
      makeProperty({ featured: true }),
    ])
    const featured = await listFeaturedProperties(repo, 1)
    expect(featured).toHaveLength(1)
  })
})

describe('manage-property', () => {
  const data = {
    title: 'New',
    description: null,
    type: 'HOUSE' as const,
    listingType: 'SALE' as const,
    status: 'AVAILABLE' as const,
    priceCents: 5000,
    currency: 'USD',
    bedrooms: null,
    bathrooms: null,
    areaSqm: null,
    city: null,
    address: null,
    imageUrls: [],
    featured: false,
    published: true,
  }

  it('create rejects empty title', async () => {
    const repo = new InMemoryPropertyRepository()
    const r = await createPropertyUseCase(repo, { ...data, title: '  ' })
    expect(r.ok).toBe(false)
  })
  it('create rejects negative price', async () => {
    const repo = new InMemoryPropertyRepository()
    const r = await createPropertyUseCase(repo, { ...data, priceCents: -1 })
    expect(r.ok).toBe(false)
  })
  it('create ok', async () => {
    const repo = new InMemoryPropertyRepository()
    const r = await createPropertyUseCase(repo, data)
    expect(r.ok).toBe(true)
  })
  it('update not found', async () => {
    const repo = new InMemoryPropertyRepository()
    const r = await updatePropertyUseCase(repo, PropertyId('x'), { title: 'y' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.code).toBe('NOT_FOUND')
  })
  it('update ok', async () => {
    const repo = new InMemoryPropertyRepository()
    const created = await repo.create(data)
    const r = await updatePropertyUseCase(repo, created.id, { priceCents: 9999 })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value.priceCents).toBe(9999)
  })
  it('delete ok + not found', async () => {
    const repo = new InMemoryPropertyRepository()
    const created = await repo.create(data)
    expect((await deletePropertyUseCase(repo, created.id)).ok).toBe(true)
    expect((await deletePropertyUseCase(repo, created.id)).ok).toBe(false)
  })
})

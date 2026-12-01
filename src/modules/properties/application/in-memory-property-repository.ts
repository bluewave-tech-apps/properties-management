import { toPage, pageOffset, normalizePageRequest, PropertyId   } from '@/shared'
import type {Page, PageRequest} from '@/shared';
import type {
  PropertyRepository,
  PropertyFilters,
  CreatePropertyData,
  UpdatePropertyData, Property
} from '../domain'

/** Test double. Real impl: infrastructure Prisma. */
export class InMemoryPropertyRepository implements PropertyRepository {
  private items: Property[] = []
  private seq = 0

  seed(items: Property[]): void {
    this.items = [...items]
  }

  async findMany(filters: PropertyFilters, page: PageRequest): Promise<Page<Property>> {
    const req = normalizePageRequest(page)
    const filtered = this.applyFilters(filters)
    const total = filtered.length
    const slice = filtered.slice(pageOffset(req), pageOffset(req) + req.pageSize)
    return toPage(slice, total, req)
  }

  async findById(id: PropertyId): Promise<Property | null> {
    return this.items.find((p) => p.id === id) ?? null
  }

  async count(filters: PropertyFilters): Promise<number> {
    return this.applyFilters(filters).length
  }

  async listFeatured(limit: number): Promise<readonly Property[]> {
    return this.applyFilters({ featured: true, publishedOnly: true }).slice(0, limit)
  }

  async create(data: CreatePropertyData): Promise<Property> {
    const now = new Date()
    const property: Property = { ...data, id: PropertyId(`mem-${++this.seq}`), createdAt: now, updatedAt: now }
    this.items.push(property)
    return property
  }

  async update(id: PropertyId, data: UpdatePropertyData): Promise<Property | null> {
    const idx = this.items.findIndex((p) => p.id === id)
    if (idx === -1) return null
    const updated: Property = { ...this.items[idx], ...data, id, updatedAt: new Date() }
    this.items[idx] = updated
    return updated
  }

  async delete(id: PropertyId): Promise<boolean> {
    const before = this.items.length
    this.items = this.items.filter((p) => p.id !== id)
    return this.items.length < before
  }

  private applyFilters(f: PropertyFilters): Property[] {
    return this.items.filter((p) => {
      if (f.listingType && p.listingType !== f.listingType) return false
      if (f.status && p.status !== f.status) return false
      if (f.type && p.type !== f.type) return false
      if (f.featured != null && p.featured !== f.featured) return false
      if (f.publishedOnly && !p.published) return false
      if (f.city && (p.city ?? '').toLowerCase() !== f.city.toLowerCase()) return false
      if (f.q) {
        const q = f.q.toLowerCase()
        const hay = `${p.title} ${p.description ?? ''} ${p.city ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }
}

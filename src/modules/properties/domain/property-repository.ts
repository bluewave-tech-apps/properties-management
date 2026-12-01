import type { Page, PageRequest, PropertyId } from '@/shared'
import type { Property } from './property'
import type { ListingType } from './listing-type'
import type { PropertyStatus } from './property-status'
import type { PropertyType } from './property-type'

export interface PropertyFilters {
  readonly listingType?: ListingType
  readonly status?: PropertyStatus
  readonly type?: PropertyType
  readonly featured?: boolean
  readonly publishedOnly?: boolean
  readonly city?: string
  /** free-text match on title/description/city */
  readonly q?: string
}

/** Fields needed to create a property (id + timestamps assigned by infrastructure). */
export type CreatePropertyData = Omit<Property, 'id' | 'createdAt' | 'updatedAt'>

/** Partial update; undefined fields are left unchanged. */
export type UpdatePropertyData = Partial<CreatePropertyData>

export interface PropertyRepository {
  findMany: (filters: PropertyFilters, page: PageRequest) => Promise<Page<Property>>
  findById: (id: PropertyId) => Promise<Property | null>
  count: (filters: PropertyFilters) => Promise<number>
  listFeatured: (limit: number) => Promise<readonly Property[]>
  create: (data: CreatePropertyData) => Promise<Property>
  update: (id: PropertyId, data: UpdatePropertyData) => Promise<Property | null>
  delete: (id: PropertyId) => Promise<boolean>
}

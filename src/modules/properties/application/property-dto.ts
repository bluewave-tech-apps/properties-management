import type { Property } from '../domain'

/** Serializable view crossing the interface boundary. No Prisma types. */
export interface PropertyDTO {
  readonly id: string
  readonly title: string
  readonly description: string | null
  readonly type: string
  readonly listingType: string
  readonly status: string
  readonly priceCents: number
  readonly currency: string
  readonly bedrooms: number | null
  readonly bathrooms: number | null
  readonly areaSqm: number | null
  readonly city: string | null
  readonly address: string | null
  readonly imageUrls: readonly string[]
  readonly coverImageUrl: string | null
  readonly featured: boolean
  readonly published: boolean
  readonly createdAt: string
  readonly updatedAt: string
}

export function toPropertyDTO(p: Property): PropertyDTO {
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    type: p.type,
    listingType: p.listingType,
    status: p.status,
    priceCents: p.priceCents,
    currency: p.currency,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    areaSqm: p.areaSqm,
    city: p.city,
    address: p.address,
    imageUrls: [...p.imageUrls],
    coverImageUrl: p.imageUrls[0] ?? null,
    featured: p.featured,
    published: p.published,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }
}

export interface LandingStatsDTO {
  readonly availableCount: number
  readonly forRentCount: number
  readonly customerCount: number
}

export const LISTING_TYPES = ['RENT', 'SALE'] as const
export type ListingType = (typeof LISTING_TYPES)[number]
export const isListingType = (v: unknown): v is ListingType =>
  typeof v === 'string' && (LISTING_TYPES as readonly string[]).includes(v)

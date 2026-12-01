import { AppError, ok, err, PropertyId } from '@/shared'
import type { Result } from '@/shared'
import type { PropertyType } from './property-type'
import type { ListingType } from './listing-type'
import type { PropertyStatus } from './property-status'
import { isPropertyType } from './property-type'
import { isListingType } from './listing-type'
import { isPropertyStatus } from './property-status'

export interface Property {
  readonly id: PropertyId
  readonly title: string
  readonly description: string | null
  readonly type: PropertyType
  readonly listingType: ListingType
  readonly status: PropertyStatus
  readonly priceCents: number
  readonly currency: string
  readonly bedrooms: number | null
  readonly bathrooms: number | null
  readonly areaSqm: number | null
  readonly city: string | null
  readonly address: string | null
  readonly imageUrls: readonly string[]
  readonly featured: boolean
  readonly published: boolean
  readonly createdAt: Date
  readonly updatedAt: Date
}

/** Raw (untrusted) input; validation happens in `createProperty`. */
export interface PropertyInput {
  id: string
  title?: string | null
  description?: string | null
  type: unknown
  listingType: unknown
  status: unknown
  priceCents: number
  currency?: string
  bedrooms?: number | null
  bathrooms?: number | null
  areaSqm?: number | null
  city?: string | null
  address?: string | null
  imageUrls?: readonly string[]
  featured?: boolean
  published?: boolean
  createdAt?: Date
  updatedAt?: Date
}

/** Validate + normalize raw input into a Property. Pure. */
export function createProperty(input: PropertyInput): Result<Property, AppError> {
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title) return err(AppError.validation('Property title is required'))

  if (!isPropertyType(input.type)) return err(AppError.validation(`Invalid property type: ${String(input.type)}`))
  if (!isListingType(input.listingType)) return err(AppError.validation(`Invalid listing type: ${String(input.listingType)}`))
  if (!isPropertyStatus(input.status)) return err(AppError.validation(`Invalid status: ${String(input.status)}`))

  if (!Number.isInteger(input.priceCents) || input.priceCents < 0)
    return err(AppError.validation('priceCents must be a non-negative integer'))

  const currency = input.currency ?? 'USD'
  if (!/^[A-Z]{3}$/.test(currency)) return err(AppError.validation('currency must be ISO-4217 (3 uppercase letters)'))

  const bedroomsErr = validateNonNegativeIntOrNull(input.bedrooms, 'bedrooms')
  if (bedroomsErr) return err(bedroomsErr)
  const bathroomsErr = validateNonNegativeIntOrNull(input.bathrooms, 'bathrooms')
  if (bathroomsErr) return err(bathroomsErr)
  const areaErr = validateNonNegativeOrNull(input.areaSqm, 'areaSqm')
  if (areaErr) return err(areaErr)

  return ok({
    id: PropertyId(input.id),
    title,
    description: normalizeNullableString(input.description),
    type: input.type,
    listingType: input.listingType,
    status: input.status,
    priceCents: input.priceCents,
    currency,
    bedrooms: input.bedrooms ?? null,
    bathrooms: input.bathrooms ?? null,
    areaSqm: input.areaSqm ?? null,
    city: normalizeNullableString(input.city),
    address: normalizeNullableString(input.address),
    imageUrls: Array.isArray(input.imageUrls) ? input.imageUrls.filter(Boolean) : [],
    featured: input.featured ?? false,
    published: input.published ?? true,
    createdAt: input.createdAt ?? new Date(),
    updatedAt: input.updatedAt ?? new Date(),
  })
}

export const isAvailable = (p: Pick<Property, 'status'>): boolean => p.status === 'AVAILABLE'
export const isForRent = (p: Pick<Property, 'listingType'>): boolean => p.listingType === 'RENT'
export const isForSale = (p: Pick<Property, 'listingType'>): boolean => p.listingType === 'SALE'

function normalizeNullableString(v: string | null | undefined): string | null {
  if (v == null) return null
  const t = v.trim()
  return t === '' ? null : t
}

function validateNonNegativeIntOrNull(v: number | null | undefined, field: string): AppError | null {
  if (v == null) return null
  if (!Number.isInteger(v) || v < 0) return AppError.validation(`${field} must be a non-negative integer or null`)
  return null
}

function validateNonNegativeOrNull(v: number | null | undefined, field: string): AppError | null {
  if (v == null) return null
  if (typeof v !== 'number' || Number.isNaN(v) || v < 0) return AppError.validation(`${field} must be a non-negative number or null`)
  return null
}

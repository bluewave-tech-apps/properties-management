import { z } from 'zod'

export const PropertyTypeSchema = z.enum(['APARTMENT', 'HOUSE', 'VILLA', 'LAND', 'COMMERCIAL', 'OTHER'])
export const ListingTypeSchema = z.enum(['RENT', 'SALE'])
export const PropertyStatusSchema = z.enum(['AVAILABLE', 'RENTED', 'SOLD', 'RESERVED'])

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(12),
})

export const PropertyFiltersSchema = z.object({
  listingType: ListingTypeSchema.optional(),
  status: PropertyStatusSchema.optional(),
  type: PropertyTypeSchema.optional(),
  featured: z.coerce.boolean().optional(),
  publishedOnly: z.coerce.boolean().optional(),
  city: z.string().trim().optional(),
  q: z.string().trim().optional(),
})

/** Shared field validation; used by both list filters and admin create/edit form. */
export const CreatePropertySchema = z.object({
  title: z.string().trim().min(1, 'title is required').max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  type: PropertyTypeSchema.default('OTHER'),
  listingType: ListingTypeSchema.default('SALE'),
  status: PropertyStatusSchema.default('AVAILABLE'),
  priceCents: z.coerce.number().int('price must be a whole number').min(0, 'price cannot be negative'),
  currency: z.string().trim().length(3).toUpperCase().default('USD'),
  bedrooms: z.coerce.number().int().min(0).optional().nullable(),
  bathrooms: z.coerce.number().int().min(0).optional().nullable(),
  areaSqm: z.coerce.number().min(0).optional().nullable(),
  city: z.string().trim().max(200).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  imageUrls: z.array(z.string().url()).default([]),
  featured: z.coerce.boolean().default(false),
  published: z.coerce.boolean().default(true),
})

export const UpdatePropertySchema = CreatePropertySchema.partial()

export const IdSchema = z.object({ id: z.string().min(1) })

export type CreatePropertyInput = z.infer<typeof CreatePropertySchema>

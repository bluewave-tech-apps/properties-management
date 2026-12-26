import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { normalizePageRequest, pageOffset, toPage } from '@/shared'
import { withPublicRlsContext } from '@/core/db/rls-context'
import { dec } from '../application/pm-helpers'
import type { PropertyDTO } from '../application/property-dto'
import { PropertyId } from '@/shared'

const PublicFiltersSchema = z.object({
  listingType: z.enum(['RENT', 'SALE']).optional(),
  status: z.enum(['AVAILABLE', 'RENTED', 'SOLD', 'RESERVED']).optional(),
  type: z.string().optional(),
  propertyTypeId: z.string().uuid().optional(),
  city: z.string().optional(),
  q: z.string().optional(),
})

const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(50).optional(),
})

interface PublicPropertyRow {
  id: string
  nameEn: string
  nameAr: string
  descriptionEn: string | null
  listingType: 'RENT' | 'SALE' | null
  askingPrice: unknown
  bedrooms: number | null
  bathrooms: number | null
  builtUpAreaSqm: unknown
  landAreaSqm: unknown
  addressLine1: string | null
  isFeatured: boolean
  isPublished: boolean
  createdAt: Date
  updatedAt: Date
  propertyType: { code: string; nameEn: string }
  city: { nameEn: string } | null
  currency: { code: string } | null
  media: { externalUrl: string | null }[]
}

function mapToPublicDTO(row: PublicPropertyRow): PropertyDTO {
  const price = dec(row.askingPrice as never) ?? 0
  const images = row.media.map((m) => m.externalUrl).filter((u): u is string => Boolean(u))
  const mappedType = ['APARTMENT', 'HOUSE', 'VILLA', 'LAND', 'COMMERCIAL', 'OTHER'].includes(
    row.propertyType.code.toUpperCase(),
  )
    ? (row.propertyType.code.toUpperCase() as PropertyDTO['type'])
    : 'OTHER'
  return {
    id: PropertyId(row.id),
    title: row.nameEn,
    description: row.descriptionEn,
    type: mappedType,
    listingType: row.listingType ?? 'SALE',
    status: 'AVAILABLE',
    priceCents: Math.round(price * 100),
    currency: row.currency?.code ?? 'USD',
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    areaSqm: dec(row.builtUpAreaSqm as never) ?? dec(row.landAreaSqm as never),
    city: row.city?.nameEn ?? null,
    address: row.addressLine1,
    imageUrls: images,
    coverImageUrl: images[0] ?? null,
    featured: row.isFeatured,
    published: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

const PUBLIC_SELECT = {
  id: true,
  nameEn: true,
  nameAr: true,
  descriptionEn: true,
  listingType: true,
  askingPrice: true,
  bedrooms: true,
  bathrooms: true,
  builtUpAreaSqm: true,
  landAreaSqm: true,
  addressLine1: true,
  isFeatured: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,
  propertyType: { select: { code: true, nameEn: true } },
  city: { select: { nameEn: true } },
  currency: { select: { code: true } },
  media: {
    where: { isPublished: true, visibility: 'PUBLIC' as const, approvalStatus: 'APPROVED' as const },
    orderBy: [{ isPrimary: 'desc' as const }, { displayOrder: 'asc' as const }],
    take: 8,
    select: { externalUrl: true },
  },
}

/** Public landing stats strictly executed under `anon` RLS context. */
export const getLandingStatsFn = createServerFn({ method: 'GET' }).handler(async () => {
  return withPublicRlsContext(async (tx) => {
    const [totalProperties, availableForSale, availableForRent] = await Promise.all([
      tx.property.count({
        where: { isPublished: true, lifecycleStatus: 'ACTIVE', approvalStatus: 'APPROVED' },
      }),
      tx.property.count({
        where: {
          isPublished: true,
          lifecycleStatus: 'ACTIVE',
          approvalStatus: 'APPROVED',
          listingType: 'SALE',
        },
      }),
      tx.property.count({
        where: {
          isPublished: true,
          lifecycleStatus: 'ACTIVE',
          approvalStatus: 'APPROVED',
          listingType: 'RENT',
        },
      }),
    ])
    return {
      totalProperties,
      availableCount: availableForSale + availableForRent,
      forRentCount: availableForRent,
      customerCount: 0,
    }
  })
})

/** Public featured listings strictly under `anon` RLS context. */
export const listFeaturedPropertiesFn = createServerFn({ method: 'GET' })
  .validator(z.object({ limit: z.coerce.number().int().min(1).max(24).default(6) }))
  .handler(async ({ data }) => {
    return withPublicRlsContext(async (tx) => {
      const rows = await tx.property.findMany({
        where: {
          isPublished: true,
          isFeatured: true,
          lifecycleStatus: 'ACTIVE',
          approvalStatus: 'APPROVED',
        },
        orderBy: { createdAt: 'desc' },
        take: data.limit,
        select: PUBLIC_SELECT,
      })
      return rows.map((r) => mapToPublicDTO(r as unknown as PublicPropertyRow))
    })
  })

/** Public property catalog strictly under `anon` RLS context. */
export const listPropertiesFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({ filters: PublicFiltersSchema.optional(), page: PaginationSchema.optional() }),
  )
  .handler(async ({ data }) => {
    const req = normalizePageRequest(data.page)
    const f = data.filters ?? {}
    return withPublicRlsContext(async (tx) => {
      const where = {
        isPublished: true,
        lifecycleStatus: 'ACTIVE' as const,
        approvalStatus: 'APPROVED' as const,
        ...(f.listingType ? { listingType: f.listingType } : {}),
        ...(f.propertyTypeId ? { propertyTypeId: f.propertyTypeId } : {}),
        ...(f.city
          ? { city: { nameEn: { contains: f.city, mode: 'insensitive' as const } } }
          : {}),
        ...(f.q
          ? {
              OR: [
                { nameEn: { contains: f.q, mode: 'insensitive' as const } },
                { nameAr: { contains: f.q, mode: 'insensitive' as const } },
                { descriptionEn: { contains: f.q, mode: 'insensitive' as const } },
                { code: { contains: f.q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      }

      const [rows, total] = await Promise.all([
        tx.property.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pageOffset(req),
          take: req.pageSize,
          select: PUBLIC_SELECT,
        }),
        tx.property.count({ where }),
      ])
      return toPage(
        rows.map((r) => mapToPublicDTO(r as unknown as PublicPropertyRow)),
        total,
        req,
      )
    })
  })

/** Public property detail strictly under `anon` RLS context. */
export const getPropertyFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    return withPublicRlsContext(async (tx) => {
      const row = await tx.property.findFirst({
        where: {
          id: data.id,
          isPublished: true,
          lifecycleStatus: 'ACTIVE',
          approvalStatus: 'APPROVED',
        },
        select: PUBLIC_SELECT,
      })
      return row ? mapToPublicDTO(row as unknown as PublicPropertyRow) : null
    })
  })

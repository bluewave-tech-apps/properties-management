import { toPage, normalizePageRequest, pageOffset, PropertyId   } from '@/shared'
import type {Page, PageRequest} from '@/shared';
import { getPrisma } from '@/core/db/prisma'
import type { PrismaClient, Property as PrismaPropertyRow } from '@/generated/prisma/client'
import type {
  PropertyRepository,
  PropertyFilters,
  CreatePropertyData,
  UpdatePropertyData,
  Property,
} from '../domain'

export class PrismaPropertyRepository implements PropertyRepository {
  constructor(private readonly prisma: PrismaClient = getPrisma()) {}

  async findMany(filters: PropertyFilters, page: PageRequest): Promise<Page<Property>> {
    const req = normalizePageRequest(page)
    const where = toWhere(filters)
    const [rows, total] = await Promise.all([
      this.prisma.property.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: pageOffset(req),
        take: req.pageSize,
      }),
      this.prisma.property.count({ where }),
    ])
    return toPage(rows.map(toDomain), total, req)
  }

  async findById(id: PropertyId): Promise<Property | null> {
    const row = await this.prisma.property.findUnique({ where: { id } })
    return row ? toDomain(row) : null
  }

  async count(filters: PropertyFilters): Promise<number> {
    return this.prisma.property.count({ where: toWhere(filters) })
  }

  async listFeatured(limit: number): Promise<readonly Property[]> {
    const rows = await this.prisma.property.findMany({
      where: { featured: true, published: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
    return rows.map(toDomain)
  }

  async create(data: CreatePropertyData): Promise<Property> {
    const row = await this.prisma.property.create({ data: toCreateInput(data) })
    return toDomain(row)
  }

  async update(id: PropertyId, data: UpdatePropertyData): Promise<Property | null> {
    try {
      const row = await this.prisma.property.update({ where: { id }, data: toUpdateInput(data) })
      return toDomain(row)
    } catch {
      return null
    }
  }

  async delete(id: PropertyId): Promise<boolean> {
    try {
      await this.prisma.property.delete({ where: { id } })
      return true
    } catch {
      return false
    }
  }
}

function toWhere(f: PropertyFilters) {
  return {
    ...(f.listingType ? { listingType: f.listingType } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.type ? { type: f.type } : {}),
    ...(f.featured != null ? { featured: f.featured } : {}),
    ...(f.publishedOnly ? { published: true } : {}),
    ...(f.city ? { city: { equals: f.city, mode: 'insensitive' as const } } : {}),
    ...(f.q
      ? {
          OR: [
            { title: { contains: f.q, mode: 'insensitive' as const } },
            { description: { contains: f.q, mode: 'insensitive' as const } },
            { city: { contains: f.q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  }
}

function toCreateInput(d: CreatePropertyData) {
  return {
    title: d.title,
    description: d.description ?? null,
    type: d.type,
    listingType: d.listingType,
    status: d.status,
    priceCents: d.priceCents,
    currency: d.currency,
    bedrooms: d.bedrooms ?? null,
    bathrooms: d.bathrooms ?? null,
    areaSqm: d.areaSqm ?? null,
    city: d.city ?? null,
    address: d.address ?? null,
    imageUrls: [...d.imageUrls],
    featured: d.featured,
    published: d.published,
  }
}

function toUpdateInput(d: UpdatePropertyData) {
  return {
    ...(d.title != null ? { title: d.title } : {}),
    ...(d.description !== undefined ? { description: d.description } : {}),
    ...(d.type ? { type: d.type } : {}),
    ...(d.listingType ? { listingType: d.listingType } : {}),
    ...(d.status ? { status: d.status } : {}),
    ...(d.priceCents != null ? { priceCents: d.priceCents } : {}),
    ...(d.currency ? { currency: d.currency } : {}),
    ...(d.bedrooms !== undefined ? { bedrooms: d.bedrooms } : {}),
    ...(d.bathrooms !== undefined ? { bathrooms: d.bathrooms } : {}),
    ...(d.areaSqm !== undefined ? { areaSqm: d.areaSqm } : {}),
    ...(d.city !== undefined ? { city: d.city } : {}),
    ...(d.address !== undefined ? { address: d.address } : {}),
    ...(d.imageUrls ? { imageUrls: [...d.imageUrls] } : {}),
    ...(d.featured != null ? { featured: d.featured } : {}),
    ...(d.published != null ? { published: d.published } : {}),
  }
}

function toDomain(row: PrismaPropertyRow): Property {
  return {
    id: PropertyId(row.id),
    title: row.title,
    description: row.description,
    type: row.type,
    listingType: row.listingType,
    status: row.status,
    priceCents: row.priceCents,
    currency: row.currency,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    areaSqm: row.areaSqm,
    city: row.city,
    address: row.address,
    imageUrls: [...row.imageUrls],
    featured: row.featured,
    published: row.published,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

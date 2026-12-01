import { toPage, normalizePageRequest, pageOffset, CustomerId   } from '@/shared'
import type {Page, PageRequest} from '@/shared';
import { getPrisma } from '@/core/db/prisma'
import type { PrismaClient, Customer as PrismaCustomerRow } from '@/generated/prisma/client'
import type { CustomerRepository, CustomerFilters, Customer, CreateCustomerData, CustomerCountPort } from '../domain'

export class PrismaCustomerRepository implements CustomerRepository, CustomerCountPort {
  constructor(private readonly prisma: PrismaClient = getPrisma()) {}

  async findMany(filters: CustomerFilters, page: PageRequest): Promise<Page<Customer>> {
    const req = normalizePageRequest(page)
    const where = {
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.city ? { city: { equals: filters.city, mode: 'insensitive' as const } } : {}),
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q, mode: 'insensitive' as const } },
              { email: { contains: filters.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }
    const [rows, total] = await Promise.all([
      this.prisma.customer.findMany({ where, orderBy: { createdAt: 'desc' }, skip: pageOffset(req), take: req.pageSize }),
      this.prisma.customer.count({ where }),
    ])
    return toPage(rows.map(toDomain), total, req)
  }

  async findById(id: CustomerId): Promise<Customer | null> {
    const row = await this.prisma.customer.findUnique({ where: { id } })
    return row ? toDomain(row) : null
  }

  async findByEmail(email: string): Promise<Customer | null> {
    const row = await this.prisma.customer.findUnique({ where: { email } })
    return row ? toDomain(row) : null
  }

  async count(): Promise<number> {
    return this.prisma.customer.count()
  }

  async create(data: CreateCustomerData): Promise<Customer> {
    const row = await this.prisma.customer.create({
      data: { name: data.name, email: data.email, phone: data.phone ?? null, type: data.type, city: data.city ?? null },
    })
    return toDomain(row)
  }
}

function toDomain(row: PrismaCustomerRow): Customer {
  return {
    id: CustomerId(row.id),
    name: row.name,
    email: row.email,
    phone: row.phone,
    type: row.type,
    city: row.city,
    createdAt: row.createdAt,
  }
}

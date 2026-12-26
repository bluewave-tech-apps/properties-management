import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { PropertyId, normalizePageRequest } from '@/shared'
import { requireAdmin } from '@/core/auth/supabase-server'
import { PrismaPropertyRepository } from '../infrastructure/prisma-property-repository'
import { PrismaCustomerRepository } from '@/modules/customers/infrastructure/prisma-customer-repository'
import {
  listProperties,
  getProperty,
  getLandingStats,
  listFeaturedProperties,
  createPropertyUseCase,
  updatePropertyUseCase,
  deletePropertyUseCase,
} from '../application'
import {
  CreatePropertySchema,
  UpdatePropertySchema,
  PropertyFiltersSchema,
  PaginationSchema,
  IdSchema,
} from './property-schemas'

const properties = () => new PrismaPropertyRepository()
const customers = () => new PrismaCustomerRepository()

export const getLandingStatsFn = createServerFn({ method: 'GET' }).handler(async () =>
  getLandingStats(properties(), customers()),
)

export const listFeaturedPropertiesFn = createServerFn({ method: 'GET' })
  .validator(z.object({ limit: z.coerce.number().int().min(1).max(24).default(6) }))
  .handler(async ({ data }) => listFeaturedProperties(properties(), data.limit))

/** Public property listing — always restricts to published properties. */
export const listPropertiesFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({ filters: PropertyFiltersSchema.optional(), page: PaginationSchema.optional() }),
  )
  .handler(async ({ data }) =>
    listProperties(
      properties(),
      { ...(data.filters ?? {}), publishedOnly: true },
      normalizePageRequest(data.page),
    ),
  )

/** Admin property listing — includes unpublished drafts; requires admin role. */
export const listAdminPropertiesFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({ filters: PropertyFiltersSchema.optional(), page: PaginationSchema.optional() }),
  )
  .handler(async ({ data }) => {
    await requireAdmin()
    return listProperties(properties(), data.filters ?? {}, normalizePageRequest(data.page))
  })

export const getPropertyFn = createServerFn({ method: 'GET' })
  .validator(IdSchema)
  .handler(async ({ data }) => getProperty(properties(), PropertyId(data.id)))

export const createPropertyFn = createServerFn({ method: 'POST' })
  .validator(CreatePropertySchema)
  .handler(async ({ data }) => {
    await requireAdmin()
    return createPropertyUseCase(properties(), {
      ...data,
      description: data.description ?? null,
      bedrooms: data.bedrooms ?? null,
      bathrooms: data.bathrooms ?? null,
      areaSqm: data.areaSqm ?? null,
      city: data.city ?? null,
      address: data.address ?? null,
      imageUrls: data.imageUrls,
    })
  })

export const updatePropertyFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1), data: UpdatePropertySchema }))
  .handler(async ({ data }) => {
    await requireAdmin()
    return updatePropertyUseCase(properties(), PropertyId(data.id), data.data)
  })

export const deletePropertyFn = createServerFn({ method: 'POST' })
  .validator(IdSchema)
  .handler(async ({ data }) => {
    await requireAdmin()
    return deletePropertyUseCase(properties(), PropertyId(data.id))
  })

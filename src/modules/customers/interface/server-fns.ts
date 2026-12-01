import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { PrismaCustomerRepository } from '../infrastructure/prisma-customer-repository'
import { listCustomers, getCustomerCount } from '../application'
import { normalizePageRequest } from '@/shared'

export const listCustomersFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      q: z.string().trim().optional(),
      type: z.enum(['INDIVIDUAL', 'COMPANY']).optional(),
      city: z.string().trim().optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(12),
    }),
  )
  .handler(async ({ data }) => {
    const repo = new PrismaCustomerRepository()
    return listCustomers(
      repo,
      { q: data.q, type: data.type, city: data.city },
      normalizePageRequest({ page: data.page, pageSize: data.pageSize }),
    )
  })

export const getCustomerCountFn = createServerFn({ method: 'GET' }).handler(async () =>
  getCustomerCount(new PrismaCustomerRepository()),
)

import type { Page, PageRequest, CustomerId } from '@/shared'
import type { Customer, CreateCustomerData } from './customer'

export interface CustomerFilters {
  readonly q?: string
  readonly type?: Customer['type']
  readonly city?: string
}

export interface CustomerRepository {
  findMany: (filters: CustomerFilters, page: PageRequest) => Promise<Page<Customer>>
  findById: (id: CustomerId) => Promise<Customer | null>
  findByEmail: (email: string) => Promise<Customer | null>
  count: () => Promise<number>
  create: (data: CreateCustomerData) => Promise<Customer>
}

/** Narrow port for consumers that only need the total customer count (e.g. landing stats). */
export interface CustomerCountPort {
  count: () => Promise<number>
}

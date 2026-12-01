import type { CustomerId } from '@/shared'
import type { CustomerType } from './customer-type'

export interface Customer {
  readonly id: CustomerId
  readonly name: string
  readonly email: string
  readonly phone: string | null
  readonly type: CustomerType
  readonly city: string | null
  readonly createdAt: Date
}

export type CreateCustomerData = Omit<Customer, 'id' | 'createdAt'>

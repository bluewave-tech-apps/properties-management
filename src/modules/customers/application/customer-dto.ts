import type { Customer } from '../domain'

export interface CustomerDTO {
  readonly id: string
  readonly name: string
  readonly email: string
  readonly phone: string | null
  readonly type: string
  readonly city: string | null
  readonly createdAt: string
}

export function toCustomerDTO(c: Customer): CustomerDTO {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    type: c.type,
    city: c.city,
    createdAt: c.createdAt.toISOString(),
  }
}

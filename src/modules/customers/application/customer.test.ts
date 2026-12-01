import { describe, it, expect } from 'vitest'
import { CustomerId } from '@/shared'
import type { Customer } from '../domain'
import { InMemoryCustomerRepository } from './in-memory-customer-repository'
import { listCustomers, getCustomerCount, createCustomer } from './customer-use-cases'

function makeCustomer(o: Partial<Customer> = {}): Customer {
  return {
    id: CustomerId('c1'),
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: null,
    type: 'INDIVIDUAL',
    city: 'London',
    createdAt: new Date('2024-01-01T00:00:00Z'),
    ...o,
  }
}

describe('getCustomerCount', () => {
  it('zero when empty', async () => {
    expect(await getCustomerCount(new InMemoryCustomerRepository())).toBe(0)
  })
  it('counts all', async () => {
    const repo = new InMemoryCustomerRepository()
    repo.seed([makeCustomer({ id: CustomerId('a'), email: 'a@x.com' }), makeCustomer({ id: CustomerId('b'), email: 'b@x.com' })])
    expect(await getCustomerCount(repo)).toBe(2)
  })
})

describe('listCustomers', () => {
  it('maps to DTO + paginates', async () => {
    const repo = new InMemoryCustomerRepository()
    repo.seed([makeCustomer()])
    const page = await listCustomers(repo, {}, { page: 1, pageSize: 12 })
    expect(page.total).toBe(1)
    expect(page.items[0].email).toBe('ada@example.com')
    expect(page.items[0].createdAt).toBe('2024-01-01T00:00:00.000Z')
  })
})

describe('createCustomer', () => {
  it('rejects invalid email', async () => {
    const repo = new InMemoryCustomerRepository()
    const r = await createCustomer(repo, { name: 'X', email: 'nope' })
    expect(r.ok).toBe(false)
  })
  it('rejects empty name', async () => {
    const repo = new InMemoryCustomerRepository()
    expect((await createCustomer(repo, { name: '  ', email: 'a@x.com' })).ok).toBe(false)
  })
  it('rejects duplicate email', async () => {
    const repo = new InMemoryCustomerRepository()
    repo.seed([makeCustomer()])
    const r = await createCustomer(repo, { name: 'Ada', email: 'ada@example.com' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.code).toBe('CONFLICT')
  })
  it('creates valid customer', async () => {
    const repo = new InMemoryCustomerRepository()
    const r = await createCustomer(repo, { name: 'Grace', email: 'grace@example.com', type: 'COMPANY' })
    expect(r.ok).toBe(true)
    expect(await getCustomerCount(repo)).toBe(1)
  })
})

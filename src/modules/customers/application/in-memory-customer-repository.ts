import { toPage, pageOffset, normalizePageRequest, CustomerId   } from '@/shared'
import type {Page, PageRequest} from '@/shared';
import type { CustomerRepository, CustomerFilters, Customer, CreateCustomerData } from '../domain'

export class InMemoryCustomerRepository implements CustomerRepository {
  private items: Customer[] = []
  private seq = 0

  seed(items: Customer[]): void {
    this.items = [...items]
  }

  async findMany(filters: CustomerFilters, page: PageRequest): Promise<Page<Customer>> {
    const req = normalizePageRequest(page)
    const filtered = this.items.filter((c) => {
      if (filters.type && c.type !== filters.type) return false
      if (filters.city && (c.city ?? '').toLowerCase() !== filters.city.toLowerCase()) return false
      if (filters.q) {
        const q = filters.q.toLowerCase()
        if (!`${c.name} ${c.email}`.toLowerCase().includes(q)) return false
      }
      return true
    })
    const total = filtered.length
    return toPage(filtered.slice(pageOffset(req), pageOffset(req) + req.pageSize), total, req)
  }

  async findById(id: CustomerId): Promise<Customer | null> {
    return this.items.find((c) => c.id === id) ?? null
  }

  async findByEmail(email: string): Promise<Customer | null> {
    return this.items.find((c) => c.email.toLowerCase() === email.toLowerCase()) ?? null
  }

  async count(): Promise<number> {
    return this.items.length
  }

  async create(data: CreateCustomerData): Promise<Customer> {
    const customer: Customer = { ...data, id: CustomerId(`c${++this.seq}`), createdAt: new Date() }
    this.items.push(customer)
    return customer
  }
}

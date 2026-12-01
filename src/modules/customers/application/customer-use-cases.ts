import type { CustomerId, Result, Page, PageRequest } from '@/shared';
import { AppError, ok, err } from '@/shared'
import type { CustomerRepository, CustomerFilters, Customer } from '../domain'
import { CreateCustomerSchema  } from './customer-schema'
import type {CreateCustomerInput} from './customer-schema';
import { toCustomerDTO  } from './customer-dto'
import type {CustomerDTO} from './customer-dto';

export async function listCustomers(
  repo: CustomerRepository,
  filters: CustomerFilters,
  page: PageRequest,
): Promise<Page<CustomerDTO>> {
  const result = await repo.findMany(filters, page)
  return { ...result, items: result.items.map(toCustomerDTO) }
}

export async function getCustomerCount(repo: CustomerRepository): Promise<number> {
  return repo.count()
}

export async function getCustomer(repo: CustomerRepository, id: CustomerId): Promise<CustomerDTO | null> {
  const found = await repo.findById(id)
  return found ? toCustomerDTO(found) : null
}

export async function createCustomer(
  repo: CustomerRepository,
  input: unknown,
): Promise<Result<CustomerDTO, AppError>> {
  const parsed = CreateCustomerSchema.safeParse(input)
  if (!parsed.success) return err(AppError.validation('Invalid customer', JSON.stringify(parsed.error.issues)))
  const data: CreateCustomerInput = parsed.data

  const existing = await repo.findByEmail(data.email)
  if (existing) return err(AppError.conflict(`Customer already exists: ${data.email}`))

  const created: Customer = await repo.create({
    name: data.name,
    email: data.email,
    phone: data.phone ?? null,
    type: data.type,
    city: data.city ?? null,
  })
  return ok(toCustomerDTO(created))
}

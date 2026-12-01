import { AppError, ok, err,  ContactMessageId } from '@/shared'
import type {Result} from '@/shared';
import type { ContactMessageRepository } from '../domain'
import { ContactMessageSchema } from './contact-schema'

export interface ContactMessageDTO {
  readonly id: string
  readonly name: string
  readonly email: string
  readonly createdAt: string
}

/** Validate then persist. Invalid input → error; nothing persisted. */
export async function submitContactMessage(
  repo: ContactMessageRepository,
  input: unknown,
): Promise<Result<ContactMessageDTO, AppError>> {
  const parsed = ContactMessageSchema.safeParse(input)
  if (!parsed.success) return err(AppError.validation('Invalid contact message', JSON.stringify(parsed.error.issues)))
  const created = await repo.create({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone ?? null,
    message: parsed.data.message,
  })
  return ok({ id: created.id, name: created.name, email: created.email, createdAt: created.createdAt.toISOString() })
}

/** In-memory test double. */
export class InMemoryContactMessageRepository implements ContactMessageRepository {
  readonly saved: { name: string; email: string; phone: string | null; message: string }[] = []
  private seq = 0
  async create(data: { name: string; email: string; phone: string | null; message: string }) {
    this.saved.push(data)
    return { ...data, id: ContactMessageId(`m${++this.seq}`), createdAt: new Date() }
  }
}

import type { ContactMessageId } from '@/shared'

export interface ContactMessage {
  readonly id: ContactMessageId
  readonly name: string
  readonly email: string
  readonly phone: string | null
  readonly message: string
  readonly createdAt: Date
}

export type CreateContactMessageData = Omit<ContactMessage, 'id' | 'createdAt'>

export interface ContactMessageRepository {
  create: (data: CreateContactMessageData) => Promise<ContactMessage>
}

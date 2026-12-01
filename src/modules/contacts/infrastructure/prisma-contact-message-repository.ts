import { ContactMessageId } from '@/shared'
import { getPrisma } from '@/core/db/prisma'
import type { PrismaClient } from '@/generated/prisma/client'
import type { ContactMessageRepository, ContactMessage, CreateContactMessageData } from '../domain'

export class PrismaContactMessageRepository implements ContactMessageRepository {
  constructor(private readonly prisma: PrismaClient = getPrisma()) {}

  async create(data: CreateContactMessageData): Promise<ContactMessage> {
    const row = await this.prisma.contactMessage.create({
      data: { name: data.name, email: data.email, phone: data.phone ?? null, message: data.message },
    })
    return {
      id: ContactMessageId(row.id),
      name: row.name,
      email: row.email,
      phone: row.phone,
      message: row.message,
      createdAt: row.createdAt,
    }
  }
}

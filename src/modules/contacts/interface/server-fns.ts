import { createServerFn } from '@tanstack/react-start'
import { PrismaContactMessageRepository } from '../infrastructure/prisma-contact-message-repository'
import { submitContactMessage } from '../application/submit-contact-message'
import { ContactMessageSchema } from '../application/contact-schema'

export const submitContactMessageFn = createServerFn({ method: 'POST' })
  .validator(ContactMessageSchema)
  .handler(async ({ data }) => submitContactMessage(new PrismaContactMessageRepository(), data))

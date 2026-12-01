import { z } from 'zod'

export const ContactMessageSchema = z.object({
  name: z.string().trim().min(1, 'name is required').max(200),
  email: z.string().trim().email('valid email is required').max(200),
  phone: z.string().trim().max(50).optional().nullable(),
  message: z.string().trim().min(1, 'message is required').max(5000),
})
export type ContactMessageInput = z.infer<typeof ContactMessageSchema>

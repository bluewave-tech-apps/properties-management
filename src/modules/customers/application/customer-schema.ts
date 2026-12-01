import { z } from 'zod'

export const CreateCustomerSchema = z.object({
  name: z.string().trim().min(1, 'name is required'),
  email: z.string().trim().email('valid email is required'),
  phone: z.string().trim().optional().nullable(),
  type: z.enum(['INDIVIDUAL', 'COMPANY']).default('INDIVIDUAL'),
  city: z.string().trim().optional().nullable(),
})
export type CreateCustomerInput = z.infer<typeof CreateCustomerSchema>

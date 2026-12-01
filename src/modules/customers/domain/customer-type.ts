export const CUSTOMER_TYPES = ['INDIVIDUAL', 'COMPANY'] as const
export type CustomerType = (typeof CUSTOMER_TYPES)[number]
export const isCustomerType = (v: unknown): v is CustomerType =>
  typeof v === 'string' && (CUSTOMER_TYPES as readonly string[]).includes(v)

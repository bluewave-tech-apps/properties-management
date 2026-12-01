export const PROPERTY_STATUSES = ['AVAILABLE', 'RENTED', 'SOLD', 'RESERVED'] as const
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number]
export const isPropertyStatus = (v: unknown): v is PropertyStatus =>
  typeof v === 'string' && (PROPERTY_STATUSES as readonly string[]).includes(v)

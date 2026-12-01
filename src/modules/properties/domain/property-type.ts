export const PROPERTY_TYPES = ['APARTMENT', 'HOUSE', 'VILLA', 'LAND', 'COMMERCIAL', 'OTHER'] as const
export type PropertyType = (typeof PROPERTY_TYPES)[number]
export const isPropertyType = (v: unknown): v is PropertyType =>
  typeof v === 'string' && (PROPERTY_TYPES as readonly string[]).includes(v)

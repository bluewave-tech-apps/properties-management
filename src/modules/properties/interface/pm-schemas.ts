import { z } from 'zod'

export const UuidSchema = z.string().uuid()
export const OptionalDateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(''))
export const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const PropertyManagementTypeEnum = z.enum(['COMPANY_OWNED', 'MANAGED_ON_BEHALF'])
export const PropertyLifecycleStatusEnum = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'INACTIVE',
  'UNDER_MAINTENANCE',
  'REJECTED',
  'ARCHIVED',
])
export const BuildingStatusEnum = z.enum([
  'DRAFT',
  'ACTIVE',
  'UNDER_CONSTRUCTION',
  'UNDER_MAINTENANCE',
  'INACTIVE',
  'ARCHIVED',
])
export const FloorTypeEnum = z.enum(['BASEMENT', 'GROUND', 'MEZZANINE', 'REGULAR', 'ROOF', 'PENTHOUSE'])
export const UnitTypeEnum = z.enum([
  'APARTMENT',
  'VILLA',
  'OFFICE',
  'SHOP',
  'WAREHOUSE',
  'STUDIO',
  'PENTHOUSE',
  'LAND_PLOT',
  'PARKING',
  'OTHER',
])
export const UnitPhysicalConditionEnum = z.enum([
  'NEW',
  'EXCELLENT',
  'GOOD',
  'NEEDS_MAINTENANCE',
  'UNDER_RENOVATION',
  'DAMAGED',
])
export const UnitOperationalStatusEnum = z.enum([
  'ACTIVE',
  'INACTIVE',
  'UNDER_MAINTENANCE',
  'TRANSFORMED',
  'ARCHIVED',
])
export const UnitLegalStatusEnum = z.enum([
  'CLEAR',
  'DISPUTED',
  'LIEN',
  'RESTRICTED',
  'UNDER_LEGAL_REVIEW',
])
export const UnitAvailabilityStatusEnum = z.enum([
  'AVAILABLE',
  'RESERVED',
  'OCCUPIED',
  'RENTED',
  'SOLD',
  'OFF_MARKET',
  'BLOCKED',
])
export const ListingTypeEnum = z.enum(['RENT', 'SALE'])
export const EntityTargetTypeEnum = z.enum(['PROPERTY', 'BUILDING', 'UNIT', 'AGREEMENT'])
export const FeatureDataTypeEnum = z.enum(['TEXT', 'NUMBER', 'BOOLEAN', 'DATE'])
export const MediaTypeEnum = z.enum(['IMAGE', 'VIDEO', 'FLOOR_PLAN', 'VIRTUAL_TOUR', 'OTHER'])
export const MediaVisibilityEnum = z.enum(['INTERNAL', 'PUBLIC'])
export const ValuationMethodEnum = z.enum([
  'MARKET_VALUE',
  'COMPARATIVE_MARKET_ANALYSIS',
  'INCOME_BASED',
  'COST_BASED',
  'MANUAL',
])
export const ValuationPurposeEnum = z.enum([
  'PURCHASE',
  'SALE',
  'RENTAL',
  'INSURANCE',
  'FINANCING',
  'TAX',
  'INTERNAL_REVIEW',
  'OTHER',
])
export const AgreementStatusEnum = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'EXPIRED',
  'TERMINATED',
  'RENEWED',
  'REJECTED',
])
export const AgreementPartyRoleEnum = z.enum([
  'OWNER',
  'MANAGEMENT_COMPANY',
  'AUTHORIZED_REPRESENTATIVE',
  'WITNESS',
  'GUARANTOR',
])
export const FeeServiceTypeEnum = z.enum([
  'MANAGEMENT',
  'LEASING',
  'SALES',
  'RENEWAL',
  'MAINTENANCE',
  'OTHER',
])
export const FeeCalculationTypeEnum = z.enum(['FIXED', 'PERCENTAGE'])
export const OwnerTypeEnum = z.enum(['INDIVIDUAL', 'COMPANY'])

export const UpsertPropertySchema = z.object({
  id: UuidSchema.optional(),
  branchId: UuidSchema,
  propertyTypeId: UuidSchema,
  code: z.string().trim().min(2).max(50).optional(),
  nameEn: z.string().trim().min(2).max(200),
  nameAr: z.string().trim().min(2).max(200),
  descriptionEn: z.string().trim().max(4000).optional().nullable(),
  descriptionAr: z.string().trim().max(4000).optional().nullable(),
  managementType: PropertyManagementTypeEnum.default('COMPANY_OWNED'),
  countryId: UuidSchema,
  cityId: UuidSchema.optional().nullable(),
  district: z.string().trim().max(140).optional().nullable(),
  addressLine1: z.string().trim().max(255).optional().nullable(),
  addressLine2: z.string().trim().max(255).optional().nullable(),
  postalCode: z.string().trim().max(30).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  landAreaSqm: z.number().positive().optional().nullable(),
  builtUpAreaSqm: z.number().positive().optional().nullable(),
  deedNumber: z.string().trim().max(100).optional().nullable(),
  parcelNumber: z.string().trim().max(100).optional().nullable(),
  yearBuilt: z.number().int().min(1800).max(2200).optional().nullable(),
  listingType: ListingTypeEnum.optional().nullable(),
  askingPrice: z.number().positive().optional().nullable(),
  currencyId: UuidSchema.optional().nullable(),
  bedrooms: z.number().int().min(0).max(100).optional().nullable(),
  bathrooms: z.number().int().min(0).max(100).optional().nullable(),
  isFeatured: z.boolean().optional(),
})

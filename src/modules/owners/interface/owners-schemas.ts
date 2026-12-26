import { z } from 'zod'

export const UuidSchema = z.string().uuid()
export const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
export const OptionalDateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
  .optional()
  .nullable()
  .or(z.literal(''))

export const OwnerTypeEnum = z.enum(['INDIVIDUAL', 'COMPANY', 'ORGANIZATION', 'LEGAL_ENTITY'])
export const OwnerStatusEnum = z.enum([
  'DRAFT',
  'PENDING_VERIFICATION',
  'ACTIVE',
  'REJECTED',
  'SUSPENDED',
  'INACTIVE',
  'ARCHIVED',
])
export const OwnerClassificationEnum = z.enum([
  'RETAIL',
  'HIGH_NET_WORTH',
  'CORPORATE',
  'INSTITUTIONAL',
  'GOVERNMENT',
  'FAMILY_OFFICE',
  'DEVELOPER',
  'OTHER',
])
export const OwnerContactTypeEnum = z.enum(['MOBILE', 'PHONE', 'EMAIL', 'WHATSAPP', 'FAX'])
export const OwnerAddressTypeEnum = z.enum([
  'RESIDENTIAL',
  'MAILING',
  'REGISTERED_OFFICE',
  'BILLING',
  'OTHER',
])
export const OwnershipScopeLevelEnum = z.enum(['PROPERTY', 'BUILDING', 'UNIT'])
export const OwnershipTypeEnum = z.enum([
  'FULL',
  'JOINT',
  'FRACTIONAL',
  'CORPORATE',
  'UNDIVIDED_SHARE',
])
export const RealRightTypeEnum = z.enum([
  'LEGAL_OWNERSHIP',
  'USUFRUCT',
  'SURFACE_RIGHT',
  'LONG_LEASEHOLD',
  'OTHER_REAL_RIGHT',
])
export const OwnershipVerificationStatusEnum = z.enum([
  'DRAFT',
  'PENDING_VERIFICATION',
  'VERIFIED',
  'APPROVED',
  'REJECTED',
  'ENDED',
])
export const JointApprovalPolicyEnum = z.enum([
  'UNANIMOUS',
  'MAJORITY_OF_OWNERS',
  'OWNERSHIP_WEIGHTED_MAJORITY',
  'AUTHORIZED_REPRESENTATIVE',
  'CONTRACT_BASED',
  'LEGALLY_REQUIRED',
])
export const OwnershipTransferTypeEnum = z.enum([
  'FULL_TRANSFER',
  'PARTIAL_TRANSFER',
  'SALE',
  'INHERITANCE',
  'GIFT',
  'LEGAL_SETTLEMENT',
  'OWNERSHIP_CORRECTION',
  'COMPANY_RESTRUCTURING',
])
export const OwnerAgreementTypeEnum = z.enum([
  'PROPERTY_MANAGEMENT',
  'OWNER_FINANCIAL',
  'JOINT_OWNERSHIP',
  'SPECIAL_AUTHORIZATION',
])
export const DistributionMethodEnum = z.enum([
  'OWNERSHIP_PERCENTAGE',
  'FIXED_PERCENTAGE',
  'FIXED_AMOUNT',
  'CUSTOM',
  'PRIORITY_BASED',
  'HYBRID',
])
export const LedgerBasisEnum = z.enum(['ACCRUED', 'COLLECTED', 'SETTLEMENT'])
export const OwnerLedgerEntryTypeEnum = z.enum([
  'RENTAL_INCOME',
  'OTHER_INCOME',
  'MANAGEMENT_FEE',
  'MAINTENANCE_EXPENSE',
  'UTILITIES',
  'INSURANCE',
  'TAXES',
  'RETENTION',
  'RETENTION_RELEASE',
  'ADJUSTMENT',
  'OWNER_PAYOUT',
  'REVERSAL',
])
export const PayoutPolicyEnum = z.enum(['ON_DEMAND', 'SCHEDULED', 'THRESHOLD_BASED'])
export const PayoutMethodEnum = z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'])

export const UpsertOwnerSchema = z.object({
  id: UuidSchema.optional(),
  ownerType: OwnerTypeEnum.default('INDIVIDUAL'),
  classification: OwnerClassificationEnum.default('RETAIL'),
  legalEntityTypeId: UuidSchema.optional().nullable(),
  nameEn: z.string().trim().min(2).max(200),
  nameAr: z.string().trim().min(2).max(200),
  email: z.string().email().optional().nullable().or(z.literal('')),
  phone: z.string().trim().max(40).optional().nullable(),
  nationalId: z.string().trim().max(60).optional().nullable(),
  passportNo: z.string().trim().max(60).optional().nullable(),
  taxRegistrationNo: z.string().trim().max(80).optional().nullable(),
  commercialRegistrationNo: z.string().trim().max(80).optional().nullable(),
  nationalityCountryId: UuidSchema.optional().nullable(),
  dateOfBirth: OptionalDateStr,
  preferredLocale: z.enum(['EN', 'AR']).default('EN'),
  payoutPolicy: PayoutPolicyEnum.default('ON_DEMAND'),
  payoutThresholdAmount: z.number().positive().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  allowDuplicateOverride: z.boolean().optional(),
})

export const CreateOwnershipShareSchema = z.object({
  scopeLevel: OwnershipScopeLevelEnum.default('PROPERTY'),
  propertyId: UuidSchema,
  buildingId: UuidSchema.optional().nullable(),
  unitId: UuidSchema.optional().nullable(),
  ownerId: UuidSchema,
  ownershipType: OwnershipTypeEnum.default('FULL'),
  rightType: RealRightTypeEnum.default('LEGAL_OWNERSHIP'),
  ownershipGroupId: UuidSchema.optional().nullable(),
  ownershipPercentage: z.number().positive().max(100),
  isPrimaryContact: z.boolean().default(false),
  evidenceDocumentId: UuidSchema.optional().nullable(),
  effectiveFrom: DateStr,
  effectiveTo: OptionalDateStr,
  notes: z.string().trim().max(1000).optional().nullable(),
})

export const CreateTransferSchema = z.object({
  transferType: OwnershipTransferTypeEnum,
  scopeLevel: OwnershipScopeLevelEnum.default('PROPERTY'),
  propertyId: UuidSchema,
  buildingId: UuidSchema.optional().nullable(),
  unitId: UuidSchema.optional().nullable(),
  effectiveDate: DateStr,
  entitlementCutoffDate: OptionalDateStr,
  transferPrice: z.number().nonnegative().optional().nullable(),
  currencyId: UuidSchema.optional().nullable(),
  liabilitiesExcluded: z.boolean().default(true),
  preserveActiveLeases: z.boolean().default(true),
  idempotencyKey: z.string().trim().min(4).max(120),
  reason: z.string().trim().max(2000).optional().nullable(),
  lines: z
    .array(
      z.object({
        fromOwnerId: UuidSchema.optional().nullable(),
        toOwnerId: UuidSchema,
        fromOwnershipId: UuidSchema.optional().nullable(),
        rightType: RealRightTypeEnum.default('LEGAL_OWNERSHIP'),
        transferredPercentage: z.number().positive().max(100),
        allocatedPrice: z.number().nonnegative().optional().nullable(),
        notes: z.string().trim().max(500).optional().nullable(),
      }),
    )
    .min(1),
})

export const PostLedgerEntrySchema = z.object({
  ownerId: UuidSchema,
  propertyId: UuidSchema.optional().nullable(),
  buildingId: UuidSchema.optional().nullable(),
  unitId: UuidSchema.optional().nullable(),
  agreementVersionId: UuidSchema.optional().nullable(),
  entryType: OwnerLedgerEntryTypeEnum,
  basis: LedgerBasisEnum.default('COLLECTED'),
  direction: z.enum(['CREDIT', 'DEBIT']),
  amount: z.number().positive(),
  currencyId: UuidSchema,
  entryDate: DateStr,
  sourceType: z.string().trim().min(2).max(60).default('MANUAL_ENTRY'),
  sourceId: UuidSchema.optional().nullable(),
  idempotencyKey: z.string().trim().min(4).max(140),
  description: z.string().trim().min(2).max(1000),
  isDisputed: z.boolean().default(false),
})

export const CreatePayoutSchema = z.object({
  ownerId: UuidSchema,
  bankAccountId: UuidSchema.optional().nullable(),
  currencyId: UuidSchema,
  policy: PayoutPolicyEnum.default('ON_DEMAND'),
  paymentMethod: PayoutMethodEnum.default('BANK_TRANSFER'),
  requestedAmount: z.number().positive(),
  deductionsAmount: z.number().nonnegative().default(0),
  retentionsAmount: z.number().nonnegative().default(0),
  idempotencyKey: z.string().trim().min(4).max(140),
  notes: z.string().trim().max(1000).optional().nullable(),
})

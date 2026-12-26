-- =============================================================================
-- Owners & Ownership Management Module: Schema, Constraints, Indexes & Comments
-- Strictly additive migration layered on top of 20261228000000_property_management_schema
-- =============================================================================

-- 1. Extend existing enums (cast to ::text in CHECKs within this transaction to avoid PG 55P04)
ALTER TYPE "OwnerType" ADD VALUE IF NOT EXISTS 'ORGANIZATION';
ALTER TYPE "OwnerType" ADD VALUE IF NOT EXISTS 'LEGAL_ENTITY';

ALTER TYPE "EntityTargetType" ADD VALUE IF NOT EXISTS 'OWNER';
ALTER TYPE "EntityTargetType" ADD VALUE IF NOT EXISTS 'TRANSFER';
ALTER TYPE "EntityTargetType" ADD VALUE IF NOT EXISTS 'JOINT_GROUP';

ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'OWNER_VERIFICATION';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'OWNER_MERGE';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'OWNERSHIP_APPROVAL';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'OWNERSHIP_TRANSFER';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'OWNER_AGREEMENT';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'OWNER_PAYOUT';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'OWNER_PAYOUT_REVERSAL';

-- 2. New enums (24)
CREATE TYPE "OwnerStatus" AS ENUM ('DRAFT', 'PENDING_VERIFICATION', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "OwnerClassification" AS ENUM ('RETAIL', 'HIGH_NET_WORTH', 'CORPORATE', 'INSTITUTIONAL', 'GOVERNMENT', 'FAMILY_OFFICE', 'DEVELOPER', 'OTHER');
CREATE TYPE "OwnerContactType" AS ENUM ('MOBILE', 'PHONE', 'EMAIL', 'WHATSAPP', 'FAX');
CREATE TYPE "OwnerAddressType" AS ENUM ('RESIDENTIAL', 'MAILING', 'REGISTERED_OFFICE', 'BILLING', 'OTHER');
CREATE TYPE "BankAccountVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');
CREATE TYPE "OwnershipScopeLevel" AS ENUM ('PROPERTY', 'BUILDING', 'UNIT');
CREATE TYPE "OwnershipScopeMode" AS ENUM ('UNSPECIFIED', 'WHOLE_ASSET', 'SUBDIVIDED_BY_BUILDINGS', 'SUBDIVIDED_BY_UNITS');
CREATE TYPE "OwnershipType" AS ENUM ('FULL', 'JOINT', 'FRACTIONAL', 'CORPORATE', 'UNDIVIDED_SHARE');
CREATE TYPE "RealRightType" AS ENUM ('LEGAL_OWNERSHIP', 'USUFRUCT', 'SURFACE_RIGHT', 'LONG_LEASEHOLD', 'OTHER_REAL_RIGHT');
CREATE TYPE "OwnershipVerificationStatus" AS ENUM ('DRAFT', 'PENDING_VERIFICATION', 'VERIFIED', 'APPROVED', 'REJECTED', 'ENDED');
CREATE TYPE "JointApprovalPolicy" AS ENUM ('UNANIMOUS', 'MAJORITY_OF_OWNERS', 'OWNERSHIP_WEIGHTED_MAJORITY', 'AUTHORIZED_REPRESENTATIVE', 'CONTRACT_BASED', 'LEGALLY_REQUIRED');
CREATE TYPE "OwnershipDisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED', 'DISMISSED');
CREATE TYPE "OwnerApprovalDecision" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'ABSTAINED');
CREATE TYPE "OwnershipTransferType" AS ENUM ('FULL_TRANSFER', 'PARTIAL_TRANSFER', 'SALE', 'INHERITANCE', 'GIFT', 'LEGAL_SETTLEMENT', 'OWNERSHIP_CORRECTION', 'COMPANY_RESTRUCTURING');
CREATE TYPE "OwnershipTransferStatus" AS ENUM ('DRAFT', 'OWNERSHIP_VERIFICATION', 'DOCUMENT_REVIEW', 'PENDING_APPROVAL', 'APPROVED', 'EXECUTED', 'FINANCIAL_RECONCILIATION', 'COMPLETED', 'REJECTED', 'CANCELLED', 'REVERSED');
CREATE TYPE "OwnerAgreementType" AS ENUM ('PROPERTY_MANAGEMENT', 'OWNER_FINANCIAL', 'JOINT_OWNERSHIP', 'SPECIAL_AUTHORIZATION');
CREATE TYPE "DistributionMethod" AS ENUM ('OWNERSHIP_PERCENTAGE', 'FIXED_PERCENTAGE', 'FIXED_AMOUNT', 'CUSTOM', 'PRIORITY_BASED', 'HYBRID');
CREATE TYPE "LedgerBasis" AS ENUM ('ACCRUED', 'COLLECTED', 'SETTLEMENT');
CREATE TYPE "OwnerLedgerEntryType" AS ENUM ('RENTAL_INCOME', 'OTHER_INCOME', 'MANAGEMENT_FEE', 'MAINTENANCE_EXPENSE', 'UTILITIES', 'INSURANCE', 'TAXES', 'RETENTION', 'RETENTION_RELEASE', 'ADJUSTMENT', 'OWNER_PAYOUT', 'REVERSAL');
CREATE TYPE "StatementStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'FINALIZED', 'SUPERSEDED');
CREATE TYPE "PayoutPolicy" AS ENUM ('ON_DEMAND', 'SCHEDULED', 'THRESHOLD_BASED');
CREATE TYPE "PayoutMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CHEQUE', 'OTHER');
CREATE TYPE "PayoutStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PROCESSING', 'PAID', 'PARTIALLY_PAID', 'FAILED', 'CANCELLED', 'REVERSED');
CREATE TYPE "EntitlementStatus" AS ENUM ('PENDING', 'APPROVED', 'POSTED', 'SETTLED', 'REVERSED');

-- 3. Extend company_settings with typed Owners & Ownership policies
ALTER TABLE "public"."company_settings"
  ADD COLUMN "require_owner_verification" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "require_ownership_approval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "require_ownership_transfer_approval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "require_payout_approval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "require_owner_merge_approval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "enforce_cross_level_ownership_guard" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "payout_dual_approval_threshold" NUMERIC(18, 2) NOT NULL DEFAULT 50000.00,
  ADD COLUMN "owner_doc_expiry_warning_days" SMALLINT NOT NULL DEFAULT 30,
  ADD COLUMN "owner_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'OWN',
  ADD COLUMN "transfer_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'TRF',
  ADD COLUMN "statement_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'STM',
  ADD COLUMN "payout_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'PAY',
  ADD CONSTRAINT "company_settings_payout_threshold_chk" CHECK ("payout_dual_approval_threshold" >= 0),
  ADD CONSTRAINT "company_settings_owner_doc_exp_chk" CHECK ("owner_doc_expiry_warning_days" >= 1 AND "owner_doc_expiry_warning_days" <= 365);

-- 4. Extend properties & buildings with ownership scope mode
ALTER TABLE "public"."properties"
  ADD COLUMN "ownership_scope_mode" "OwnershipScopeMode" NOT NULL DEFAULT 'UNSPECIFIED',
  ADD COLUMN "ownership_complete_marked" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "public"."buildings"
  ADD COLUMN "ownership_scope_mode" "OwnershipScopeMode" NOT NULL DEFAULT 'UNSPECIFIED',
  ADD COLUMN "ownership_complete_marked" BOOLEAN NOT NULL DEFAULT false;

-- 5. Owner Entity Types Lookup (global + company-specific)
CREATE TABLE "public"."owner_entity_types" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(140) NOT NULL,
  "name_ar" VARCHAR(140) NOT NULL,
  "description_en" TEXT,
  "description_ar" TEXT,
  "is_system" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_entity_types_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_entity_types_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "owner_entity_types_global_code_key" ON "public"."owner_entity_types" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "owner_entity_types_comp_code_key" ON "public"."owner_entity_types" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "owner_entity_types_comp_active_idx" ON "public"."owner_entity_types" ("company_id", "is_active");

-- 6. Extend existing `owners` table
ALTER TABLE "public"."owners"
  ADD COLUMN "status" "OwnerStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "classification" "OwnerClassification" NOT NULL DEFAULT 'RETAIL',
  ADD COLUMN "legal_entity_type_id" UUID,
  ADD COLUMN "national_id_encrypted" TEXT,
  ADD COLUMN "national_id_hash" CHAR(64),
  ADD COLUMN "passport_no_encrypted" TEXT,
  ADD COLUMN "passport_no_hash" CHAR(64),
  ADD COLUMN "tax_registration_no_encrypted" TEXT,
  ADD COLUMN "tax_registration_no_masked" VARCHAR(60),
  ADD COLUMN "tax_registration_no_hash" CHAR(64),
  ADD COLUMN "commercial_registration_no_encrypted" TEXT,
  ADD COLUMN "commercial_registration_no_masked" VARCHAR(60),
  ADD COLUMN "commercial_registration_no_hash" CHAR(64),
  ADD COLUMN "nationality_country_id" UUID,
  ADD COLUMN "date_of_birth" DATE,
  ADD COLUMN "preferred_locale" "LocaleCode" NOT NULL DEFAULT 'EN',
  ADD COLUMN "payout_policy" "PayoutPolicy" NOT NULL DEFAULT 'ON_DEMAND',
  ADD COLUMN "payout_threshold_amount" NUMERIC(18, 2),
  ADD COLUMN "verified_by_user_id" UUID,
  ADD COLUMN "verified_at" TIMESTAMPTZ(6),
  ADD COLUMN "rejection_reason" TEXT,
  ADD COLUMN "suspended_reason" TEXT,
  ADD COLUMN "suspended_at" TIMESTAMPTZ(6),
  ADD COLUMN "archived_reason" TEXT,
  ADD COLUMN "archived_at" TIMESTAMPTZ(6),
  ADD COLUMN "merged_into_owner_id" UUID,
  ADD COLUMN "created_by_user_id" UUID,
  ADD CONSTRAINT "owners_legal_entity_type_fkey" FOREIGN KEY ("legal_entity_type_id") REFERENCES "public"."owner_entity_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "owners_nationality_country_fkey" FOREIGN KEY ("nationality_country_id") REFERENCES "public"."countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "owners_merged_into_fkey" FOREIGN KEY ("company_id", "merged_into_owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "owners_verified_by_fkey" FOREIGN KEY ("verified_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "owners_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "owners_payout_threshold_chk" CHECK ("payout_threshold_amount" IS NULL OR "payout_threshold_amount" > 0),
  ADD CONSTRAINT "owners_no_self_merge_chk" CHECK ("merged_into_owner_id" IS NULL OR "merged_into_owner_id" <> "id");

-- Backfill pre-existing active bridge owners safely
UPDATE "public"."owners" SET "status" = 'ACTIVE' WHERE "is_active" = true AND "status" = 'DRAFT';

CREATE INDEX "owners_comp_status_idx" ON "public"."owners" ("company_id", "status");
CREATE INDEX "owners_comp_type_class_idx" ON "public"."owners" ("company_id", "owner_type", "classification");
CREATE INDEX "owners_comp_nid_hash_idx" ON "public"."owners" ("company_id", "national_id_hash") WHERE "national_id_hash" IS NOT NULL;
CREATE INDEX "owners_comp_pass_hash_idx" ON "public"."owners" ("company_id", "passport_no_hash") WHERE "passport_no_hash" IS NOT NULL;
CREATE INDEX "owners_comp_tax_hash_idx" ON "public"."owners" ("company_id", "tax_registration_no_hash") WHERE "tax_registration_no_hash" IS NOT NULL;
CREATE INDEX "owners_comp_cr_hash_idx" ON "public"."owners" ("company_id", "commercial_registration_no_hash") WHERE "commercial_registration_no_hash" IS NOT NULL;

-- 7. Joint Ownership Groups (ordered before property_ownerships FK)
CREATE TABLE "public"."ownership_groups" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "name_en" VARCHAR(180) NOT NULL,
  "name_ar" VARCHAR(180) NOT NULL,
  "scope_level" "OwnershipScopeLevel" NOT NULL DEFAULT 'PROPERTY',
  "property_id" UUID NOT NULL,
  "building_id" UUID,
  "unit_id" UUID,
  "primary_owner_id" UUID,
  "approval_policy" "JointApprovalPolicy" NOT NULL DEFAULT 'OWNERSHIP_WEIGHTED_MAJORITY',
  "quorum_percent" NUMERIC(5, 2) NOT NULL DEFAULT 50.01,
  "silence_counts_as_approval" BOOLEAN NOT NULL DEFAULT false,
  "policy_notes" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "ownership_groups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ownership_groups_comp_code_key" UNIQUE ("company_id", "code"),
  CONSTRAINT "ownership_groups_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "ownership_groups_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_groups_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_groups_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_groups_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_groups_primary_owner_fkey" FOREIGN KEY ("company_id", "primary_owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_groups_quorum_chk" CHECK ("quorum_percent" > 0 AND "quorum_percent" <= 100),
  CONSTRAINT "ownership_groups_scope_chk" CHECK (
    ("scope_level" = 'PROPERTY' AND "building_id" IS NULL AND "unit_id" IS NULL)
    OR ("scope_level" = 'BUILDING' AND "building_id" IS NOT NULL AND "unit_id" IS NULL)
    OR ("scope_level" = 'UNIT' AND "unit_id" IS NOT NULL)
  )
);
CREATE INDEX "ownership_groups_comp_prop_idx" ON "public"."ownership_groups" ("company_id", "property_id", "is_active");

-- 8. Ownership Transfers (ordered before property_ownerships FK)
CREATE TABLE "public"."ownership_transfers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "transfer_number" VARCHAR(60) NOT NULL,
  "transfer_type" "OwnershipTransferType" NOT NULL,
  "status" "OwnershipTransferStatus" NOT NULL DEFAULT 'DRAFT',
  "scope_level" "OwnershipScopeLevel" NOT NULL DEFAULT 'PROPERTY',
  "property_id" UUID NOT NULL,
  "building_id" UUID,
  "unit_id" UUID,
  "effective_date" DATE NOT NULL,
  "entitlement_cutoff_date" DATE,
  "transfer_price" NUMERIC(18, 2),
  "currency_id" UUID,
  "liabilities_excluded" BOOLEAN NOT NULL DEFAULT true,
  "preserve_active_leases" BOOLEAN NOT NULL DEFAULT true,
  "reversal_of_transfer_id" UUID,
  "idempotency_key" VARCHAR(120) NOT NULL,
  "reason" TEXT,
  "rejection_reason" TEXT,
  "created_by_user_id" UUID,
  "reviewed_by_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "executed_by_user_id" UUID,
  "executed_at" TIMESTAMPTZ(6),
  "completed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "ownership_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ownership_transfers_comp_num_key" UNIQUE ("company_id", "transfer_number"),
  CONSTRAINT "ownership_transfers_comp_idem_key" UNIQUE ("company_id", "idempotency_key"),
  CONSTRAINT "ownership_transfers_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "ownership_transfers_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_reversal_fkey" FOREIGN KEY ("company_id", "reversal_of_transfer_id") REFERENCES "public"."ownership_transfers"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_reviewed_by_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_executed_by_fkey" FOREIGN KEY ("executed_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfers_price_chk" CHECK ("transfer_price" IS NULL OR "transfer_price" >= 0),
  CONSTRAINT "ownership_transfers_scope_chk" CHECK (
    ("scope_level" = 'PROPERTY' AND "building_id" IS NULL AND "unit_id" IS NULL)
    OR ("scope_level" = 'BUILDING' AND "building_id" IS NOT NULL AND "unit_id" IS NULL)
    OR ("scope_level" = 'UNIT' AND "unit_id" IS NOT NULL)
  )
);
CREATE INDEX "ownership_transfers_comp_status_date_idx" ON "public"."ownership_transfers" ("company_id", "status", "effective_date");
CREATE INDEX "ownership_transfers_comp_prop_status_idx" ON "public"."ownership_transfers" ("company_id", "property_id", "status");

-- 9. Extend `property_documents` to support OWNER, TRANSFER, JOINT_GROUP targets
ALTER TABLE "public"."property_documents"
  ADD COLUMN "owner_id" UUID,
  ADD COLUMN "ownership_transfer_id" UUID,
  ADD COLUMN "ownership_group_id" UUID,
  ADD CONSTRAINT "property_documents_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_documents_transfer_fkey" FOREIGN KEY ("company_id", "ownership_transfer_id") REFERENCES "public"."ownership_transfers"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_documents_group_fkey" FOREIGN KEY ("company_id", "ownership_group_id") REFERENCES "public"."ownership_groups"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."property_documents" DROP CONSTRAINT IF EXISTS "property_documents_target_chk";
ALTER TABLE "public"."property_documents" ADD CONSTRAINT "property_documents_target_chk" CHECK (
  ("target_type"::text = 'PROPERTY' AND "property_id" IS NOT NULL AND "building_id" IS NULL AND "unit_id" IS NULL AND "agreement_id" IS NULL AND "owner_id" IS NULL AND "ownership_transfer_id" IS NULL AND "ownership_group_id" IS NULL)
  OR ("target_type"::text = 'BUILDING' AND "building_id" IS NOT NULL AND "property_id" IS NULL AND "unit_id" IS NULL AND "agreement_id" IS NULL AND "owner_id" IS NULL AND "ownership_transfer_id" IS NULL AND "ownership_group_id" IS NULL)
  OR ("target_type"::text = 'UNIT' AND "unit_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL AND "agreement_id" IS NULL AND "owner_id" IS NULL AND "ownership_transfer_id" IS NULL AND "ownership_group_id" IS NULL)
  OR ("target_type"::text = 'AGREEMENT' AND "agreement_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL AND "unit_id" IS NULL AND "owner_id" IS NULL AND "ownership_transfer_id" IS NULL AND "ownership_group_id" IS NULL)
  OR ("target_type"::text = 'OWNER' AND "owner_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL AND "unit_id" IS NULL AND "agreement_id" IS NULL AND "ownership_transfer_id" IS NULL AND "ownership_group_id" IS NULL)
  OR ("target_type"::text = 'TRANSFER' AND "ownership_transfer_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL AND "unit_id" IS NULL AND "agreement_id" IS NULL AND "owner_id" IS NULL AND "ownership_group_id" IS NULL)
  OR ("target_type"::text = 'JOINT_GROUP' AND "ownership_group_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL AND "unit_id" IS NULL AND "agreement_id" IS NULL AND "owner_id" IS NULL AND "ownership_transfer_id" IS NULL)
);

CREATE INDEX "property_docs_comp_owner_idx" ON "public"."property_documents" ("company_id", "owner_id");
CREATE INDEX "property_docs_comp_transfer_idx" ON "public"."property_documents" ("company_id", "ownership_transfer_id");
CREATE INDEX "property_docs_comp_group_idx" ON "public"."property_documents" ("company_id", "ownership_group_id");

-- 10. Extend `property_ownerships` in-place
ALTER TABLE "public"."property_ownerships"
  ADD COLUMN "scope_level" "OwnershipScopeLevel" NOT NULL DEFAULT 'PROPERTY',
  ADD COLUMN "building_id" UUID,
  ADD COLUMN "unit_id" UUID,
  ADD COLUMN "ownership_type" "OwnershipType" NOT NULL DEFAULT 'FULL',
  ADD COLUMN "right_type" "RealRightType" NOT NULL DEFAULT 'LEGAL_OWNERSHIP',
  ADD COLUMN "ownership_group_id" UUID,
  ADD COLUMN "verification_status" "OwnershipVerificationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  ADD COLUMN "evidence_document_id" UUID,
  ADD COLUMN "source_transfer_id" UUID,
  ADD COLUMN "ended_reason" TEXT,
  ADD COLUMN "superseded_by_ownership_id" UUID,
  ADD COLUMN "rejection_reason" TEXT,
  ADD COLUMN "created_by_user_id" UUID,
  ADD COLUMN "verified_by_user_id" UUID,
  ADD COLUMN "verified_at" TIMESTAMPTZ(6),
  ADD COLUMN "approved_by_user_id" UUID,
  ADD COLUMN "approved_at" TIMESTAMPTZ(6),
  ADD CONSTRAINT "property_ownerships_comp_id_key" UNIQUE ("company_id", "id"),
  ADD CONSTRAINT "property_ownerships_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_group_fkey" FOREIGN KEY ("company_id", "ownership_group_id") REFERENCES "public"."ownership_groups"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_evidence_doc_fkey" FOREIGN KEY ("company_id", "evidence_document_id") REFERENCES "public"."property_documents"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_source_transfer_fkey" FOREIGN KEY ("company_id", "source_transfer_id") REFERENCES "public"."ownership_transfers"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_superseded_fkey" FOREIGN KEY ("company_id", "superseded_by_ownership_id") REFERENCES "public"."property_ownerships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_verified_by_fkey" FOREIGN KEY ("verified_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "property_ownerships_scope_chk" CHECK (
    ("scope_level" = 'PROPERTY' AND "building_id" IS NULL AND "unit_id" IS NULL)
    OR ("scope_level" = 'BUILDING' AND "building_id" IS NOT NULL AND "unit_id" IS NULL)
    OR ("scope_level" = 'UNIT' AND "unit_id" IS NOT NULL)
  ),
  ADD CONSTRAINT "property_ownerships_pct_strict_chk" CHECK ("ownership_percentage" > 0 AND "ownership_percentage" <= 100),
  ADD CONSTRAINT "property_ownerships_dates_strict_chk" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

CREATE INDEX "property_ownerships_comp_bld_idx" ON "public"."property_ownerships" ("company_id", "building_id", "is_active");
CREATE INDEX "property_ownerships_comp_unit_idx" ON "public"."property_ownerships" ("company_id", "unit_id", "is_active");
CREATE INDEX "property_ownerships_comp_ver_right_idx" ON "public"."property_ownerships" ("company_id", "verification_status", "right_type");
CREATE INDEX "property_ownerships_comp_dates_idx" ON "public"."property_ownerships" ("company_id", "effective_from", "effective_to");

-- 11. Extend `management_agreements`
ALTER TABLE "public"."management_agreements"
  ADD COLUMN "agreement_type" "OwnerAgreementType" NOT NULL DEFAULT 'PROPERTY_MANAGEMENT',
  ADD COLUMN "current_version_no" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "maintenance_approval_limit" NUMERIC(18, 2),
  ADD COLUMN "owner_approval_required" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "payment_schedule" VARCHAR(60),
  ADD COLUMN "allow_overlap" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "mgmt_agreements_ver_chk" CHECK ("current_version_no" >= 1),
  ADD CONSTRAINT "mgmt_agreements_maint_limit_chk" CHECK ("maintenance_approval_limit" IS NULL OR "maintenance_approval_limit" >= 0);

-- 12. Owner Profile Child Tables (Contacts, Addresses, Bank Accounts, Reps, User Links, Comms, Merge Logs)
CREATE TABLE "public"."owner_contacts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "contact_type" "OwnerContactType" NOT NULL,
  "label" VARCHAR(80),
  "value" VARCHAR(255) NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "is_verified" BOOLEAN NOT NULL DEFAULT false,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_contacts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_contacts_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_contacts_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "owner_contacts_one_primary_key" ON "public"."owner_contacts" ("owner_id", "contact_type") WHERE "is_primary" = true;
CREATE INDEX "owner_contacts_comp_owner_type_idx" ON "public"."owner_contacts" ("company_id", "owner_id", "contact_type");

CREATE TABLE "public"."owner_addresses" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "address_type" "OwnerAddressType" NOT NULL DEFAULT 'MAILING',
  "label" VARCHAR(80),
  "country_id" UUID NOT NULL,
  "city_id" UUID,
  "district" VARCHAR(140),
  "address_line1" VARCHAR(255) NOT NULL,
  "address_line2" VARCHAR(255),
  "postal_code" VARCHAR(30),
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_addresses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_addresses_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_addresses_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "owner_addresses_country_fkey" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_addresses_city_fkey" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "owner_addresses_one_primary_key" ON "public"."owner_addresses" ("owner_id") WHERE "is_primary" = true;
CREATE INDEX "owner_addresses_comp_owner_idx" ON "public"."owner_addresses" ("company_id", "owner_id");

CREATE TABLE "public"."owner_bank_accounts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "bank_name" VARCHAR(160) NOT NULL,
  "branch_name" VARCHAR(160),
  "account_holder_name" VARCHAR(200) NOT NULL,
  "iban_encrypted" TEXT,
  "iban_masked" VARCHAR(60),
  "iban_hash" CHAR(64),
  "account_no_encrypted" TEXT,
  "account_no_masked" VARCHAR(60),
  "swift_code" VARCHAR(20),
  "currency_id" UUID NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "verification_status" "BankAccountVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "proof_document_id" UUID,
  "verified_by_user_id" UUID,
  "verified_at" TIMESTAMPTZ(6),
  "rejection_reason" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_bank_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_bank_accounts_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "owner_bank_accounts_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_bank_accounts_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_bank_accounts_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_bank_accounts_proof_doc_fkey" FOREIGN KEY ("company_id", "proof_document_id") REFERENCES "public"."property_documents"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_bank_accounts_verified_by_fkey" FOREIGN KEY ("verified_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "owner_bank_one_primary_per_curr_key" ON "public"."owner_bank_accounts" ("owner_id", "currency_id") WHERE "is_primary" = true AND "is_active" = true;
CREATE INDEX "owner_bank_comp_owner_idx" ON "public"."owner_bank_accounts" ("company_id", "owner_id", "is_active");
CREATE INDEX "owner_bank_comp_iban_hash_idx" ON "public"."owner_bank_accounts" ("company_id", "iban_hash") WHERE "iban_hash" IS NOT NULL;

CREATE TABLE "public"."owner_representatives" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "full_name_en" VARCHAR(200) NOT NULL,
  "full_name_ar" VARCHAR(200),
  "role_title" VARCHAR(120),
  "email" VARCHAR(255),
  "phone" VARCHAR(40),
  "national_id_encrypted" TEXT,
  "national_id_masked" VARCHAR(60),
  "poa_number" VARCHAR(100),
  "poa_document_id" UUID,
  "scope_description" TEXT,
  "can_sign_agreements" BOOLEAN NOT NULL DEFAULT false,
  "can_approve_transfers" BOOLEAN NOT NULL DEFAULT false,
  "can_receive_payouts" BOOLEAN NOT NULL DEFAULT false,
  "authority_limit" NUMERIC(18, 2),
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "linked_user_profile_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_representatives_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_representatives_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "owner_representatives_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_representatives_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_representatives_poa_doc_fkey" FOREIGN KEY ("company_id", "poa_document_id") REFERENCES "public"."property_documents"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_representatives_user_fkey" FOREIGN KEY ("linked_user_profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "owner_reps_dates_chk" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from"),
  CONSTRAINT "owner_reps_limit_chk" CHECK ("authority_limit" IS NULL OR "authority_limit" >= 0)
);
CREATE INDEX "owner_reps_comp_owner_idx" ON "public"."owner_representatives" ("company_id", "owner_id", "is_active");

CREATE TABLE "public"."owner_user_links" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "user_profile_id" UUID NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "linked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "linked_by_user_id" UUID,
  "unlinked_at" TIMESTAMPTZ(6),
  "unlinked_reason" TEXT,
  CONSTRAINT "owner_user_links_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_user_links_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_user_links_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_user_links_user_fkey" FOREIGN KEY ("user_profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_user_links_linked_by_fkey" FOREIGN KEY ("linked_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "owner_user_links_active_unique_key" ON "public"."owner_user_links" ("company_id", "owner_id", "user_profile_id") WHERE "is_active" = true;
CREATE INDEX "owner_user_links_comp_user_idx" ON "public"."owner_user_links" ("company_id", "user_profile_id", "is_active");
CREATE INDEX "owner_user_links_comp_owner_idx" ON "public"."owner_user_links" ("company_id", "owner_id", "is_active");

CREATE TABLE "public"."owner_communications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "channel" VARCHAR(40) NOT NULL,
  "direction" VARCHAR(20) NOT NULL,
  "subject" VARCHAR(200) NOT NULL,
  "body" TEXT NOT NULL,
  "communicated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "logged_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_communications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_communications_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_communications_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_communications_logged_by_fkey" FOREIGN KEY ("logged_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "owner_comms_comp_owner_idx" ON "public"."owner_communications" ("company_id", "owner_id", "communicated_at" DESC);

CREATE TABLE "public"."owner_merge_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "source_owner_id" UUID NOT NULL,
  "target_owner_id" UUID NOT NULL,
  "reassigned_summary" JSONB NOT NULL,
  "reason" TEXT NOT NULL,
  "merged_by_user_id" UUID NOT NULL,
  "merged_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_merge_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_merge_logs_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_merge_logs_source_fkey" FOREIGN KEY ("company_id", "source_owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_merge_logs_target_fkey" FOREIGN KEY ("company_id", "target_owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_merge_logs_actor_fkey" FOREIGN KEY ("merged_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_merge_logs_diff_chk" CHECK ("source_owner_id" <> "target_owner_id")
);
CREATE INDEX "owner_merge_logs_comp_target_idx" ON "public"."owner_merge_logs" ("company_id", "target_owner_id");
CREATE INDEX "owner_merge_logs_comp_source_idx" ON "public"."owner_merge_logs" ("company_id", "source_owner_id");

-- 13. Joint Ownership Members, Disputes & Multi-Owner Approval Records
CREATE TABLE "public"."ownership_group_members" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "group_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "ownership_percentage" NUMERIC(5, 2) NOT NULL,
  "voting_weight_override" NUMERIC(5, 2),
  "is_primary_contact" BOOLEAN NOT NULL DEFAULT false,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "ownership_group_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ownership_group_members_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_group_members_group_fkey" FOREIGN KEY ("company_id", "group_id") REFERENCES "public"."ownership_groups"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ownership_group_members_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_group_members_pct_chk" CHECK ("ownership_percentage" > 0 AND "ownership_percentage" <= 100),
  CONSTRAINT "ownership_group_members_weight_chk" CHECK ("voting_weight_override" IS NULL OR ("voting_weight_override" >= 0 AND "voting_weight_override" <= 100)),
  CONSTRAINT "ownership_group_members_dates_chk" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from")
);
CREATE INDEX "ownership_group_members_comp_grp_idx" ON "public"."ownership_group_members" ("company_id", "group_id", "is_active");
CREATE INDEX "ownership_group_members_comp_own_idx" ON "public"."ownership_group_members" ("company_id", "owner_id", "is_active");

CREATE TABLE "public"."ownership_disputes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "group_id" UUID,
  "property_id" UUID NOT NULL,
  "building_id" UUID,
  "unit_id" UUID,
  "raised_by_owner_id" UUID,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT NOT NULL,
  "status" "OwnershipDisputeStatus" NOT NULL DEFAULT 'OPEN',
  "resolution" TEXT,
  "resolved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "ownership_disputes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ownership_disputes_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_disputes_group_fkey" FOREIGN KEY ("company_id", "group_id") REFERENCES "public"."ownership_groups"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_disputes_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_disputes_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_disputes_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_disputes_owner_fkey" FOREIGN KEY ("company_id", "raised_by_owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ownership_disputes_comp_status_idx" ON "public"."ownership_disputes" ("company_id", "status", "property_id");

CREATE TABLE "public"."ownership_approval_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "group_id" UUID,
  "entity_type" VARCHAR(60) NOT NULL,
  "entity_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "representative_id" UUID,
  "decision" "OwnerApprovalDecision" NOT NULL DEFAULT 'PENDING',
  "weight_snapshot" NUMERIC(5, 2) NOT NULL,
  "comment" TEXT,
  "decided_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "ownership_approval_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ownership_approval_records_unique_key" UNIQUE ("company_id", "entity_type", "entity_id", "owner_id"),
  CONSTRAINT "ownership_approval_records_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_approval_records_group_fkey" FOREIGN KEY ("company_id", "group_id") REFERENCES "public"."ownership_groups"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_approval_records_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_approval_records_rep_fkey" FOREIGN KEY ("company_id", "representative_id") REFERENCES "public"."owner_representatives"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_approval_weight_chk" CHECK ("weight_snapshot" >= 0 AND "weight_snapshot" <= 100)
);
CREATE INDEX "ownership_approval_comp_grp_idx" ON "public"."ownership_approval_records" ("company_id", "group_id", "decision");

-- 14. Ownership Transfer Details
CREATE TABLE "public"."ownership_transfer_details" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "transfer_id" UUID NOT NULL,
  "from_owner_id" UUID,
  "to_owner_id" UUID NOT NULL,
  "from_ownership_id" UUID,
  "resulting_ownership_id" UUID,
  "right_type" "RealRightType" NOT NULL DEFAULT 'LEGAL_OWNERSHIP',
  "transferred_percentage" NUMERIC(5, 2) NOT NULL,
  "before_percentage" NUMERIC(5, 2),
  "after_percentage" NUMERIC(5, 2),
  "allocated_price" NUMERIC(18, 2),
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "ownership_transfer_details_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ownership_transfer_details_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfer_details_transfer_fkey" FOREIGN KEY ("company_id", "transfer_id") REFERENCES "public"."ownership_transfers"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfer_details_from_owner_fkey" FOREIGN KEY ("company_id", "from_owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfer_details_to_owner_fkey" FOREIGN KEY ("company_id", "to_owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfer_details_from_own_fkey" FOREIGN KEY ("company_id", "from_ownership_id") REFERENCES "public"."property_ownerships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfer_details_res_own_fkey" FOREIGN KEY ("company_id", "resulting_ownership_id") REFERENCES "public"."property_ownerships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ownership_transfer_details_pct_chk" CHECK ("transferred_percentage" > 0 AND "transferred_percentage" <= 100),
  CONSTRAINT "ownership_transfer_details_price_chk" CHECK ("allocated_price" IS NULL OR "allocated_price" >= 0)
);
CREATE INDEX "ownership_transfer_details_comp_trf_idx" ON "public"."ownership_transfer_details" ("company_id", "transfer_id");
CREATE INDEX "ownership_transfer_details_comp_from_idx" ON "public"."ownership_transfer_details" ("company_id", "from_owner_id");
CREATE INDEX "ownership_transfer_details_comp_to_idx" ON "public"."ownership_transfer_details" ("company_id", "to_owner_id");

-- 15. Owner Agreement Versions, Distribution Rules & Signatures
CREATE TABLE "public"."agreement_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "agreement_id" UUID NOT NULL,
  "version_no" INTEGER NOT NULL,
  "status" "EntityApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "terms_json" JSONB NOT NULL,
  "change_summary" TEXT,
  "created_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "agreement_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "agreement_versions_agr_ver_key" UNIQUE ("agreement_id", "version_no"),
  CONSTRAINT "agreement_versions_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "agreement_versions_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_versions_agreement_fkey" FOREIGN KEY ("company_id", "agreement_id") REFERENCES "public"."management_agreements"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_versions_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "agreement_versions_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "agreement_versions_ver_chk" CHECK ("version_no" >= 1),
  CONSTRAINT "agreement_versions_dates_chk" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from")
);
CREATE INDEX "agreement_versions_comp_agr_idx" ON "public"."agreement_versions" ("company_id", "agreement_id", "status");

-- Backfill v1 immutable snapshot for any pre-existing management agreements
INSERT INTO "public"."agreement_versions" (
  "company_id", "agreement_id", "version_no", "status", "effective_from", "effective_to", "terms_json", "change_summary", "created_by_user_id", "approved_by_user_id", "approved_at"
)
SELECT
  a."company_id", a."id", 1, a."approval_status", a."start_date", a."end_date",
  jsonb_build_object(
    'agreementNumber', a."agreement_number",
    'titleEn', a."title_en",
    'titleAr', a."title_ar",
    'isExclusive', a."is_exclusive",
    'autoRenew', a."auto_renew",
    'noticePeriodDays', a."notice_period_days",
    'termsSummary', a."terms_summary"
  ),
  'Initial version backfilled from existing management agreement',
  a."created_by_user_id", a."approved_by_user_id", a."approved_at"
FROM "public"."management_agreements" a
ON CONFLICT ("agreement_id", "version_no") DO NOTHING;

CREATE TABLE "public"."agreement_distribution_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "agreement_version_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "category" VARCHAR(60) NOT NULL,
  "method" "DistributionMethod" NOT NULL DEFAULT 'OWNERSHIP_PERCENTAGE',
  "fixed_percentage" NUMERIC(5, 2),
  "fixed_amount" NUMERIC(18, 2),
  "priority_order" SMALLINT NOT NULL DEFAULT 1,
  "cap_amount" NUMERIC(18, 2),
  "currency_id" UUID,
  "custom_formula_note" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "agreement_distribution_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "agreement_dist_rules_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_dist_rules_ver_fkey" FOREIGN KEY ("company_id", "agreement_version_id") REFERENCES "public"."agreement_versions"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "agreement_dist_rules_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_dist_rules_curr_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_dist_rules_pct_chk" CHECK ("fixed_percentage" IS NULL OR ("fixed_percentage" >= 0 AND "fixed_percentage" <= 100)),
  CONSTRAINT "agreement_dist_rules_amt_chk" CHECK ("fixed_amount" IS NULL OR "fixed_amount" >= 0),
  CONSTRAINT "agreement_dist_rules_cap_chk" CHECK ("cap_amount" IS NULL OR "cap_amount" >= 0),
  CONSTRAINT "agreement_dist_rules_prio_chk" CHECK ("priority_order" >= 1)
);
CREATE INDEX "agreement_dist_rules_comp_ver_idx" ON "public"."agreement_distribution_rules" ("company_id", "agreement_version_id");
CREATE INDEX "agreement_dist_rules_comp_owner_idx" ON "public"."agreement_distribution_rules" ("company_id", "owner_id");

CREATE TABLE "public"."agreement_signatures" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "agreement_version_id" UUID NOT NULL,
  "party_id" UUID NOT NULL,
  "signer_name" VARCHAR(180) NOT NULL,
  "signature_method" VARCHAR(60) NOT NULL,
  "signed_at" TIMESTAMPTZ(6) NOT NULL,
  "evidence_document_id" UUID,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "agreement_signatures_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "agreement_signatures_ver_party_key" UNIQUE ("agreement_version_id", "party_id"),
  CONSTRAINT "agreement_signatures_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_signatures_ver_fkey" FOREIGN KEY ("company_id", "agreement_version_id") REFERENCES "public"."agreement_versions"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_signatures_party_fkey" FOREIGN KEY ("party_id") REFERENCES "public"."management_agreement_parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "agreement_signatures_doc_fkey" FOREIGN KEY ("company_id", "evidence_document_id") REFERENCES "public"."property_documents"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "agreement_signatures_comp_ver_idx" ON "public"."agreement_signatures" ("company_id", "agreement_version_id");

-- 16. Owner Financials: Immutable Ledger, Entitlements, Statements, Payouts
CREATE TABLE "public"."owner_ledger_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "entry_no" VARCHAR(60) NOT NULL,
  "owner_id" UUID NOT NULL,
  "property_id" UUID,
  "building_id" UUID,
  "unit_id" UUID,
  "agreement_version_id" UUID,
  "entry_type" "OwnerLedgerEntryType" NOT NULL,
  "basis" "LedgerBasis" NOT NULL DEFAULT 'COLLECTED',
  "debit_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "credit_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "currency_id" UUID NOT NULL,
  "entry_date" DATE NOT NULL,
  "effective_period" VARCHAR(7) NOT NULL,
  "source_type" VARCHAR(60) NOT NULL,
  "source_id" UUID,
  "idempotency_key" VARCHAR(140) NOT NULL,
  "reversal_of_entry_id" UUID,
  "is_disputed" BOOLEAN NOT NULL DEFAULT false,
  "description" TEXT NOT NULL,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_ledger_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_ledger_entries_comp_no_key" UNIQUE ("company_id", "entry_no"),
  CONSTRAINT "owner_ledger_entries_comp_idem_key" UNIQUE ("company_id", "idempotency_key"),
  CONSTRAINT "owner_ledger_entries_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "owner_ledger_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_agr_ver_fkey" FOREIGN KEY ("company_id", "agreement_version_id") REFERENCES "public"."agreement_versions"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_reversal_fkey" FOREIGN KEY ("company_id", "reversal_of_entry_id") REFERENCES "public"."owner_ledger_entries"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "owner_ledger_single_side_chk" CHECK ("debit_amount" >= 0 AND "credit_amount" >= 0 AND (("debit_amount" > 0) <> ("credit_amount" > 0))),
  CONSTRAINT "owner_ledger_period_chk" CHECK ("effective_period" ~ '^[0-9]{4}-[0-9]{2}$')
);
CREATE INDEX "owner_ledger_comp_owner_date_idx" ON "public"."owner_ledger_entries" ("company_id", "owner_id", "entry_date" DESC);
CREATE INDEX "owner_ledger_comp_prop_date_idx" ON "public"."owner_ledger_entries" ("company_id", "property_id", "entry_date" DESC);
CREATE INDEX "owner_ledger_comp_period_type_idx" ON "public"."owner_ledger_entries" ("company_id", "effective_period", "entry_type");
CREATE INDEX "owner_ledger_comp_basis_idx" ON "public"."owner_ledger_entries" ("company_id", "basis");

CREATE TABLE "public"."owner_entitlements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "property_id" UUID,
  "building_id" UUID,
  "unit_id" UUID,
  "agreement_version_id" UUID,
  "ledger_entry_id" UUID,
  "currency_id" UUID NOT NULL,
  "period_start" DATE NOT NULL,
  "period_end" DATE NOT NULL,
  "basis" "LedgerBasis" NOT NULL DEFAULT 'ACCRUED',
  "gross_amount" NUMERIC(18, 2) NOT NULL,
  "management_fee" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "expenses_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "retention_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "net_entitlement" NUMERIC(18, 2) NOT NULL,
  "status" "EntitlementStatus" NOT NULL DEFAULT 'PENDING',
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_entitlements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_entitlements_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "owner_entitlements_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_agr_ver_fkey" FOREIGN KEY ("company_id", "agreement_version_id") REFERENCES "public"."agreement_versions"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_ledger_fkey" FOREIGN KEY ("company_id", "ledger_entry_id") REFERENCES "public"."owner_ledger_entries"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_entitlements_dates_chk" CHECK ("period_end" >= "period_start"),
  CONSTRAINT "owner_entitlements_amounts_chk" CHECK ("gross_amount" >= 0 AND "management_fee" >= 0 AND "expenses_amount" >= 0 AND "retention_amount" >= 0)
);
CREATE INDEX "owner_entitlements_comp_owner_status_idx" ON "public"."owner_entitlements" ("company_id", "owner_id", "status");
CREATE INDEX "owner_entitlements_comp_period_idx" ON "public"."owner_entitlements" ("company_id", "period_start", "period_end");

CREATE TABLE "public"."owner_statements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "statement_number" VARCHAR(60) NOT NULL,
  "owner_id" UUID NOT NULL,
  "property_id" UUID,
  "unit_id" UUID,
  "currency_id" UUID NOT NULL,
  "period_start" DATE NOT NULL,
  "period_end" DATE NOT NULL,
  "status" "StatementStatus" NOT NULL DEFAULT 'DRAFT',
  "opening_balance" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "accrued_total" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "collected_total" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "fees_total" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "expenses_total" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "retentions_total" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "adjustments_total" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "payouts_total" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "closing_balance" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "notes" TEXT,
  "generated_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "finalized_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_statements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_statements_comp_num_key" UNIQUE ("company_id", "statement_number"),
  CONSTRAINT "owner_statements_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "owner_statements_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_statements_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_statements_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_statements_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_statements_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_statements_gen_by_fkey" FOREIGN KEY ("generated_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "owner_statements_app_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "owner_statements_dates_chk" CHECK ("period_end" >= "period_start")
);
CREATE INDEX "owner_statements_comp_owner_idx" ON "public"."owner_statements" ("company_id", "owner_id", "period_start" DESC);
CREATE INDEX "owner_statements_comp_status_idx" ON "public"."owner_statements" ("company_id", "status");

CREATE TABLE "public"."owner_statement_lines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "statement_id" UUID NOT NULL,
  "ledger_entry_id" UUID NOT NULL,
  "category" "OwnerLedgerEntryType" NOT NULL,
  "basis" "LedgerBasis" NOT NULL,
  "debit_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "credit_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "line_date" DATE NOT NULL,
  "description" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_statement_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_statement_lines_stmt_entry_key" UNIQUE ("statement_id", "ledger_entry_id"),
  CONSTRAINT "owner_stmt_lines_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_stmt_lines_stmt_fkey" FOREIGN KEY ("company_id", "statement_id") REFERENCES "public"."owner_statements"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "owner_stmt_lines_ledger_fkey" FOREIGN KEY ("company_id", "ledger_entry_id") REFERENCES "public"."owner_ledger_entries"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "owner_stmt_lines_comp_stmt_idx" ON "public"."owner_statement_lines" ("company_id", "statement_id");

CREATE TABLE "public"."owner_payouts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "payout_number" VARCHAR(60) NOT NULL,
  "owner_id" UUID NOT NULL,
  "bank_account_id" UUID,
  "currency_id" UUID NOT NULL,
  "policy" "PayoutPolicy" NOT NULL DEFAULT 'ON_DEMAND',
  "payment_method" "PayoutMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
  "status" "PayoutStatus" NOT NULL DEFAULT 'DRAFT',
  "requested_amount" NUMERIC(18, 2) NOT NULL,
  "deductions_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "retentions_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "net_payable_amount" NUMERIC(18, 2) NOT NULL,
  "paid_amount" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "external_reference" VARCHAR(160),
  "failure_reason" TEXT,
  "reversal_of_payout_id" UUID,
  "ledger_entry_id" UUID,
  "idempotency_key" VARCHAR(140) NOT NULL,
  "notes" TEXT,
  "created_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "executed_by_user_id" UUID,
  "executed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_payouts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_payouts_comp_num_key" UNIQUE ("company_id", "payout_number"),
  CONSTRAINT "owner_payouts_comp_idem_key" UNIQUE ("company_id", "idempotency_key"),
  CONSTRAINT "owner_payouts_comp_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "owner_payouts_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_bank_fkey" FOREIGN KEY ("company_id", "bank_account_id") REFERENCES "public"."owner_bank_accounts"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_reversal_fkey" FOREIGN KEY ("company_id", "reversal_of_payout_id") REFERENCES "public"."owner_payouts"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_ledger_fkey" FOREIGN KEY ("company_id", "ledger_entry_id") REFERENCES "public"."owner_ledger_entries"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_executed_by_fkey" FOREIGN KEY ("executed_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "owner_payouts_amounts_chk" CHECK (
    "requested_amount" > 0
    AND "deductions_amount" >= 0
    AND "retentions_amount" >= 0
    AND "net_payable_amount" >= 0
    AND "paid_amount" >= 0
    AND "paid_amount" <= "net_payable_amount"
  )
);
CREATE INDEX "owner_payouts_comp_owner_status_idx" ON "public"."owner_payouts" ("company_id", "owner_id", "status");
CREATE INDEX "owner_payouts_comp_status_date_idx" ON "public"."owner_payouts" ("company_id", "status", "created_at" DESC);

CREATE TABLE "public"."owner_payout_allocations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "payout_id" UUID NOT NULL,
  "entitlement_id" UUID,
  "ledger_entry_id" UUID,
  "allocated_amount" NUMERIC(18, 2) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owner_payout_allocations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_payout_alloc_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payout_alloc_payout_fkey" FOREIGN KEY ("company_id", "payout_id") REFERENCES "public"."owner_payouts"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "owner_payout_alloc_ent_fkey" FOREIGN KEY ("company_id", "entitlement_id") REFERENCES "public"."owner_entitlements"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payout_alloc_ledger_fkey" FOREIGN KEY ("company_id", "ledger_entry_id") REFERENCES "public"."owner_ledger_entries"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "owner_payout_alloc_amt_chk" CHECK ("allocated_amount" > 0)
);
CREATE INDEX "owner_payout_alloc_comp_payout_idx" ON "public"."owner_payout_allocations" ("company_id", "payout_id");
CREATE INDEX "owner_payout_alloc_comp_ent_idx" ON "public"."owner_payout_allocations" ("company_id", "entitlement_id");

-- 17. Documentation comments on tables
COMMENT ON TABLE "public"."owner_entity_types" IS 'Configurable legal entity classifications for property owners (global or company-scoped).';
COMMENT ON TABLE "public"."owner_bank_accounts" IS 'Encrypted owner bank account details with masked display and blind-index hash.';
COMMENT ON TABLE "public"."owner_representatives" IS 'Authorized representatives and Power of Attorney records for owners.';
COMMENT ON TABLE "public"."owner_user_links" IS 'Links Supabase user_profiles to owners for strict Owner Portal RLS isolation.';
COMMENT ON TABLE "public"."owner_merge_logs" IS 'Append-only audit trail of controlled duplicate owner merges.';
COMMENT ON TABLE "public"."ownership_groups" IS 'Joint ownership groups with configurable approval policies and silence-is-not-approval default.';
COMMENT ON TABLE "public"."ownership_approval_records" IS 'Individual owner voting records for joint ownership approvals.';
COMMENT ON TABLE "public"."ownership_transfers" IS 'Atomic ownership transfer requests preserving historical ownership and leases.';
COMMENT ON TABLE "public"."agreement_versions" IS 'Immutable approved snapshots of owner and property management agreements.';
COMMENT ON TABLE "public"."agreement_distribution_rules" IS 'Financial distribution rules strictly decoupled from legal ownership percentages.';
COMMENT ON TABLE "public"."owner_ledger_entries" IS 'Immutable append-only owner financial sub-ledger (single source of truth).';
COMMENT ON TABLE "public"."owner_statements" IS 'Generated owner financial statements referencing ledger entries; immutable once FINALIZED.';
COMMENT ON TABLE "public"."owner_payouts" IS 'Owner payout requests and execution records with SoD and idempotency guarantees.';

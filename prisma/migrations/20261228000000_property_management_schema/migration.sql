-- =============================================================================
-- Property Management Module: Schema, Constraints, Indexes & Comments
-- Additive forward migration on top of Org & Staff (34 -> 62 tables).
-- Zero destructive changes to existing tables, data, or legacy enums.
-- =============================================================================

-- 1. Extend existing ApprovalRequestType enum
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'PROPERTY_REGISTRATION';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'UNIT_TRANSFORMATION';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'PROPERTY_DOCUMENT';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'PROPERTY_MEDIA';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'PROPERTY_VALUATION';
ALTER TYPE "ApprovalRequestType" ADD VALUE IF NOT EXISTS 'MANAGEMENT_AGREEMENT';

-- 2. Extend existing company_settings with Property Management policies
ALTER TABLE "public"."company_settings"
  ADD COLUMN IF NOT EXISTS "require_property_approval" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "require_document_approval" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "require_media_approval" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "require_transformation_approval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "require_valuation_approval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "require_agreement_approval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "unit_area_tolerance_percent" NUMERIC(5,2) NOT NULL DEFAULT 2.00,
  ADD COLUMN IF NOT EXISTS "property_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'PRP',
  ADD COLUMN IF NOT EXISTS "building_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'BLD',
  ADD COLUMN IF NOT EXISTS "unit_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'UNT',
  ADD COLUMN IF NOT EXISTS "agreement_code_prefix" VARCHAR(16) NOT NULL DEFAULT 'MGA',
  ADD COLUMN IF NOT EXISTS "document_expiry_warning_days" SMALLINT NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS "agreement_expiry_warning_days" SMALLINT NOT NULL DEFAULT 30;

ALTER TABLE "public"."company_settings"
  ADD CONSTRAINT "company_settings_unit_area_tol_chk"
    CHECK ("unit_area_tolerance_percent" >= 0 AND "unit_area_tolerance_percent" <= 100),
  ADD CONSTRAINT "company_settings_doc_expiry_days_chk"
    CHECK ("document_expiry_warning_days" >= 1 AND "document_expiry_warning_days" <= 365),
  ADD CONSTRAINT "company_settings_agr_expiry_days_chk"
    CHECK ("agreement_expiry_warning_days" >= 1 AND "agreement_expiry_warning_days" <= 365);

-- 3. Property Management Enums (conflict-free with existing PropertyType/PropertyStatus)
CREATE TYPE "PropertyManagementType" AS ENUM ('COMPANY_OWNED', 'MANAGED_ON_BEHALF');
CREATE TYPE "PropertyLifecycleStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE', 'REJECTED', 'ARCHIVED');
CREATE TYPE "BuildingStatus" AS ENUM ('DRAFT', 'ACTIVE', 'UNDER_CONSTRUCTION', 'UNDER_MAINTENANCE', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "FloorType" AS ENUM ('BASEMENT', 'GROUND', 'MEZZANINE', 'REGULAR', 'ROOF', 'PENTHOUSE');
CREATE TYPE "UnitType" AS ENUM ('APARTMENT', 'VILLA', 'OFFICE', 'SHOP', 'WAREHOUSE', 'STUDIO', 'PENTHOUSE', 'LAND_PLOT', 'PARKING', 'OTHER');
CREATE TYPE "UnitPhysicalCondition" AS ENUM ('NEW', 'EXCELLENT', 'GOOD', 'NEEDS_MAINTENANCE', 'UNDER_RENOVATION', 'DAMAGED');
CREATE TYPE "UnitOperationalStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE', 'TRANSFORMED', 'ARCHIVED');
CREATE TYPE "UnitLegalStatus" AS ENUM ('CLEAR', 'DISPUTED', 'LIEN', 'RESTRICTED', 'UNDER_LEGAL_REVIEW');
CREATE TYPE "UnitAvailabilityStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'OCCUPIED', 'RENTED', 'SOLD', 'OFF_MARKET', 'BLOCKED');
CREATE TYPE "TransformationType" AS ENUM ('SPLIT', 'MERGE');
CREATE TYPE "TransformationStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'EXECUTED', 'REJECTED', 'CANCELLED');
CREATE TYPE "TransformationItemRole" AS ENUM ('SOURCE', 'RESULT');
CREATE TYPE "FeatureDataType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'DATE');
CREATE TYPE "EntityTargetType" AS ENUM ('PROPERTY', 'BUILDING', 'UNIT', 'AGREEMENT');
CREATE TYPE "DocumentVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');
CREATE TYPE "EntityApprovalStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED');
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO', 'FLOOR_PLAN', 'VIRTUAL_TOUR', 'OTHER');
CREATE TYPE "MediaVisibility" AS ENUM ('INTERNAL', 'PUBLIC');
CREATE TYPE "ValuationMethod" AS ENUM ('MARKET_VALUE', 'COMPARATIVE_MARKET_ANALYSIS', 'INCOME_BASED', 'COST_BASED', 'MANUAL');
CREATE TYPE "ValuationPurpose" AS ENUM ('PURCHASE', 'SALE', 'RENTAL', 'INSURANCE', 'FINANCING', 'TAX', 'INTERNAL_REVIEW', 'OTHER');
CREATE TYPE "AgreementStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'EXPIRED', 'TERMINATED', 'RENEWED', 'REJECTED');
CREATE TYPE "AgreementPartyRole" AS ENUM ('OWNER', 'MANAGEMENT_COMPANY', 'AUTHORIZED_REPRESENTATIVE', 'WITNESS', 'GUARANTOR');
CREATE TYPE "FeeServiceType" AS ENUM ('MANAGEMENT', 'LEASING', 'SALES', 'RENEWAL', 'MAINTENANCE', 'OTHER');
CREATE TYPE "FeeCalculationType" AS ENUM ('FIXED', 'PERCENTAGE');
CREATE TYPE "OwnerType" AS ENUM ('INDIVIDUAL', 'COMPANY');
CREATE TYPE "UnitStatusDimension" AS ENUM ('PHYSICAL', 'OPERATIONAL', 'LEGAL', 'AVAILABILITY');

-- 4. Core Tables (7)

CREATE TABLE "public"."property_types" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(140) NOT NULL,
  "name_ar" VARCHAR(140) NOT NULL,
  "description_en" TEXT,
  "description_ar" TEXT,
  "allows_buildings" BOOLEAN NOT NULL DEFAULT true,
  "allows_direct_units" BOOLEAN NOT NULL DEFAULT true,
  "requires_floors" BOOLEAN NOT NULL DEFAULT false,
  "requires_owner_registration" BOOLEAN NOT NULL DEFAULT false,
  "requires_valuation" BOOLEAN NOT NULL DEFAULT false,
  "required_fields" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_system" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_types_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_types_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_types_structure_chk" CHECK ("allows_buildings" OR "allows_direct_units"),
  CONSTRAINT "property_types_req_fields_array_chk" CHECK (jsonb_typeof("required_fields") = 'array')
);
CREATE UNIQUE INDEX "property_types_global_code_key" ON "public"."property_types" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "property_types_company_code_key" ON "public"."property_types" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "property_types_company_id_is_active_idx" ON "public"."property_types" ("company_id", "is_active");

CREATE TABLE "public"."properties" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "property_type_id" UUID NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "name_en" VARCHAR(200) NOT NULL,
  "name_ar" VARCHAR(200) NOT NULL,
  "description_en" TEXT,
  "description_ar" TEXT,
  "management_type" "PropertyManagementType" NOT NULL DEFAULT 'COMPANY_OWNED',
  "lifecycle_status" "PropertyLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
  "approval_status" "EntityApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "country_id" UUID NOT NULL,
  "city_id" UUID,
  "district" VARCHAR(140),
  "address_line1" VARCHAR(255),
  "address_line2" VARCHAR(255),
  "postal_code" VARCHAR(30),
  "latitude" NUMERIC(9,6),
  "longitude" NUMERIC(9,6),
  "land_area_sqm" NUMERIC(14,2),
  "built_up_area_sqm" NUMERIC(14,2),
  "deed_number" VARCHAR(100),
  "parcel_number" VARCHAR(100),
  "year_built" SMALLINT,
  "listing_type" "ListingType",
  "asking_price" NUMERIC(18,2),
  "currency_id" UUID,
  "bedrooms" SMALLINT,
  "bathrooms" SMALLINT,
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "is_featured" BOOLEAN NOT NULL DEFAULT false,
  "rejection_reason" TEXT,
  "archived_at" TIMESTAMPTZ(6),
  "archived_reason" TEXT,
  "created_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "properties_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "properties_company_id_code_key" UNIQUE ("company_id", "code"),
  CONSTRAINT "properties_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "properties_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "properties_company_branch_fkey" FOREIGN KEY ("company_id", "branch_id") REFERENCES "public"."branches"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "properties_property_type_id_fkey" FOREIGN KEY ("property_type_id") REFERENCES "public"."property_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "properties_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "properties_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "properties_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "properties_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "properties_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "properties_lat_chk" CHECK ("latitude" IS NULL OR ("latitude" >= -90 AND "latitude" <= 90)),
  CONSTRAINT "properties_lng_chk" CHECK ("longitude" IS NULL OR ("longitude" >= -180 AND "longitude" <= 180)),
  CONSTRAINT "properties_land_area_chk" CHECK ("land_area_sqm" IS NULL OR "land_area_sqm" > 0),
  CONSTRAINT "properties_bua_chk" CHECK ("built_up_area_sqm" IS NULL OR "built_up_area_sqm" > 0),
  CONSTRAINT "properties_asking_price_chk" CHECK ("asking_price" IS NULL OR "asking_price" > 0),
  CONSTRAINT "properties_year_built_chk" CHECK ("year_built" IS NULL OR ("year_built" >= 1800 AND "year_built" <= 2200)),
  CONSTRAINT "properties_bed_bath_chk" CHECK (("bedrooms" IS NULL OR "bedrooms" >= 0) AND ("bathrooms" IS NULL OR "bathrooms" >= 0)),
  CONSTRAINT "properties_publish_guard_chk" CHECK (NOT "is_published" OR ("lifecycle_status" = 'ACTIVE' AND "approval_status" = 'APPROVED'))
);
CREATE INDEX "properties_company_branch_status_idx" ON "public"."properties" ("company_id", "branch_id", "lifecycle_status");
CREATE INDEX "properties_company_type_idx" ON "public"."properties" ("company_id", "property_type_id");
CREATE INDEX "properties_company_mgmt_status_idx" ON "public"."properties" ("company_id", "management_type", "lifecycle_status");
CREATE INDEX "properties_company_approval_idx" ON "public"."properties" ("company_id", "approval_status");
CREATE INDEX "properties_published_featured_idx" ON "public"."properties" ("is_published", "is_featured");
CREATE INDEX "properties_public_catalog_idx" ON "public"."properties" ("listing_type", "property_type_id", "created_at" DESC) WHERE "is_published" = true AND "lifecycle_status" = 'ACTIVE' AND "approval_status" = 'APPROVED';

CREATE TABLE "public"."owners" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "owner_type" "OwnerType" NOT NULL DEFAULT 'INDIVIDUAL',
  "name_en" VARCHAR(200) NOT NULL,
  "name_ar" VARCHAR(200) NOT NULL,
  "email" VARCHAR(255),
  "phone" VARCHAR(40),
  "national_or_reg_no_masked" VARCHAR(60),
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "owners_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owners_company_id_code_key" UNIQUE ("company_id", "code"),
  CONSTRAINT "owners_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "owners_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "owners_company_active_idx" ON "public"."owners" ("company_id", "is_active");

CREATE TABLE "public"."property_ownerships" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "ownership_percentage" NUMERIC(5,2) NOT NULL,
  "is_primary_contact" BOOLEAN NOT NULL DEFAULT false,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_ownerships_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_ownerships_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_ownerships_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_ownerships_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_ownerships_pct_chk" CHECK ("ownership_percentage" > 0 AND "ownership_percentage" <= 100),
  CONSTRAINT "property_ownerships_dates_chk" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from")
);
CREATE INDEX "property_ownerships_company_prop_active_idx" ON "public"."property_ownerships" ("company_id", "property_id", "is_active");
CREATE INDEX "property_ownerships_company_owner_active_idx" ON "public"."property_ownerships" ("company_id", "owner_id", "is_active");

CREATE TABLE "public"."buildings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "name_en" VARCHAR(180) NOT NULL,
  "name_ar" VARCHAR(180) NOT NULL,
  "description_en" TEXT,
  "description_ar" TEXT,
  "total_area_sqm" NUMERIC(14,2),
  "built_up_area_sqm" NUMERIC(14,2),
  "floors_count" SMALLINT NOT NULL DEFAULT 0,
  "year_built" SMALLINT,
  "status" "BuildingStatus" NOT NULL DEFAULT 'ACTIVE',
  "archived_at" TIMESTAMPTZ(6),
  "archived_reason" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "buildings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "buildings_company_prop_code_key" UNIQUE ("company_id", "property_id", "code"),
  CONSTRAINT "buildings_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "buildings_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "buildings_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "buildings_total_area_chk" CHECK ("total_area_sqm" IS NULL OR "total_area_sqm" > 0),
  CONSTRAINT "buildings_bua_chk" CHECK ("built_up_area_sqm" IS NULL OR "built_up_area_sqm" > 0),
  CONSTRAINT "buildings_floors_count_chk" CHECK ("floors_count" >= 0),
  CONSTRAINT "buildings_year_built_chk" CHECK ("year_built" IS NULL OR ("year_built" >= 1800 AND "year_built" <= 2200))
);
CREATE INDEX "buildings_company_prop_status_idx" ON "public"."buildings" ("company_id", "property_id", "status");

CREATE TABLE "public"."building_floors" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "building_id" UUID NOT NULL,
  "floor_number" SMALLINT NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name_en" VARCHAR(120) NOT NULL,
  "name_ar" VARCHAR(120) NOT NULL,
  "floor_type" "FloorType" NOT NULL DEFAULT 'REGULAR',
  "total_area_sqm" NUMERIC(14,2),
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "building_floors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "building_floors_company_bld_num_key" UNIQUE ("company_id", "building_id", "floor_number"),
  CONSTRAINT "building_floors_company_bld_code_key" UNIQUE ("company_id", "building_id", "code"),
  CONSTRAINT "building_floors_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "building_floors_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "building_floors_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "building_floors_area_chk" CHECK ("total_area_sqm" IS NULL OR "total_area_sqm" > 0)
);
CREATE INDEX "building_floors_company_bld_sort_idx" ON "public"."building_floors" ("company_id", "building_id", "sort_order");

CREATE TABLE "public"."units" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "building_id" UUID,
  "floor_id" UUID,
  "code" VARCHAR(50) NOT NULL,
  "unit_number" VARCHAR(40) NOT NULL,
  "name_en" VARCHAR(180) NOT NULL,
  "name_ar" VARCHAR(180) NOT NULL,
  "description_en" TEXT,
  "description_ar" TEXT,
  "unit_type" "UnitType" NOT NULL DEFAULT 'APARTMENT',
  "total_area_sqm" NUMERIC(14,2) NOT NULL,
  "net_area_sqm" NUMERIC(14,2) NOT NULL,
  "bedrooms" SMALLINT,
  "bathrooms" SMALLINT,
  "parking_spaces" SMALLINT,
  "physical_condition" "UnitPhysicalCondition" NOT NULL DEFAULT 'GOOD',
  "operational_status" "UnitOperationalStatus" NOT NULL DEFAULT 'ACTIVE',
  "legal_status" "UnitLegalStatus" NOT NULL DEFAULT 'CLEAR',
  "availability_status" "UnitAvailabilityStatus" NOT NULL DEFAULT 'AVAILABLE',
  "has_active_external_obligation" BOOLEAN NOT NULL DEFAULT false,
  "legal_lock" BOOLEAN NOT NULL DEFAULT false,
  "listing_type" "ListingType",
  "asking_price" NUMERIC(18,2),
  "currency_id" UUID,
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "archived_at" TIMESTAMPTZ(6),
  "archived_reason" TEXT,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "units_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "units_company_prop_code_key" UNIQUE ("company_id", "property_id", "code"),
  CONSTRAINT "units_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "units_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "units_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "units_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "units_floor_fkey" FOREIGN KEY ("company_id", "floor_id") REFERENCES "public"."building_floors"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "units_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "units_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "units_area_chk" CHECK ("total_area_sqm" > 0 AND "net_area_sqm" > 0 AND "net_area_sqm" <= "total_area_sqm"),
  CONSTRAINT "units_floor_requires_building_chk" CHECK ("floor_id" IS NULL OR "building_id" IS NOT NULL),
  CONSTRAINT "units_counts_chk" CHECK (("bedrooms" IS NULL OR "bedrooms" >= 0) AND ("bathrooms" IS NULL OR "bathrooms" >= 0) AND ("parking_spaces" IS NULL OR "parking_spaces" >= 0)),
  CONSTRAINT "units_asking_price_chk" CHECK ("asking_price" IS NULL OR "asking_price" > 0)
);
CREATE INDEX "units_hierarchy_avail_idx" ON "public"."units" ("company_id", "property_id", "building_id", "floor_id", "availability_status");
CREATE INDEX "units_status_dims_idx" ON "public"."units" ("company_id", "operational_status", "legal_status", "availability_status");
CREATE INDEX "units_company_area_idx" ON "public"."units" ("company_id", "total_area_sqm");

-- 5. Unit Transformations (2)

CREATE TABLE "public"."unit_transformations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "transformation_type" "TransformationType" NOT NULL,
  "status" "TransformationStatus" NOT NULL DEFAULT 'DRAFT',
  "idempotency_key" VARCHAR(120) NOT NULL,
  "transformation_date" DATE NOT NULL,
  "reason" TEXT NOT NULL,
  "source_total_area_sqm" NUMERIC(14,2) NOT NULL,
  "result_total_area_sqm" NUMERIC(14,2) NOT NULL,
  "area_diff_sqm" NUMERIC(14,2) NOT NULL,
  "area_diff_percent" NUMERIC(6,3) NOT NULL,
  "tolerance_percent_snapshot" NUMERIC(5,2) NOT NULL,
  "approval_request_id" UUID,
  "rejection_reason" TEXT,
  "created_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "executed_by_user_id" UUID,
  "executed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "unit_transformations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "unit_transformations_company_idem_key" UNIQUE ("company_id", "idempotency_key"),
  CONSTRAINT "unit_transformations_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "unit_transformations_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unit_transformations_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unit_transformations_approval_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "public"."approval_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "unit_transformations_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "unit_transformations_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "unit_transformations_executed_by_fkey" FOREIGN KEY ("executed_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "unit_transformations_areas_chk" CHECK ("source_total_area_sqm" > 0 AND "result_total_area_sqm" > 0),
  CONSTRAINT "unit_transformations_tol_chk" CHECK ("tolerance_percent_snapshot" >= 0 AND "tolerance_percent_snapshot" <= 100)
);
CREATE INDEX "unit_transformations_company_prop_status_idx" ON "public"."unit_transformations" ("company_id", "property_id", "status");

CREATE TABLE "public"."unit_transformation_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "transformation_id" UUID NOT NULL,
  "unit_id" UUID NOT NULL,
  "item_role" "TransformationItemRole" NOT NULL,
  "area_snapshot_sqm" NUMERIC(14,2) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "unit_transformation_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "unit_transformation_items_trans_unit_key" UNIQUE ("transformation_id", "unit_id"),
  CONSTRAINT "unit_transformation_items_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unit_transformation_items_trans_fkey" FOREIGN KEY ("company_id", "transformation_id") REFERENCES "public"."unit_transformations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unit_transformation_items_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unit_transformation_items_area_chk" CHECK ("area_snapshot_sqm" > 0)
);
CREATE INDEX "unit_transformation_items_company_unit_idx" ON "public"."unit_transformation_items" ("company_id", "unit_id");

-- 6. Classification, Features & Amenities (7)

CREATE TABLE "public"."property_classifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "parent_id" UUID,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(140) NOT NULL,
  "name_ar" VARCHAR(140) NOT NULL,
  "description_en" TEXT,
  "description_ar" TEXT,
  "depth" INTEGER NOT NULL DEFAULT 0,
  "path" TEXT NOT NULL DEFAULT '/',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_classifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_classifications_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_classifications_parent_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."property_classifications"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "property_classifications_global_code_key" ON "public"."property_classifications" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "property_classifications_company_code_key" ON "public"."property_classifications" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "property_classifications_company_parent_idx" ON "public"."property_classifications" ("company_id", "parent_id", "is_active");
CREATE INDEX "property_classifications_path_idx" ON "public"."property_classifications" ("path");

CREATE TABLE "public"."property_classification_assignments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "classification_id" UUID NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "assigned_by_user_id" UUID,
  "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_classification_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_class_assign_unique_key" UNIQUE ("company_id", "property_id", "classification_id"),
  CONSTRAINT "property_class_assign_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_class_assign_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_class_assign_class_fkey" FOREIGN KEY ("classification_id") REFERENCES "public"."property_classifications"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_class_assign_user_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "property_class_assign_company_class_idx" ON "public"."property_classification_assignments" ("company_id", "classification_id");

CREATE TABLE "public"."property_feature_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "category_en" VARCHAR(100) NOT NULL,
  "category_ar" VARCHAR(100) NOT NULL,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(140) NOT NULL,
  "name_ar" VARCHAR(140) NOT NULL,
  "data_type" "FeatureDataType" NOT NULL,
  "unit_label" VARCHAR(40),
  "applicable_targets" "EntityTargetType"[] NOT NULL,
  "is_required" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_feature_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_feature_definitions_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_feature_definitions_targets_chk" CHECK (cardinality("applicable_targets") >= 1)
);
CREATE UNIQUE INDEX "property_feature_defs_global_code_key" ON "public"."property_feature_definitions" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "property_feature_defs_company_code_key" ON "public"."property_feature_definitions" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "property_feature_defs_company_active_idx" ON "public"."property_feature_definitions" ("company_id", "is_active");

CREATE TABLE "public"."property_feature_values" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "feature_definition_id" UUID NOT NULL,
  "target_type" "EntityTargetType" NOT NULL,
  "property_id" UUID,
  "building_id" UUID,
  "unit_id" UUID,
  "value_text" TEXT,
  "value_number" NUMERIC(18,4),
  "value_boolean" BOOLEAN,
  "value_date" DATE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_feature_values_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_feature_values_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_feature_values_def_fkey" FOREIGN KEY ("feature_definition_id") REFERENCES "public"."property_feature_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_feature_values_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_feature_values_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_feature_values_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_feature_values_target_chk" CHECK (
    ("target_type" = 'PROPERTY' AND "property_id" IS NOT NULL AND "building_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'BUILDING' AND "building_id" IS NOT NULL AND "property_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'UNIT' AND "unit_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL)
  ),
  CONSTRAINT "property_feature_values_one_val_chk" CHECK (
    num_nonnulls("value_text", "value_number", "value_boolean", "value_date") = 1
  )
);
CREATE UNIQUE INDEX "feature_val_unique_prop_idx" ON "public"."property_feature_values" ("feature_definition_id", "property_id") WHERE "property_id" IS NOT NULL;
CREATE UNIQUE INDEX "feature_val_unique_bld_idx" ON "public"."property_feature_values" ("feature_definition_id", "building_id") WHERE "building_id" IS NOT NULL;
CREATE UNIQUE INDEX "feature_val_unique_unit_idx" ON "public"."property_feature_values" ("feature_definition_id", "unit_id") WHERE "unit_id" IS NOT NULL;
CREATE INDEX "property_feature_values_comp_prop_idx" ON "public"."property_feature_values" ("company_id", "property_id");
CREATE INDEX "property_feature_values_comp_bld_idx" ON "public"."property_feature_values" ("company_id", "building_id");
CREATE INDEX "property_feature_values_comp_unit_idx" ON "public"."property_feature_values" ("company_id", "unit_id");

CREATE TABLE "public"."amenity_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(120) NOT NULL,
  "name_ar" VARCHAR(120) NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "amenity_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "amenity_categories_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "amenity_categories_global_code_key" ON "public"."amenity_categories" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "amenity_categories_company_code_key" ON "public"."amenity_categories" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "amenity_categories_company_active_idx" ON "public"."amenity_categories" ("company_id", "is_active");

CREATE TABLE "public"."amenity_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "category_id" UUID NOT NULL,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(140) NOT NULL,
  "name_ar" VARCHAR(140) NOT NULL,
  "icon_name" VARCHAR(60),
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "amenity_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "amenity_definitions_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "amenity_definitions_category_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."amenity_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "amenity_defs_global_code_key" ON "public"."amenity_definitions" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "amenity_defs_company_code_key" ON "public"."amenity_definitions" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "amenity_defs_company_cat_active_idx" ON "public"."amenity_definitions" ("company_id", "category_id", "is_active");

CREATE TABLE "public"."amenity_assignments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "amenity_id" UUID NOT NULL,
  "target_type" "EntityTargetType" NOT NULL,
  "property_id" UUID,
  "building_id" UUID,
  "unit_id" UUID,
  "notes" TEXT,
  "assigned_by_user_id" UUID,
  "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "amenity_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "amenity_assignments_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "amenity_assignments_amenity_fkey" FOREIGN KEY ("amenity_id") REFERENCES "public"."amenity_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "amenity_assignments_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "amenity_assignments_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "amenity_assignments_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "amenity_assignments_user_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "amenity_assignments_target_chk" CHECK (
    ("target_type" = 'PROPERTY' AND "property_id" IS NOT NULL AND "building_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'BUILDING' AND "building_id" IS NOT NULL AND "property_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'UNIT' AND "unit_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL)
  )
);
CREATE UNIQUE INDEX "amenity_assign_unique_prop_idx" ON "public"."amenity_assignments" ("amenity_id", "property_id") WHERE "property_id" IS NOT NULL;
CREATE UNIQUE INDEX "amenity_assign_unique_bld_idx" ON "public"."amenity_assignments" ("amenity_id", "building_id") WHERE "building_id" IS NOT NULL;
CREATE UNIQUE INDEX "amenity_assign_unique_unit_idx" ON "public"."amenity_assignments" ("amenity_id", "unit_id") WHERE "unit_id" IS NOT NULL;
CREATE INDEX "amenity_assignments_comp_prop_idx" ON "public"."amenity_assignments" ("company_id", "property_id");
CREATE INDEX "amenity_assignments_comp_bld_idx" ON "public"."amenity_assignments" ("company_id", "building_id");
CREATE INDEX "amenity_assignments_comp_unit_idx" ON "public"."amenity_assignments" ("company_id", "unit_id");

-- 7. Management Agreements (4)

CREATE TABLE "public"."management_agreements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "agreement_number" VARCHAR(60) NOT NULL,
  "title_en" VARCHAR(200) NOT NULL,
  "title_ar" VARCHAR(200) NOT NULL,
  "status" "AgreementStatus" NOT NULL DEFAULT 'DRAFT',
  "approval_status" "EntityApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "is_exclusive" BOOLEAN NOT NULL DEFAULT true,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "auto_renew" BOOLEAN NOT NULL DEFAULT false,
  "notice_period_days" SMALLINT NOT NULL DEFAULT 30,
  "terms_summary" TEXT,
  "renewed_from_id" UUID,
  "terminated_at" TIMESTAMPTZ(6),
  "termination_reason" TEXT,
  "rejection_reason" TEXT,
  "created_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "management_agreements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "management_agreements_company_num_key" UNIQUE ("company_id", "agreement_number"),
  CONSTRAINT "management_agreements_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "management_agreements_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "management_agreements_branch_fkey" FOREIGN KEY ("company_id", "branch_id") REFERENCES "public"."branches"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "management_agreements_renewed_fkey" FOREIGN KEY ("company_id", "renewed_from_id") REFERENCES "public"."management_agreements"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "management_agreements_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "management_agreements_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "management_agreements_dates_chk" CHECK ("end_date" > "start_date"),
  CONSTRAINT "management_agreements_notice_chk" CHECK ("notice_period_days" >= 0)
);
CREATE INDEX "management_agreements_comp_branch_status_idx" ON "public"."management_agreements" ("company_id", "branch_id", "status");
CREATE INDEX "management_agreements_comp_end_date_idx" ON "public"."management_agreements" ("company_id", "end_date");
CREATE INDEX "management_agreements_expiring_idx" ON "public"."management_agreements" ("company_id", "end_date") WHERE "status" = 'ACTIVE';

CREATE TABLE "public"."management_agreement_parties" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "agreement_id" UUID NOT NULL,
  "owner_id" UUID,
  "party_role" "AgreementPartyRole" NOT NULL,
  "party_name" VARCHAR(200) NOT NULL,
  "signatory_name" VARCHAR(160),
  "contact_email" VARCHAR(255),
  "contact_phone" VARCHAR(40),
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "management_agreement_parties_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mgmt_agr_parties_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_agr_parties_agr_fkey" FOREIGN KEY ("company_id", "agreement_id") REFERENCES "public"."management_agreements"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "mgmt_agr_parties_owner_fkey" FOREIGN KEY ("company_id", "owner_id") REFERENCES "public"."owners"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "mgmt_agr_parties_comp_agr_idx" ON "public"."management_agreement_parties" ("company_id", "agreement_id");
CREATE INDEX "mgmt_agr_parties_comp_owner_idx" ON "public"."management_agreement_parties" ("company_id", "owner_id");

CREATE TABLE "public"."management_agreement_scopes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "agreement_id" UUID NOT NULL,
  "target_type" "EntityTargetType" NOT NULL,
  "property_id" UUID,
  "building_id" UUID,
  "unit_id" UUID,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "management_agreement_scopes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mgmt_agr_scopes_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_agr_scopes_agr_fkey" FOREIGN KEY ("company_id", "agreement_id") REFERENCES "public"."management_agreements"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "mgmt_agr_scopes_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_agr_scopes_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_agr_scopes_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_agr_scopes_target_chk" CHECK (
    ("target_type" = 'PROPERTY' AND "property_id" IS NOT NULL AND "building_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'BUILDING' AND "building_id" IS NOT NULL AND "property_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'UNIT' AND "unit_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL)
  )
);
CREATE INDEX "mgmt_agr_scopes_comp_agr_idx" ON "public"."management_agreement_scopes" ("company_id", "agreement_id");
CREATE INDEX "mgmt_agr_scopes_comp_prop_idx" ON "public"."management_agreement_scopes" ("company_id", "property_id");
CREATE INDEX "mgmt_agr_scopes_comp_bld_idx" ON "public"."management_agreement_scopes" ("company_id", "building_id");
CREATE INDEX "mgmt_agr_scopes_comp_unit_idx" ON "public"."management_agreement_scopes" ("company_id", "unit_id");

CREATE TABLE "public"."management_fee_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "agreement_id" UUID NOT NULL,
  "rule_name" VARCHAR(160) NOT NULL,
  "service_type" "FeeServiceType" NOT NULL DEFAULT 'MANAGEMENT',
  "calculation_type" "FeeCalculationType" NOT NULL,
  "fixed_amount" NUMERIC(18,2),
  "percentage_rate" NUMERIC(7,4),
  "min_amount" NUMERIC(18,2),
  "max_amount" NUMERIC(18,2),
  "currency_id" UUID NOT NULL,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "management_fee_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mgmt_fee_rules_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_fee_rules_agr_fkey" FOREIGN KEY ("company_id", "agreement_id") REFERENCES "public"."management_agreements"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_fee_rules_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mgmt_fee_rules_calc_chk" CHECK (
    ("calculation_type" = 'FIXED' AND "fixed_amount" IS NOT NULL AND "fixed_amount" >= 0 AND "percentage_rate" IS NULL)
    OR ("calculation_type" = 'PERCENTAGE' AND "percentage_rate" IS NOT NULL AND "percentage_rate" >= 0 AND "percentage_rate" <= 100 AND "fixed_amount" IS NULL)
  ),
  CONSTRAINT "mgmt_fee_rules_minmax_chk" CHECK (
    ("min_amount" IS NULL OR "min_amount" >= 0)
    AND ("max_amount" IS NULL OR "max_amount" >= 0)
    AND ("min_amount" IS NULL OR "max_amount" IS NULL OR "max_amount" >= "min_amount")
  ),
  CONSTRAINT "mgmt_fee_rules_dates_chk" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from")
);
CREATE INDEX "mgmt_fee_rules_comp_agr_eff_idx" ON "public"."management_fee_rules" ("company_id", "agreement_id", "effective_from");

-- 8. Documents, Media & Valuations (6)

CREATE TABLE "public"."property_document_types" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(140) NOT NULL,
  "name_ar" VARCHAR(140) NOT NULL,
  "category_en" VARCHAR(100) NOT NULL,
  "category_ar" VARCHAR(100) NOT NULL,
  "requires_expiry_date" BOOLEAN NOT NULL DEFAULT false,
  "requires_verification" BOOLEAN NOT NULL DEFAULT true,
  "requires_approval" BOOLEAN NOT NULL DEFAULT false,
  "is_mandatory" BOOLEAN NOT NULL DEFAULT false,
  "applicable_targets" "EntityTargetType"[] NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_document_types_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_doc_types_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_doc_types_targets_chk" CHECK (cardinality("applicable_targets") >= 1)
);
CREATE UNIQUE INDEX "property_doc_types_global_code_key" ON "public"."property_document_types" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "property_doc_types_company_code_key" ON "public"."property_document_types" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "property_doc_types_company_active_idx" ON "public"."property_document_types" ("company_id", "is_active");

CREATE TABLE "public"."property_documents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "document_type_id" UUID NOT NULL,
  "target_type" "EntityTargetType" NOT NULL,
  "property_id" UUID,
  "building_id" UUID,
  "unit_id" UUID,
  "agreement_id" UUID,
  "title_en" VARCHAR(200) NOT NULL,
  "title_ar" VARCHAR(200) NOT NULL,
  "reference_number" VARCHAR(100),
  "issue_date" DATE,
  "expiry_date" DATE,
  "current_version_no" INTEGER NOT NULL DEFAULT 1,
  "verification_status" "DocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "approval_status" "EntityApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "verified_by_user_id" UUID,
  "verified_at" TIMESTAMPTZ(6),
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "rejection_reason" TEXT,
  "is_archived" BOOLEAN NOT NULL DEFAULT false,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_documents_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "property_documents_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_documents_type_fkey" FOREIGN KEY ("document_type_id") REFERENCES "public"."property_document_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_documents_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_documents_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_documents_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_documents_agreement_fkey" FOREIGN KEY ("company_id", "agreement_id") REFERENCES "public"."management_agreements"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_documents_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_documents_verified_by_fkey" FOREIGN KEY ("verified_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_documents_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_documents_target_chk" CHECK (
    ("target_type" = 'PROPERTY' AND "property_id" IS NOT NULL AND "building_id" IS NULL AND "unit_id" IS NULL AND "agreement_id" IS NULL)
    OR ("target_type" = 'BUILDING' AND "building_id" IS NOT NULL AND "property_id" IS NULL AND "unit_id" IS NULL AND "agreement_id" IS NULL)
    OR ("target_type" = 'UNIT' AND "unit_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL AND "agreement_id" IS NULL)
    OR ("target_type" = 'AGREEMENT' AND "agreement_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL AND "unit_id" IS NULL)
  ),
  CONSTRAINT "property_documents_dates_chk" CHECK ("issue_date" IS NULL OR "expiry_date" IS NULL OR "expiry_date" >= "issue_date"),
  CONSTRAINT "property_documents_ver_chk" CHECK ("current_version_no" >= 1)
);
CREATE INDEX "property_docs_comp_prop_idx" ON "public"."property_documents" ("company_id", "property_id");
CREATE INDEX "property_docs_comp_bld_idx" ON "public"."property_documents" ("company_id", "building_id");
CREATE INDEX "property_docs_comp_unit_idx" ON "public"."property_documents" ("company_id", "unit_id");
CREATE INDEX "property_docs_comp_agr_idx" ON "public"."property_documents" ("company_id", "agreement_id");
CREATE INDEX "property_docs_comp_statuses_idx" ON "public"."property_documents" ("company_id", "verification_status", "approval_status");
CREATE INDEX "property_docs_comp_expiry_idx" ON "public"."property_documents" ("company_id", "expiry_date");
CREATE INDEX "property_docs_expiring_partial_idx" ON "public"."property_documents" ("company_id", "expiry_date") WHERE "is_archived" = false AND "expiry_date" IS NOT NULL;

CREATE TABLE "public"."property_document_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "document_id" UUID NOT NULL,
  "version_no" INTEGER NOT NULL,
  "file_attachment_id" UUID NOT NULL,
  "change_note" TEXT,
  "uploaded_by_user_id" UUID,
  "uploaded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_document_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_doc_versions_doc_ver_key" UNIQUE ("document_id", "version_no"),
  CONSTRAINT "property_doc_versions_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_doc_versions_doc_fkey" FOREIGN KEY ("company_id", "document_id") REFERENCES "public"."property_documents"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_doc_versions_file_fkey" FOREIGN KEY ("file_attachment_id") REFERENCES "public"."file_attachments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_doc_versions_user_fkey" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_doc_versions_ver_chk" CHECK ("version_no" >= 1)
);
CREATE INDEX "property_doc_versions_comp_doc_idx" ON "public"."property_document_versions" ("company_id", "document_id");

CREATE TABLE "public"."property_media_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID,
  "code" VARCHAR(60) NOT NULL,
  "name_en" VARCHAR(120) NOT NULL,
  "name_ar" VARCHAR(120) NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_media_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_media_cats_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "property_media_cats_global_code_key" ON "public"."property_media_categories" ("code") WHERE "company_id" IS NULL;
CREATE UNIQUE INDEX "property_media_cats_company_code_key" ON "public"."property_media_categories" ("company_id", "code") WHERE "company_id" IS NOT NULL;
CREATE INDEX "property_media_cats_company_active_idx" ON "public"."property_media_categories" ("company_id", "is_active");

CREATE TABLE "public"."property_media" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "category_id" UUID,
  "target_type" "EntityTargetType" NOT NULL,
  "property_id" UUID,
  "building_id" UUID,
  "unit_id" UUID,
  "media_type" "MediaType" NOT NULL DEFAULT 'IMAGE',
  "file_attachment_id" UUID,
  "external_url" VARCHAR(1000),
  "title_en" VARCHAR(200),
  "title_ar" VARCHAR(200),
  "alt_text" VARCHAR(255),
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "visibility" "MediaVisibility" NOT NULL DEFAULT 'INTERNAL',
  "approval_status" "EntityApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "rejection_reason" TEXT,
  "uploaded_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "published_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_media_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_media_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_media_category_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."property_media_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_media_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_media_building_fkey" FOREIGN KEY ("company_id", "building_id") REFERENCES "public"."buildings"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_media_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_media_file_fkey" FOREIGN KEY ("file_attachment_id") REFERENCES "public"."file_attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_media_uploaded_by_fkey" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_media_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_media_target_chk" CHECK (
    ("target_type" = 'PROPERTY' AND "property_id" IS NOT NULL AND "building_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'BUILDING' AND "building_id" IS NOT NULL AND "property_id" IS NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'UNIT' AND "unit_id" IS NOT NULL AND "property_id" IS NULL AND "building_id" IS NULL)
  ),
  CONSTRAINT "property_media_source_chk" CHECK ("file_attachment_id" IS NOT NULL OR "external_url" IS NOT NULL),
  CONSTRAINT "property_media_publish_chk" CHECK (NOT "is_published" OR ("visibility" = 'PUBLIC' AND "approval_status" <> 'REJECTED'))
);
CREATE UNIQUE INDEX "property_media_primary_prop_idx" ON "public"."property_media" ("property_id") WHERE "is_primary" = true AND "property_id" IS NOT NULL;
CREATE UNIQUE INDEX "property_media_primary_bld_idx" ON "public"."property_media" ("building_id") WHERE "is_primary" = true AND "building_id" IS NOT NULL;
CREATE UNIQUE INDEX "property_media_primary_unit_idx" ON "public"."property_media" ("unit_id") WHERE "is_primary" = true AND "unit_id" IS NOT NULL;
CREATE INDEX "property_media_comp_prop_ord_idx" ON "public"."property_media" ("company_id", "target_type", "property_id", "display_order");
CREATE INDEX "property_media_comp_bld_ord_idx" ON "public"."property_media" ("company_id", "building_id", "display_order");
CREATE INDEX "property_media_comp_unit_ord_idx" ON "public"."property_media" ("company_id", "unit_id", "display_order");
CREATE INDEX "property_media_public_idx" ON "public"."property_media" ("is_published", "visibility", "approval_status");

CREATE TABLE "public"."property_valuations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "target_type" "EntityTargetType" NOT NULL,
  "property_id" UUID,
  "unit_id" UUID,
  "valuation_amount" NUMERIC(18,2) NOT NULL,
  "currency_id" UUID NOT NULL,
  "valuation_date" DATE NOT NULL,
  "method" "ValuationMethod" NOT NULL,
  "purpose" "ValuationPurpose" NOT NULL DEFAULT 'INTERNAL_REVIEW',
  "appraiser_name" VARCHAR(180),
  "report_attachment_id" UUID,
  "notes" TEXT,
  "approval_status" "EntityApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "previous_valuation_id" UUID,
  "rejection_reason" TEXT,
  "created_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_valuations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_valuations_company_id_id_key" UNIQUE ("company_id", "id"),
  CONSTRAINT "property_valuations_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_currency_fkey" FOREIGN KEY ("currency_id") REFERENCES "public"."currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_report_fkey" FOREIGN KEY ("report_attachment_id") REFERENCES "public"."file_attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_prev_fkey" FOREIGN KEY ("company_id", "previous_valuation_id") REFERENCES "public"."property_valuations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_created_by_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_approved_by_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "property_valuations_target_chk" CHECK (
    ("target_type" = 'PROPERTY' AND "property_id" IS NOT NULL AND "unit_id" IS NULL)
    OR ("target_type" = 'UNIT' AND "unit_id" IS NOT NULL AND "property_id" IS NULL)
  ),
  CONSTRAINT "property_valuations_amount_chk" CHECK ("valuation_amount" > 0)
);
CREATE INDEX "property_valuations_comp_prop_date_idx" ON "public"."property_valuations" ("company_id", "property_id", "valuation_date" DESC);
CREATE INDEX "property_valuations_comp_unit_date_idx" ON "public"."property_valuations" ("company_id", "unit_id", "valuation_date" DESC);
CREATE INDEX "property_valuations_comp_status_idx" ON "public"."property_valuations" ("company_id", "approval_status");

-- 9. Status History Tables (2) — Append-Only

CREATE TABLE "public"."property_status_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "property_id" UUID NOT NULL,
  "previous_lifecycle_status" "PropertyLifecycleStatus",
  "new_lifecycle_status" "PropertyLifecycleStatus" NOT NULL,
  "previous_approval_status" "EntityApprovalStatus",
  "new_approval_status" "EntityApprovalStatus",
  "reason" TEXT,
  "changed_by_user_id" UUID,
  "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "property_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "property_status_history_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_status_history_property_fkey" FOREIGN KEY ("company_id", "property_id") REFERENCES "public"."properties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "property_status_history_user_fkey" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "property_status_history_comp_prop_date_idx" ON "public"."property_status_history" ("company_id", "property_id", "changed_at" DESC);

CREATE TABLE "public"."unit_status_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "company_id" UUID NOT NULL,
  "unit_id" UUID NOT NULL,
  "dimension" "UnitStatusDimension" NOT NULL,
  "previous_value" VARCHAR(60),
  "new_value" VARCHAR(60) NOT NULL,
  "reason" TEXT,
  "changed_by_user_id" UUID,
  "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "unit_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "unit_status_history_company_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unit_status_history_unit_fkey" FOREIGN KEY ("company_id", "unit_id") REFERENCES "public"."units"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unit_status_history_user_fkey" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "unit_status_history_comp_unit_date_idx" ON "public"."unit_status_history" ("company_id", "unit_id", "changed_at" DESC);

-- 10. Documentation Comments
COMMENT ON TABLE "public"."property_types" IS 'Configurable property categories with structural and governance rule flags (global when company_id IS NULL).';
COMMENT ON TABLE "public"."properties" IS 'Core real estate properties belonging to a company or managed on behalf of external owners.';
COMMENT ON TABLE "public"."owners" IS 'Minimal Ownership bridge table scoped by company_id, designed for future extension by the Owners & Ownership module.';
COMMENT ON TABLE "public"."property_ownerships" IS 'Minimal ownership share link between properties and owners (active shares per property <= 100%).';
COMMENT ON TABLE "public"."buildings" IS 'Buildings located inside a property.';
COMMENT ON TABLE "public"."building_floors" IS 'Floors inside a building with unique floor numbering and floor type.';
COMMENT ON TABLE "public"."units" IS 'Individual units under a property (direct) or inside a building/floor with independent status dimensions.';
COMMENT ON TABLE "public"."unit_transformations" IS 'Idempotent unit split/merge workflow headers preserving area snapshots and tolerance rules.';
COMMENT ON TABLE "public"."unit_transformation_items" IS 'Source and resulting unit records forming a cycle-free transformation DAG.';
COMMENT ON TABLE "public"."property_classifications" IS 'Global or company hierarchical property classification tree with materialized path.';
COMMENT ON TABLE "public"."property_classification_assignments" IS 'Classification tags assigned to properties.';
COMMENT ON TABLE "public"."property_feature_definitions" IS 'Typed configurable feature/attribute definitions (TEXT, NUMBER, BOOLEAN, DATE).';
COMMENT ON TABLE "public"."property_feature_values" IS 'Strongly-typed feature values attached to a property, building, or unit.';
COMMENT ON TABLE "public"."amenity_categories" IS 'Categories grouping property/building/unit amenities.';
COMMENT ON TABLE "public"."amenity_definitions" IS 'Global or company amenity catalog definitions.';
COMMENT ON TABLE "public"."amenity_assignments" IS 'Amenities assigned to a property, building, or unit with duplicate prevention.';
COMMENT ON TABLE "public"."property_document_types" IS 'Document type rules (expiry, verification, approval, mandatory flags).';
COMMENT ON TABLE "public"."property_documents" IS 'Document headers attached to properties, buildings, units, or management agreements.';
COMMENT ON TABLE "public"."property_document_versions" IS 'Immutable document version history referencing shared file_attachments.';
COMMENT ON TABLE "public"."property_media_categories" IS 'Categories for images, videos, floor plans, and virtual tours.';
COMMENT ON TABLE "public"."property_media" IS 'Property/building/unit media library with ordering, primary selection, visibility, and publish workflow.';
COMMENT ON TABLE "public"."property_valuations" IS 'Property and unit valuations; immutable once approved with creator != approver SoD.';
COMMENT ON TABLE "public"."management_agreements" IS 'Property/building/unit management contracts with renewal and termination lifecycle.';
COMMENT ON TABLE "public"."management_agreement_parties" IS 'Parties and signatories bound to a management agreement.';
COMMENT ON TABLE "public"."management_agreement_scopes" IS 'Explicit property, building, or unit scopes covered by a management agreement.';
COMMENT ON TABLE "public"."management_fee_rules" IS 'Effective-dated fixed or percentage fee and commission rules for management agreements.';
COMMENT ON TABLE "public"."property_status_history" IS 'Append-only audit trail of property lifecycle and approval transitions.';
COMMENT ON TABLE "public"."unit_status_history" IS 'Append-only audit trail of unit status changes across all 4 dimensions.';

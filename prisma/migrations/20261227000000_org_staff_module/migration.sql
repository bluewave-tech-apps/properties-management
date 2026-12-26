-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "CompanyType" AS ENUM ('BROKERAGE', 'PROPERTY_MANAGEMENT', 'DEVELOPMENT', 'HOLDING', 'INVESTMENT', 'MIXED');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('DRAFT', 'ACTIVE', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "LocaleCode" AS ENUM ('EN', 'AR');

-- CreateEnum
CREATE TYPE "BranchType" AS ENUM ('HEAD_OFFICE', 'REGIONAL', 'SALES', 'OPERATIONS', 'VIRTUAL');

-- CreateEnum
CREATE TYPE "BranchStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "DepartmentStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TeamStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'TEMPORARY', 'CONSULTANT', 'COMMISSION_BASED');

-- CreateEnum
CREATE TYPE "EmployeeStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'ON_LEAVE', 'TERMINATED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "EmploymentEventType" AS ENUM ('HIRED', 'ACTIVATED', 'PROMOTED', 'TRANSFERRED', 'SUSPENDED', 'REINSTATED', 'ON_LEAVE', 'TERMINATED', 'ARCHIVED', 'CONTRACT_RENEWED', 'UPDATED');

-- CreateEnum
CREATE TYPE "ReportingLineType" AS ENUM ('PRIMARY', 'DOTTED', 'FUNCTIONAL');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'INVITED', 'SUSPENDED', 'LOCKED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "PermissionAccessKind" AS ENUM ('READ', 'WRITE', 'DELETE', 'ADMIN', 'EXPORT');

-- CreateEnum
CREATE TYPE "RoleScopeType" AS ENUM ('PLATFORM', 'COMPANY');

-- CreateEnum
CREATE TYPE "RoleAssignmentStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "PermissionOverrideEffect" AS ENUM ('GRANT', 'DENY');

-- CreateEnum
CREATE TYPE "OverrideStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- CreateEnum
CREATE TYPE "DataScopeType" AS ENUM ('PLATFORM', 'COMPANY', 'BRANCH', 'DEPARTMENT', 'TEAM', 'OWN_RECORDS', 'ASSIGNED_RECORDS', 'SPECIFIC_PROPERTIES', 'SPECIFIC_UNITS', 'CUSTOM');

-- CreateEnum
CREATE TYPE "PortfolioStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "StaffAssignmentType" AS ENUM ('OPERATIONAL_RESPONSIBILITY', 'BRANCH', 'DEPARTMENT', 'TEAM', 'PROPERTY', 'PORTFOLIO', 'UNIT', 'MANAGER');

-- CreateEnum
CREATE TYPE "PropertyResponsibility" AS ENUM ('PRIMARY_AGENT', 'LEASING_AGENT', 'PROPERTY_MANAGER', 'MAINTENANCE_LEAD', 'VIEWER');

-- CreateEnum
CREATE TYPE "PortfolioResponsibility" AS ENUM ('OWNER', 'MANAGER', 'AGENT', 'SUPPORT');

-- CreateEnum
CREATE TYPE "ApprovalRequestType" AS ENUM ('EMPLOYEE_CREATION', 'EMPLOYEE_TRANSFER', 'EMPLOYEE_TERMINATION', 'ROLE_ASSIGNMENT');

-- CreateEnum
CREATE TYPE "ApprovalRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "countries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "iso2" CHAR(2) NOT NULL,
    "iso3" CHAR(3) NOT NULL,
    "name_en" VARCHAR(120) NOT NULL,
    "name_ar" VARCHAR(120) NOT NULL,
    "phone_code" VARCHAR(10) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "currencies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" CHAR(3) NOT NULL,
    "name_en" VARCHAR(100) NOT NULL,
    "name_ar" VARCHAR(100) NOT NULL,
    "symbol" VARCHAR(10) NOT NULL,
    "decimal_places" SMALLINT NOT NULL DEFAULT 2,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "currencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timezones" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "iana_name" VARCHAR(80) NOT NULL,
    "label_en" VARCHAR(120) NOT NULL,
    "label_ar" VARCHAR(120) NOT NULL,
    "utc_offset_minutes" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timezones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "country_id" UUID NOT NULL,
    "code" VARCHAR(20),
    "name_en" VARCHAR(120) NOT NULL,
    "name_ar" VARCHAR(120) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID,
    "storage_bucket" VARCHAR(100) NOT NULL,
    "storage_path" VARCHAR(500) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" UUID,
    "uploaded_by_user_id" UUID,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID,
    "actor_user_profile_id" UUID,
    "actor_email" VARCHAR(255),
    "action" VARCHAR(120) NOT NULL,
    "module" VARCHAR(80) NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" VARCHAR(120),
    "previous_values" JSONB,
    "new_values" JSONB,
    "reason" TEXT,
    "correlation_id" VARCHAR(120),
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID,
    "recipient_user_profile_id" UUID NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "title_en" VARCHAR(200) NOT NULL,
    "title_ar" VARCHAR(200) NOT NULL,
    "body_en" TEXT NOT NULL,
    "body_ar" TEXT NOT NULL,
    "action_url" VARCHAR(500),
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "request_type" "ApprovalRequestType" NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" UUID,
    "payload" JSONB NOT NULL,
    "status" "ApprovalRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_user_id" UUID NOT NULL,
    "reviewed_by_user_id" UUID,
    "review_comment" TEXT,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(40) NOT NULL,
    "legal_name_en" VARCHAR(200) NOT NULL,
    "legal_name_ar" VARCHAR(200) NOT NULL,
    "trade_name_en" VARCHAR(200),
    "trade_name_ar" VARCHAR(200),
    "company_type" "CompanyType" NOT NULL DEFAULT 'PROPERTY_MANAGEMENT',
    "tax_registration_no" VARCHAR(80),
    "commercial_registration_no" VARCHAR(80),
    "country_id" UUID NOT NULL,
    "city_id" UUID,
    "address_line1" VARCHAR(255),
    "address_line2" VARCHAR(255),
    "postal_code" VARCHAR(30),
    "email" VARCHAR(255),
    "phone" VARCHAR(40),
    "website" VARCHAR(255),
    "currency_id" UUID NOT NULL,
    "timezone_id" UUID NOT NULL,
    "logo_attachment_id" UUID,
    "status" "CompanyStatus" NOT NULL DEFAULT 'DRAFT',
    "suspended_reason" TEXT,
    "suspended_at" TIMESTAMPTZ(6),
    "subscription_ref" VARCHAR(120),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "allow_multiple_head_offices" BOOLEAN NOT NULL DEFAULT false,
    "require_employee_approval" BOOLEAN NOT NULL DEFAULT false,
    "require_transfer_approval" BOOLEAN NOT NULL DEFAULT false,
    "auto_revoke_access_on_termination" BOOLEAN NOT NULL DEFAULT true,
    "default_invitation_expiry_hours" INTEGER NOT NULL DEFAULT 72,
    "default_locale" "LocaleCode" NOT NULL DEFAULT 'EN',
    "fiscal_year_start_month" SMALLINT NOT NULL DEFAULT 1,
    "date_format" VARCHAR(30) NOT NULL DEFAULT 'YYYY-MM-DD',
    "extra_settings" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "company_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name_en" VARCHAR(160) NOT NULL,
    "name_ar" VARCHAR(160) NOT NULL,
    "branch_type" "BranchType" NOT NULL DEFAULT 'REGIONAL',
    "is_head_office" BOOLEAN NOT NULL DEFAULT false,
    "country_id" UUID NOT NULL,
    "city_id" UUID,
    "address_line1" VARCHAR(255),
    "address_line2" VARCHAR(255),
    "postal_code" VARCHAR(30),
    "email" VARCHAR(255),
    "phone" VARCHAR(40),
    "manager_employee_id" UUID,
    "status" "BranchStatus" NOT NULL DEFAULT 'ACTIVE',
    "opened_on" DATE,
    "closed_on" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "parent_department_id" UUID,
    "branch_id" UUID,
    "code" VARCHAR(40) NOT NULL,
    "name_en" VARCHAR(160) NOT NULL,
    "name_ar" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "manager_employee_id" UUID,
    "depth" INTEGER NOT NULL DEFAULT 0,
    "path" TEXT NOT NULL DEFAULT '/',
    "status" "DepartmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name_en" VARCHAR(160) NOT NULL,
    "name_ar" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "leader_employee_id" UUID,
    "status" "TeamStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "role_label" VARCHAR(80),
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_number" VARCHAR(50) NOT NULL,
    "person_ref" VARCHAR(120),
    "first_name_en" VARCHAR(100) NOT NULL,
    "last_name_en" VARCHAR(100) NOT NULL,
    "full_name_en" VARCHAR(220) NOT NULL,
    "first_name_ar" VARCHAR(100),
    "last_name_ar" VARCHAR(100),
    "full_name_ar" VARCHAR(220),
    "work_email" VARCHAR(255),
    "personal_email" VARCHAR(255),
    "phone" VARCHAR(40),
    "mobile" VARCHAR(40),
    "national_id_masked" VARCHAR(40),
    "date_of_birth" DATE,
    "gender" VARCHAR(20),
    "address_line" VARCHAR(255),
    "country_id" UUID,
    "city_id" UUID,
    "photo_attachment_id" UUID,
    "primary_branch_id" UUID NOT NULL,
    "primary_department_id" UUID NOT NULL,
    "job_title_en" VARCHAR(140) NOT NULL,
    "job_title_ar" VARCHAR(140),
    "employment_type" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "hire_date" DATE NOT NULL,
    "contract_start_date" DATE,
    "contract_end_date" DATE,
    "termination_date" DATE,
    "termination_reason" TEXT,
    "reporting_manager_id" UUID,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_employment_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "event_type" "EmploymentEventType" NOT NULL,
    "effective_date" DATE NOT NULL,
    "previous_branch_id" UUID,
    "new_branch_id" UUID,
    "previous_department_id" UUID,
    "new_department_id" UUID,
    "previous_job_title" VARCHAR(140),
    "new_job_title" VARCHAR(140),
    "previous_manager_id" UUID,
    "new_manager_id" UUID,
    "previous_status" "EmployeeStatus",
    "new_status" "EmployeeStatus",
    "reason" TEXT,
    "recorded_by_user_id" UUID,
    "approval_request_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_employment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_branch_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employee_branch_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_department_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employee_department_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_reporting_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "manager_employee_id" UUID NOT NULL,
    "line_type" "ReportingLineType" NOT NULL DEFAULT 'PRIMARY',
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employee_reporting_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "auth_user_id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "display_name" VARCHAR(180) NOT NULL,
    "avatar_attachment_id" UUID,
    "preferred_locale" "LocaleCode" NOT NULL DEFAULT 'EN',
    "account_status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMPTZ(6),
    "locked_until" TIMESTAMPTZ(6),
    "suspended_reason" TEXT,
    "suspended_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_user_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "user_profile_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "linked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "linked_by_user_id" UUID,
    "unlinked_at" TIMESTAMPTZ(6),
    "unlinked_reason" TEXT,

    CONSTRAINT "employee_user_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_invitations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID,
    "employee_id" UUID,
    "email" VARCHAR(255) NOT NULL,
    "invited_by_user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "idempotency_key" VARCHAR(120) NOT NULL,
    "role_ids" UUID[],
    "initial_scope_payload" JSONB,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "accepted_at" TIMESTAMPTZ(6),
    "accepted_user_profile_id" UUID,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permission_modules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(60) NOT NULL,
    "name_en" VARCHAR(120) NOT NULL,
    "name_ar" VARCHAR(120) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permission_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "module_id" UUID NOT NULL,
    "resource" VARCHAR(60) NOT NULL,
    "action" VARCHAR(60) NOT NULL,
    "code" VARCHAR(140) NOT NULL,
    "name_en" VARCHAR(140) NOT NULL,
    "name_ar" VARCHAR(140) NOT NULL,
    "description_en" TEXT,
    "description_ar" TEXT,
    "access_kind" "PermissionAccessKind" NOT NULL DEFAULT 'READ',
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "scope_type" "RoleScopeType" NOT NULL,
    "company_id" UUID,
    "code" VARCHAR(80) NOT NULL,
    "name_en" VARCHAR(140) NOT NULL,
    "name_ar" VARCHAR(140) NOT NULL,
    "description" TEXT,
    "is_system_template" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "hierarchy_rank" INTEGER NOT NULL DEFAULT 50,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "granted_by_user_id" UUID,
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "role_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_profile_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "company_id" UUID,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "RoleAssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "reason" TEXT,
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "role_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_permission_overrides" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_profile_id" UUID NOT NULL,
    "company_id" UUID,
    "permission_id" UUID NOT NULL,
    "effect" "PermissionOverrideEffect" NOT NULL,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "OverrideStatus" NOT NULL DEFAULT 'ACTIVE',
    "reason" TEXT NOT NULL,
    "assigned_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_permission_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_scopes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID,
    "scope_type" "DataScopeType" NOT NULL,
    "name_en" VARCHAR(140) NOT NULL,
    "name_ar" VARCHAR(140) NOT NULL,
    "branch_id" UUID,
    "department_id" UUID,
    "team_id" UUID,
    "property_id" TEXT,
    "unit_id" TEXT,
    "include_children" BOOLEAN NOT NULL DEFAULT true,
    "custom_rule" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "data_scopes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_assignment_scopes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "role_assignment_id" UUID NOT NULL,
    "data_scope_id" UUID NOT NULL,
    "inherit_to_descendants" BOOLEAN NOT NULL DEFAULT true,
    "assigned_by_user_id" UUID,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_assignment_scopes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_portfolios" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name_en" VARCHAR(160) NOT NULL,
    "name_ar" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "manager_employee_id" UUID,
    "property_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "PortfolioStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "property_portfolios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "assignment_type" "StaffAssignmentType" NOT NULL,
    "reference_label" VARCHAR(200) NOT NULL,
    "target_branch_id" UUID,
    "target_department_id" UUID,
    "target_team_id" UUID,
    "target_portfolio_id" UUID,
    "target_property_id" TEXT,
    "target_unit_id" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "workload_weight" DECIMAL(5,2) NOT NULL DEFAULT 1.00,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "staff_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_property_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "property_id" TEXT NOT NULL,
    "unit_id" TEXT,
    "responsibility" "PropertyResponsibility" NOT NULL DEFAULT 'PRIMARY_AGENT',
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employee_property_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_portfolio_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "portfolio_id" UUID NOT NULL,
    "responsibility" "PortfolioResponsibility" NOT NULL DEFAULT 'AGENT',
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assigned_by_user_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employee_portfolio_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "countries_iso2_key" ON "countries"("iso2");

-- CreateIndex
CREATE UNIQUE INDEX "countries_iso3_key" ON "countries"("iso3");

-- CreateIndex
CREATE UNIQUE INDEX "currencies_code_key" ON "currencies"("code");

-- CreateIndex
CREATE UNIQUE INDEX "timezones_iana_name_key" ON "timezones"("iana_name");

-- CreateIndex
CREATE INDEX "cities_country_id_idx" ON "cities"("country_id");

-- CreateIndex
CREATE UNIQUE INDEX "cities_country_id_name_en_key" ON "cities"("country_id", "name_en");

-- CreateIndex
CREATE UNIQUE INDEX "file_attachments_storage_path_key" ON "file_attachments"("storage_path");

-- CreateIndex
CREATE INDEX "file_attachments_company_id_entity_type_entity_id_idx" ON "file_attachments"("company_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_company_id_created_at_idx" ON "audit_logs"("company_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_created_at_idx" ON "audit_logs"("entity_type", "entity_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_profile_id_created_at_idx" ON "audit_logs"("actor_user_profile_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_recipient_user_profile_id_is_read_created_at_idx" ON "notifications"("recipient_user_profile_id", "is_read", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_company_id_created_at_idx" ON "notifications"("company_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "approval_requests_company_id_status_created_at_idx" ON "approval_requests"("company_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "approval_requests_entity_type_entity_id_idx" ON "approval_requests"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "companies_code_key" ON "companies"("code");

-- CreateIndex
CREATE INDEX "companies_status_idx" ON "companies"("status");

-- CreateIndex
CREATE INDEX "companies_country_id_idx" ON "companies"("country_id");

-- CreateIndex
CREATE UNIQUE INDEX "company_settings_company_id_key" ON "company_settings"("company_id");

-- CreateIndex
CREATE INDEX "branches_company_id_status_idx" ON "branches"("company_id", "status");

-- CreateIndex
CREATE INDEX "branches_company_id_is_head_office_idx" ON "branches"("company_id", "is_head_office");

-- CreateIndex
CREATE UNIQUE INDEX "branches_company_id_code_key" ON "branches"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "branches_company_id_id_key" ON "branches"("company_id", "id");

-- CreateIndex
CREATE INDEX "departments_company_id_status_idx" ON "departments"("company_id", "status");

-- CreateIndex
CREATE INDEX "departments_company_id_parent_department_id_idx" ON "departments"("company_id", "parent_department_id");

-- CreateIndex
CREATE INDEX "departments_company_id_path_idx" ON "departments"("company_id", "path");

-- CreateIndex
CREATE UNIQUE INDEX "departments_company_id_code_key" ON "departments"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "departments_company_id_id_key" ON "departments"("company_id", "id");

-- CreateIndex
CREATE INDEX "teams_company_id_status_idx" ON "teams"("company_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "teams_company_id_code_key" ON "teams"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "teams_company_id_id_key" ON "teams"("company_id", "id");

-- CreateIndex
CREATE INDEX "team_members_company_id_team_id_status_idx" ON "team_members"("company_id", "team_id", "status");

-- CreateIndex
CREATE INDEX "team_members_company_id_employee_id_status_idx" ON "team_members"("company_id", "employee_id", "status");

-- CreateIndex
CREATE INDEX "employees_company_id_status_idx" ON "employees"("company_id", "status");

-- CreateIndex
CREATE INDEX "employees_company_id_primary_branch_id_idx" ON "employees"("company_id", "primary_branch_id");

-- CreateIndex
CREATE INDEX "employees_company_id_primary_department_id_idx" ON "employees"("company_id", "primary_department_id");

-- CreateIndex
CREATE INDEX "employees_company_id_work_email_idx" ON "employees"("company_id", "work_email");

-- CreateIndex
CREATE INDEX "employees_company_id_reporting_manager_id_idx" ON "employees"("company_id", "reporting_manager_id");

-- CreateIndex
CREATE UNIQUE INDEX "employees_company_id_employee_number_key" ON "employees"("company_id", "employee_number");

-- CreateIndex
CREATE UNIQUE INDEX "employees_company_id_id_key" ON "employees"("company_id", "id");

-- CreateIndex
CREATE INDEX "employee_employment_history_company_id_employee_id_effectiv_idx" ON "employee_employment_history"("company_id", "employee_id", "effective_date" DESC);

-- CreateIndex
CREATE INDEX "employee_branch_assignments_company_id_employee_id_status_idx" ON "employee_branch_assignments"("company_id", "employee_id", "status");

-- CreateIndex
CREATE INDEX "employee_branch_assignments_company_id_branch_id_status_idx" ON "employee_branch_assignments"("company_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "employee_department_assignments_company_id_employee_id_stat_idx" ON "employee_department_assignments"("company_id", "employee_id", "status");

-- CreateIndex
CREATE INDEX "employee_department_assignments_company_id_department_id_st_idx" ON "employee_department_assignments"("company_id", "department_id", "status");

-- CreateIndex
CREATE INDEX "employee_reporting_lines_company_id_employee_id_status_idx" ON "employee_reporting_lines"("company_id", "employee_id", "status");

-- CreateIndex
CREATE INDEX "employee_reporting_lines_company_id_manager_employee_id_sta_idx" ON "employee_reporting_lines"("company_id", "manager_employee_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_auth_user_id_key" ON "user_profiles"("auth_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_email_key" ON "user_profiles"("email");

-- CreateIndex
CREATE INDEX "user_profiles_account_status_idx" ON "user_profiles"("account_status");

-- CreateIndex
CREATE INDEX "employee_user_links_company_id_user_profile_id_is_active_idx" ON "employee_user_links"("company_id", "user_profile_id", "is_active");

-- CreateIndex
CREATE INDEX "employee_user_links_company_id_employee_id_is_active_idx" ON "employee_user_links"("company_id", "employee_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_token_hash_key" ON "user_invitations"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_idempotency_key_key" ON "user_invitations"("idempotency_key");

-- CreateIndex
CREATE INDEX "user_invitations_email_status_idx" ON "user_invitations"("email", "status");

-- CreateIndex
CREATE INDEX "user_invitations_company_id_status_idx" ON "user_invitations"("company_id", "status");

-- CreateIndex
CREATE INDEX "user_invitations_expires_at_idx" ON "user_invitations"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "permission_modules_code_key" ON "permission_modules"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "permissions_module_id_resource_idx" ON "permissions"("module_id", "resource");

-- CreateIndex
CREATE INDEX "roles_scope_type_company_id_is_active_idx" ON "roles"("scope_type", "company_id", "is_active");

-- CreateIndex
CREATE INDEX "role_assignments_user_profile_id_company_id_status_idx" ON "role_assignments"("user_profile_id", "company_id", "status");

-- CreateIndex
CREATE INDEX "role_assignments_company_id_role_id_status_idx" ON "role_assignments"("company_id", "role_id", "status");

-- CreateIndex
CREATE INDEX "role_assignments_effective_from_effective_to_idx" ON "role_assignments"("effective_from", "effective_to");

-- CreateIndex
CREATE INDEX "user_permission_overrides_user_profile_id_company_id_status_idx" ON "user_permission_overrides"("user_profile_id", "company_id", "status");

-- CreateIndex
CREATE INDEX "user_permission_overrides_permission_id_idx" ON "user_permission_overrides"("permission_id");

-- CreateIndex
CREATE INDEX "data_scopes_company_id_scope_type_is_active_idx" ON "data_scopes"("company_id", "scope_type", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "role_assignment_scopes_role_assignment_id_data_scope_id_key" ON "role_assignment_scopes"("role_assignment_id", "data_scope_id");

-- CreateIndex
CREATE INDEX "property_portfolios_company_id_status_idx" ON "property_portfolios"("company_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "property_portfolios_company_id_code_key" ON "property_portfolios"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "property_portfolios_company_id_id_key" ON "property_portfolios"("company_id", "id");

-- CreateIndex
CREATE INDEX "staff_assignments_company_id_employee_id_status_idx" ON "staff_assignments"("company_id", "employee_id", "status");

-- CreateIndex
CREATE INDEX "staff_assignments_company_id_assignment_type_status_idx" ON "staff_assignments"("company_id", "assignment_type", "status");

-- CreateIndex
CREATE INDEX "employee_property_assignments_company_id_employee_id_status_idx" ON "employee_property_assignments"("company_id", "employee_id", "status");

-- CreateIndex
CREATE INDEX "employee_property_assignments_company_id_property_id_status_idx" ON "employee_property_assignments"("company_id", "property_id", "status");

-- CreateIndex
CREATE INDEX "employee_portfolio_assignments_company_id_employee_id_statu_idx" ON "employee_portfolio_assignments"("company_id", "employee_id", "status");

-- CreateIndex
CREATE INDEX "employee_portfolio_assignments_company_id_portfolio_id_stat_idx" ON "employee_portfolio_assignments"("company_id", "portfolio_id", "status");

-- AddForeignKey
ALTER TABLE "cities" ADD CONSTRAINT "cities_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_attachments" ADD CONSTRAINT "file_attachments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_attachments" ADD CONSTRAINT "file_attachments_uploaded_by_user_id_fkey" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_profile_id_fkey" FOREIGN KEY ("actor_user_profile_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_profile_id_fkey" FOREIGN KEY ("recipient_user_profile_id") REFERENCES "user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_timezone_id_fkey" FOREIGN KEY ("timezone_id") REFERENCES "timezones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_logo_attachment_id_fkey" FOREIGN KEY ("logo_attachment_id") REFERENCES "file_attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_settings" ADD CONSTRAINT "company_settings_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_company_id_manager_employee_id_fkey" FOREIGN KEY ("company_id", "manager_employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_company_id_parent_department_id_fkey" FOREIGN KEY ("company_id", "parent_department_id") REFERENCES "departments"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_company_id_branch_id_fkey" FOREIGN KEY ("company_id", "branch_id") REFERENCES "branches"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_company_id_manager_employee_id_fkey" FOREIGN KEY ("company_id", "manager_employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_company_id_leader_employee_id_fkey" FOREIGN KEY ("company_id", "leader_employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_company_id_team_id_fkey" FOREIGN KEY ("company_id", "team_id") REFERENCES "teams"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_photo_attachment_id_fkey" FOREIGN KEY ("photo_attachment_id") REFERENCES "file_attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_company_id_primary_branch_id_fkey" FOREIGN KEY ("company_id", "primary_branch_id") REFERENCES "branches"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_company_id_primary_department_id_fkey" FOREIGN KEY ("company_id", "primary_department_id") REFERENCES "departments"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_company_id_reporting_manager_id_fkey" FOREIGN KEY ("company_id", "reporting_manager_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_employment_history" ADD CONSTRAINT "employee_employment_history_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_employment_history" ADD CONSTRAINT "employee_employment_history_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_employment_history" ADD CONSTRAINT "employee_employment_history_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_branch_assignments" ADD CONSTRAINT "employee_branch_assignments_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_branch_assignments" ADD CONSTRAINT "employee_branch_assignments_company_id_branch_id_fkey" FOREIGN KEY ("company_id", "branch_id") REFERENCES "branches"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_branch_assignments" ADD CONSTRAINT "employee_branch_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_department_assignments" ADD CONSTRAINT "employee_department_assignments_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_department_assignments" ADD CONSTRAINT "employee_department_assignments_company_id_department_id_fkey" FOREIGN KEY ("company_id", "department_id") REFERENCES "departments"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_department_assignments" ADD CONSTRAINT "employee_department_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_reporting_lines" ADD CONSTRAINT "employee_reporting_lines_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_reporting_lines" ADD CONSTRAINT "employee_reporting_lines_company_id_manager_employee_id_fkey" FOREIGN KEY ("company_id", "manager_employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_reporting_lines" ADD CONSTRAINT "employee_reporting_lines_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_avatar_attachment_id_fkey" FOREIGN KEY ("avatar_attachment_id") REFERENCES "file_attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_user_links" ADD CONSTRAINT "employee_user_links_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_user_links" ADD CONSTRAINT "employee_user_links_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_user_links" ADD CONSTRAINT "employee_user_links_user_profile_id_fkey" FOREIGN KEY ("user_profile_id") REFERENCES "user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_user_links" ADD CONSTRAINT "employee_user_links_linked_by_user_id_fkey" FOREIGN KEY ("linked_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_invited_by_user_id_fkey" FOREIGN KEY ("invited_by_user_id") REFERENCES "user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_accepted_user_profile_id_fkey" FOREIGN KEY ("accepted_user_profile_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permissions" ADD CONSTRAINT "permissions_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "permission_modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_granted_by_user_id_fkey" FOREIGN KEY ("granted_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_user_profile_id_fkey" FOREIGN KEY ("user_profile_id") REFERENCES "user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_revoked_by_user_id_fkey" FOREIGN KEY ("revoked_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "user_permission_overrides_user_profile_id_fkey" FOREIGN KEY ("user_profile_id") REFERENCES "user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "user_permission_overrides_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "user_permission_overrides_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "user_permission_overrides_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_scopes" ADD CONSTRAINT "data_scopes_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_scopes" ADD CONSTRAINT "data_scopes_company_id_branch_id_fkey" FOREIGN KEY ("company_id", "branch_id") REFERENCES "branches"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_scopes" ADD CONSTRAINT "data_scopes_company_id_department_id_fkey" FOREIGN KEY ("company_id", "department_id") REFERENCES "departments"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_scopes" ADD CONSTRAINT "data_scopes_company_id_team_id_fkey" FOREIGN KEY ("company_id", "team_id") REFERENCES "teams"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignment_scopes" ADD CONSTRAINT "role_assignment_scopes_role_assignment_id_fkey" FOREIGN KEY ("role_assignment_id") REFERENCES "role_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignment_scopes" ADD CONSTRAINT "role_assignment_scopes_data_scope_id_fkey" FOREIGN KEY ("data_scope_id") REFERENCES "data_scopes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignment_scopes" ADD CONSTRAINT "role_assignment_scopes_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_portfolios" ADD CONSTRAINT "property_portfolios_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_portfolios" ADD CONSTRAINT "property_portfolios_company_id_manager_employee_id_fkey" FOREIGN KEY ("company_id", "manager_employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_company_id_target_branch_id_fkey" FOREIGN KEY ("company_id", "target_branch_id") REFERENCES "branches"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_company_id_target_department_id_fkey" FOREIGN KEY ("company_id", "target_department_id") REFERENCES "departments"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_company_id_target_team_id_fkey" FOREIGN KEY ("company_id", "target_team_id") REFERENCES "teams"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_company_id_target_portfolio_id_fkey" FOREIGN KEY ("company_id", "target_portfolio_id") REFERENCES "property_portfolios"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_property_assignments" ADD CONSTRAINT "employee_property_assignments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_property_assignments" ADD CONSTRAINT "employee_property_assignments_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_property_assignments" ADD CONSTRAINT "employee_property_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_portfolio_assignments" ADD CONSTRAINT "employee_portfolio_assignments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_portfolio_assignments" ADD CONSTRAINT "employee_portfolio_assignments_company_id_employee_id_fkey" FOREIGN KEY ("company_id", "employee_id") REFERENCES "employees"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_portfolio_assignments" ADD CONSTRAINT "employee_portfolio_assignments_company_id_portfolio_id_fkey" FOREIGN KEY ("company_id", "portfolio_id") REFERENCES "property_portfolios"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_portfolio_assignments" ADD CONSTRAINT "employee_portfolio_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =============================================================================
-- Enterprise Constraints, Partial Unique Indexes & Cross-Schema FKs
-- =============================================================================

-- Link public.user_profiles.auth_user_id to Supabase auth.users(id)
ALTER TABLE "public"."user_profiles"
  ADD CONSTRAINT "user_profiles_auth_user_id_fkey"
  FOREIGN KEY ("auth_user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

-- Ensure roles.company_id matches roles.scope_type (NULL iff PLATFORM)
ALTER TABLE "public"."roles"
  ADD CONSTRAINT "roles_scope_company_chk"
  CHECK (
    ("scope_type" = 'PLATFORM' AND "company_id" IS NULL) OR
    ("scope_type" = 'COMPANY'  AND "company_id" IS NOT NULL)
  );

-- Partial unique indexes for roles.code
CREATE UNIQUE INDEX "roles_platform_code_uq"
  ON "public"."roles" ("code")
  WHERE "scope_type" = 'PLATFORM' AND "company_id" IS NULL;

CREATE UNIQUE INDEX "roles_company_code_uq"
  ON "public"."roles" ("company_id", "code")
  WHERE "scope_type" = 'COMPANY' AND "company_id" IS NOT NULL;

-- Partial unique indexes: one active primary branch/department per employee
CREATE UNIQUE INDEX "emp_branch_primary_active_uq"
  ON "public"."employee_branch_assignments" ("employee_id")
  WHERE "is_primary" = true AND "status" = 'ACTIVE';

CREATE UNIQUE INDEX "emp_dept_primary_active_uq"
  ON "public"."employee_department_assignments" ("employee_id")
  WHERE "is_primary" = true AND "status" = 'ACTIVE';

-- Partial unique indexes: prevent duplicate active employee <-> user links
CREATE UNIQUE INDEX "emp_user_link_employee_active_uq"
  ON "public"."employee_user_links" ("employee_id")
  WHERE "is_active" = true;

CREATE UNIQUE INDEX "emp_user_link_company_user_active_uq"
  ON "public"."employee_user_links" ("company_id", "user_profile_id")
  WHERE "is_active" = true;

-- Prevent self-reporting lines
ALTER TABLE "public"."employee_reporting_lines"
  ADD CONSTRAINT "emp_reporting_no_self_chk"
  CHECK ("employee_id" <> "manager_employee_id");

ALTER TABLE "public"."employees"
  ADD CONSTRAINT "employees_no_self_manager_chk"
  CHECK ("reporting_manager_id" IS NULL OR "reporting_manager_id" <> "id");

-- Date range integrity CHECK constraints
ALTER TABLE "public"."employee_branch_assignments"
  ADD CONSTRAINT "emp_branch_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."employee_department_assignments"
  ADD CONSTRAINT "emp_dept_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."employee_reporting_lines"
  ADD CONSTRAINT "emp_reporting_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."team_members"
  ADD CONSTRAINT "team_members_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."role_assignments"
  ADD CONSTRAINT "role_assignments_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."user_permission_overrides"
  ADD CONSTRAINT "user_perm_overrides_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."staff_assignments"
  ADD CONSTRAINT "staff_assignments_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."staff_assignments"
  ADD CONSTRAINT "staff_assignments_weight_chk"
  CHECK ("workload_weight" >= 0 AND "workload_weight" <= 100);

ALTER TABLE "public"."employee_property_assignments"
  ADD CONSTRAINT "emp_prop_assignments_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."employee_portfolio_assignments"
  ADD CONSTRAINT "emp_portfolio_assignments_dates_chk"
  CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from");

ALTER TABLE "public"."company_settings"
  ADD CONSTRAINT "company_settings_fiscal_month_chk"
  CHECK ("fiscal_year_start_month" BETWEEN 1 AND 12),
  ADD CONSTRAINT "company_settings_invite_expiry_chk"
  CHECK ("default_invitation_expiry_hours" BETWEEN 1 AND 720);

-- Data scope structural integrity (no blind polymorphic-only boundary)
ALTER TABLE "public"."data_scopes"
  ADD CONSTRAINT "data_scopes_target_chk"
  CHECK (
    ("scope_type" = 'PLATFORM'            AND "company_id" IS NULL) OR
    ("scope_type" = 'COMPANY'             AND "company_id" IS NOT NULL) OR
    ("scope_type" = 'BRANCH'              AND "company_id" IS NOT NULL AND "branch_id" IS NOT NULL) OR
    ("scope_type" = 'DEPARTMENT'          AND "company_id" IS NOT NULL AND "department_id" IS NOT NULL) OR
    ("scope_type" = 'TEAM'                AND "company_id" IS NOT NULL AND "team_id" IS NOT NULL) OR
    ("scope_type" = 'OWN_RECORDS'         AND "company_id" IS NOT NULL) OR
    ("scope_type" = 'ASSIGNED_RECORDS'    AND "company_id" IS NOT NULL) OR
    ("scope_type" = 'SPECIFIC_PROPERTIES' AND "company_id" IS NOT NULL AND "property_id" IS NOT NULL) OR
    ("scope_type" = 'SPECIFIC_UNITS'      AND "company_id" IS NOT NULL AND "property_id" IS NOT NULL AND "unit_id" IS NOT NULL) OR
    ("scope_type" = 'CUSTOM'              AND "company_id" IS NOT NULL AND "custom_rule" IS NOT NULL)
  );

-- Prevent department self-parenting
ALTER TABLE "public"."departments"
  ADD CONSTRAINT "departments_no_self_parent_chk"
  CHECK ("parent_department_id" IS NULL OR "parent_department_id" <> "id");

-- Fast prefix lookup index for department subtree queries
CREATE INDEX "departments_company_path_prefix_idx"
  ON "public"."departments" ("company_id", "path" text_pattern_ops);

-- Partial index for active role assignments lookup
CREATE INDEX "role_assignments_active_lookup_idx"
  ON "public"."role_assignments" ("user_profile_id", "company_id")
  WHERE "status" = 'ACTIVE';

-- =============================================================================
-- PostgreSQL Table & Key Column Comments
-- =============================================================================
COMMENT ON TABLE "public"."companies" IS 'Independent legal real-estate companies in the multi-company platform. Subscription ownership is separated via subscription_ref.';
COMMENT ON COLUMN "public"."companies"."code" IS 'Immutable globally unique company identifier code.';
COMMENT ON COLUMN "public"."companies"."currency_id" IS 'Default reporting currency; changing does not rewrite historical transactions.';
COMMENT ON COLUMN "public"."companies"."subscription_ref" IS 'External SaaS subscription/account reference kept decoupled from legal identity.';
COMMENT ON TABLE "public"."company_settings" IS 'Per-company operational and security workflow configuration.';
COMMENT ON TABLE "public"."branches" IS 'Physical or virtual offices belonging to exactly one company. Single active head office enforced by trigger unless configured otherwise.';
COMMENT ON TABLE "public"."departments" IS 'Hierarchical departments supporting company-wide or branch-specific structures with materialized path and cycle prevention trigger.';
COMMENT ON TABLE "public"."employees" IS 'HR employment records decoupled from authentication accounts. Never hard-deleted when historical records exist.';
COMMENT ON TABLE "public"."employee_employment_history" IS 'Immutable event ledger capturing hires, transfers, promotions, suspensions, and terminations.';
COMMENT ON TABLE "public"."teams" IS 'Cross-department and cross-branch operational teams within a company.';
COMMENT ON TABLE "public"."team_members" IS 'Effective-dated team memberships.';
COMMENT ON TABLE "public"."user_profiles" IS 'Platform user profiles linked 1:1 to Supabase auth.users. Contains zero passwords or authentication secrets.';
COMMENT ON TABLE "public"."employee_user_links" IS 'Explicit historical link between employees and user accounts within a company.';
COMMENT ON TABLE "public"."user_invitations" IS 'Idempotent user account invitations storing SHA-256 hashed one-time tokens and expiration timestamps.';
COMMENT ON TABLE "public"."roles" IS 'Platform and company-scoped RBAC roles with hierarchy_rank for anti-escalation checks.';
COMMENT ON TABLE "public"."permissions" IS 'Granular centralized permission catalog using module.resource.action naming.';
COMMENT ON TABLE "public"."role_assignments" IS 'Time-bound user-to-role assignments scoped to platform or specific company.';
COMMENT ON TABLE "public"."user_permission_overrides" IS 'Explicit GRANT or DENY overrides per user and company. DENY takes precedence over GRANT and roles.';
COMMENT ON TABLE "public"."data_scopes" IS 'Independent data access boundaries attached to role assignments with structural CHECK constraints.';
COMMENT ON TABLE "public"."role_assignment_scopes" IS 'Binds data scopes to role assignments with explicit descendant inheritance flags.';
COMMENT ON TABLE "public"."property_portfolios" IS 'Logical groupings of properties per company for staff assignment and management.';
COMMENT ON TABLE "public"."employee_property_assignments" IS 'Staff assignments to properties/units. property_id is TEXT pending follow-up FK once public.properties is deployed.';
COMMENT ON TABLE "public"."audit_logs" IS 'Append-only security and business audit ledger protected by BEFORE UPDATE/DELETE trigger.';
COMMENT ON TABLE "public"."approval_requests" IS 'Configurable approval workflow records for employee creation, transfer, termination, and role assignment.';
COMMENT ON TABLE "public"."notifications" IS 'Bilingual (EN/AR) in-app notifications for users and managers.';
COMMENT ON TABLE "public"."file_attachments" IS 'Metadata for files stored in Supabase Storage buckets.';

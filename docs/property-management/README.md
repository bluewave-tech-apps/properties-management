# Property Management Module — Technical Documentation

## 1. Architecture Overview

The **Property Management Module** extends the existing multi-tenant **Properties Management** platform (`TanStack Start` + `React 19` + `Prisma 7.10.1` + `Supabase PostgreSQL 17.6`) using clean layered architecture:

- **Database**: **28 new normalized tables** (bringing `public` schema from `34` → `62` operational tables), **24 new PostgreSQL enums**, extended `ApprovalRequestType` (6 new types), extended `company_settings` (13 typed Property Management policy columns), composite `(company_id, id)` foreign keys, strict CHECK constraints, partial unique indexes, performance indexes, and PostgreSQL table comments.
- **Zero Duplicate Infrastructure**: Reuses `companies`, `company_settings`, `branches`, `departments`, `teams`, `employees`, `user_profiles`, `countries`, `cities`, `currencies`, `timezones`, `file_attachments`, `audit_logs`, `notifications`, `approval_requests`, and the entire RBAC & Data Scopes schema.
- **Ownership Bridge**: Lightweight `owners` + `property_ownerships` tables scoped by `company_id`, designed explicitly for future extension by a standalone Owners & Ownership module.
- **External Module Ports**: `UnitObligationChecker` and `AgreementFinanceHook` in `src/modules/properties/domain/ports.ts` with default DB-backed implementations checking unit `hasActiveExternalObligation` / `legalLock` flags until Rental/Sales/Finance modules are introduced.
- **Server Layer**: Thin `createServerFn` adapters under `src/modules/properties/interface/` enforcing Zod validation, server-side RBAC (`requirePermission`), active company verification (`requireCompanyContext`), transaction-scoped RLS (`withRlsContext` / `withPublicRlsContext`), immutable audit logging, and bilingual EN/AR notifications.
- **Storage**: Extends `src/modules/storage/interface/server-fns.ts` to route private property documents/reports to `property-docs` (private, signed URLs only, 25 MB max) and approved public media to `property-media-public` (supports MP4/WebM up to 100 MB, DOC/DOCX/XLS/XLSX, PDF, PNG/JPEG/WebP/SVG).

## 2. Database Tables (28 New)

| Group | Tables |
| --- | --- |
| Core & Ownership Bridge | `property_types`, `properties`, `owners`, `property_ownerships`, `buildings`, `building_floors`, `units` |
| Unit Transformations | `unit_transformations`, `unit_transformation_items` |
| Classification, Features & Amenities | `property_classifications`, `property_classification_assignments`, `property_feature_definitions`, `property_feature_values`, `amenity_categories`, `amenity_definitions`, `amenity_assignments` |
| Management Agreements | `management_agreements`, `management_agreement_parties`, `management_agreement_scopes`, `management_fee_rules` |
| Documents, Media & Valuations | `property_document_types`, `property_documents`, `property_document_versions`, `property_media_categories`, `property_media`, `property_valuations` |
| Append-Only History | `property_status_history`, `unit_status_history` |

## 3. Migrations & Seed Commands

```bash
# 1. Validate schema & regenerate Prisma 7 Client
pnpm exec prisma validate
pnpm db:generate

# 2. Deploy additive forward migrations (never resets existing data)
pnpm db:deploy

# 3. Run idempotent seed (Org & Staff + Property Management catalogs)
pnpm db:seed

# 4. Run live PostgreSQL 17.6 RLS & trigger integration tests
$env:RUN_DB_TESTS="1"
pnpm test tests/property-management-rls.integration.test.ts
```

### Applied Forward Migrations
- `20261228000000_property_management_schema` — Enums, `company_settings` extensions, 28 tables, constraints, partial indexes, and `COMMENT ON TABLE` docs.
- `20261228000100_property_management_rls_triggers` — `app_user`/`anon` grants, `app_has_branch_access`, `app_has_property_access`, `app_has_building_access`, `app_has_unit_access`, `app_has_agreement_access`, 8 integrity triggers, `ENABLE` + `FORCE ROW LEVEL SECURITY`, and explicit policies.

### Rollback Guidance
Because these migrations are strictly additive and no existing Org & Staff tables were dropped or renamed, rollback in staging/disaster recovery should be performed via PostgreSQL backup restore or by manually dropping the 28 new tables in reverse dependency order followed by dropping the 24 new enums (do **not** run `prisma migrate reset` in production).

## 4. Active Integrity Triggers (8)

1. `property_ownerships_max_100_trg` — Active ownership shares per property cannot exceed `100.00%`.
2. `units_parent_consistency_trg` — Enforces building↔property and floor↔building consistency plus `property_types` rules (`allows_direct_units`, `requires_floors`).
3. `classifications_hierarchy_before_trg` / `classifications_hierarchy_after_trg` — Cycle prevention + materialized `path`/`depth`.
4. `feature_values_type_check_trg` — Enforces target applicability and matching typed value column (`TEXT`/`NUMBER`/`BOOLEAN`/`DATE`).
5. `unit_transformation_items_dag_trg` — Recursive CTE cycle guard prohibiting circular split/merge lineage.
6. `property_valuations_immutable_trg` — Prevents `UPDATE`/`DELETE` once `approval_status = 'APPROVED'` and blocks creator self-approval (`VALUATION_SELF_APPROVAL_DENIED`).
7. `property_status_history_immutable_trg` / `unit_status_history_immutable_trg` — Append-only enforcement (`ERRCODE '42501'`).
8. `management_fee_rules_history_guard_trg` — Prevents mutating/deleting expired past fee rules.

## 5. Seeded Global Catalogs (`company_id IS NULL`)
- **Property Types (8)**: Residential, Commercial, Administrative/Office, Industrial, Land, Compound, Mixed Use, Hospitality.
- **Classifications (9)**: Market Tier (Luxury, Premium, Standard, Economy) & Asset Grade (Grade A, B, C).
- **Feature Definitions (8)**: Finishing Level, Facade Direction, View Type, Furnished, Smart Home Ready, Ceiling Height, Electricity Meters, Handover Date.
- **Amenity Categories (4) & Amenities (14)**: Swimming Pool, Garden, Gym, Kids Area, 24/7 Security, CCTV, Reception, Private Entrance, Parking, Elevator, Accessibility, AC, High-Speed Internet, Backup Generator.
- **Document Types (8)**: Title Deed, Building Permit, Occupancy Certificate, Insurance Policy, Tax Certificate, Floor Plan PDF, Valuation Report, Signed Management Contract.
- **Media Categories (7)**: Exterior, Interior, Floor Plan, Amenities, Aerial/Drone, Virtual Tour, Neighborhood.

## 6. Key API & Screen Inventory

| Route | Server Functions |
| --- | --- |
| `/admin/properties/dashboard` | `getPmDashboardFn` |
| `/admin/properties` | `listPmPropertiesFn` |
| `/admin/properties/new` | `createPmPropertyFn` |
| `/admin/properties/$id` | `getPmPropertyDetailFn`, `reviewPmPropertyFn`, `setPmPropertyPublishFn`, `archivePmPropertyFn`, `assignPropertyOwnershipFn`, `assignClassificationFn`, `assignAmenityFn` |
| `/admin/properties/buildings` | `listBuildingsFn`, `createBuildingFn`, `archiveBuildingFn` |
| `/admin/properties/floors` | `listFloorsFn`, `createFloorFn` |
| `/admin/properties/units` | `listUnitsFn`, `createUnitFn`, `changeUnitStatusFn` |
| `/admin/properties/transformations` | `listUnitTransformationsFn`, `executeUnitTransformationFn`, `reviewUnitTransformationFn` |
| `/admin/properties/owners` | `listOwnersFn`, `createOwnerFn` |
| `/admin/properties/types` | `listPropertyTypesFn`, `upsertPropertyTypeFn` |
| `/admin/properties/classifications` | `listClassificationsFn`, `createClassificationFn` |
| `/admin/properties/features` | `listFeatureDefinitionsFn`, `createFeatureDefinitionFn`, `setFeatureValueFn` |
| `/admin/properties/amenities` | `listAmenitiesFn`, `createAmenityCategoryFn`, `createAmenityDefinitionFn` |
| `/admin/properties/documents` | `listPropertyDocumentsFn`, `createPropertyDocumentFn`, `uploadDocumentVersionFn`, `verifyPropertyDocumentFn`, `reviewPropertyDocumentFn`, `archivePropertyDocumentFn` |
| `/admin/properties/media` | `listPropertyMediaFn`, `createPropertyMediaFn`, `reviewPropertyMediaFn`, `publishPropertyMediaFn` |
| `/admin/properties/valuations` | `listValuationsFn`, `createValuationFn`, `reviewValuationFn` |
| `/admin/properties/agreements` | `listManagementAgreementsFn`, `createManagementAgreementFn`, `addAgreementFeeRuleFn`, `reviewAgreementFn`, `terminateAgreementFn` |
| `/admin/properties/settings` | `getPmSettingsFn`, `updatePmSettingsFn` |
| `/admin/rbac/effective` | `getEffectivePermissionsForUserFn`, `listUserPermissionOverridesFn`, `upsertPermissionOverrideFn`, `revokePermissionOverrideFn` |
| `/admin/rbac/compare` | `compareRolesFn` |
| `/`, `/properties`, `/properties/$id` | `getLandingStatsFn`, `listFeaturedPropertiesFn`, `listPropertiesFn`, `getPropertyFn` (all under `anon` RLS via `withPublicRlsContext`) |

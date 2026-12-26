# Property Management — PostgreSQL RLS Policy Matrix

All `62` operational tables in `public` have `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.

## 1. Runtime Roles & Context Isolation

| Context Helper | Role | Scope |
| --- | --- | --- |
| `withRlsContext(ctx, fn)` | `app_user` (`NOBYPASSRLS`, `NOSUPERUSER`) | Sets transaction-local `app.user_id`, `app.company_id`, `app.is_platform_admin` (`set_config(..., true)`). Safe with PgBouncer/Supavisor pooling. |
| `withPublicRlsContext(fn)` | `anon` | Read-only public listing queries on approved published properties/media only. |

## 2. Helper Functions (`STABLE SECURITY DEFINER`, `SET search_path = public`)

- `app_has_company_access(company_id)` — verifies active membership in `role_assignments` for the active company (or platform admin).
- `app_has_branch_access(company_id, branch_id)` — verifies company access AND matches explicit `BRANCH` `data_scopes` if branch scopes are assigned (or `COMPANY`/`PLATFORM` scope, or company-wide default when no branch restriction is attached).
- `app_has_property_access(company_id, property_id)` — delegates to `app_has_branch_access` using `properties.branch_id`.
- `app_has_building_access(company_id, building_id)` — delegates to `app_has_property_access`.
- `app_has_unit_access(company_id, unit_id)` — delegates to `app_has_property_access`.
- `app_has_agreement_access(company_id, agreement_id)` — delegates to `app_has_branch_access`.

## 3. Policy Summary

| Table Group | `app_user` Access | `anon` Access |
| --- | --- | --- |
| Global+Company Catalogs (`property_types`, `property_classifications`, `property_feature_definitions`, `amenity_categories`, `amenity_definitions`, `property_document_types`, `property_media_categories`) | Read global (`company_id IS NULL`) + own company; Write own company only | `SELECT` global active rows only (for public listing catalogs) |
| `properties` | `app_has_branch_access` (DELETE restricted to platform admin) | `SELECT` only `is_published = true AND lifecycle_status = 'ACTIVE' AND approval_status = 'APPROVED'` |
| `owners` | `app_has_company_access` (DELETE restricted) | **DENIED** |
| `property_ownerships`, `buildings`, `units`, `unit_transformations`, `property_classification_assignments` | `app_has_property_access` | `buildings`/`units` published-parent read only; ownership/transformations **DENIED** |
| `building_floors` | `app_has_building_access` | Published-parent read only |
| `unit_transformation_items` | `app_has_unit_access` (no UPDATE) | **DENIED** |
| `property_feature_values`, `amenity_assignments` | Parent entity (`property`/`building`/`unit`) check | `amenity_assignments` on published properties only |
| `property_documents` | Parent entity (`property`/`building`/`unit`/`agreement`) check (DELETE platform admin) | **DENIED** |
| `property_document_versions` | Parent document check (SELECT + INSERT only — immutable) | **DENIED** |
| `property_media` | Parent entity check | `SELECT` only `is_published = true AND visibility = 'PUBLIC' AND approval_status = 'APPROVED'` |
| `property_valuations` | Parent property/unit check; UPDATE only before `APPROVED` (no DELETE) | **DENIED** |
| `management_agreements`, `parties`, `scopes`, `fee_rules` | `app_has_branch_access` / `app_has_agreement_access` | **DENIED** |
| `property_status_history`, `unit_status_history` | Parent property/unit check (SELECT + INSERT only — append-only trigger) | **DENIED** |

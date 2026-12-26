# Owners & Ownership Module — RBAC-Aware PostgreSQL RLS Architecture

Every company-owned Owners & Ownership table has **both** `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`. Zero permissive (`USING (true)`) policies exist. The `anon` role has **zero** privileges on all 25 Owners & Ownership tables.

## 1. Why Each Table Requires RLS

- `owners`, `owner_contacts`, `owner_addresses`, `owner_communications`, `owner_merge_logs`: protect multi-tenant owner PII and legal relationships.
- `owner_bank_accounts`: contains encrypted IBANs/account numbers — gated separately behind `owners.bank_account.view`.
- `owner_representatives`, `owner_user_links`: control Power of Attorney authority and Owner Portal account linkage.
- `property_ownerships`, `ownership_groups`, `ownership_group_members`, `ownership_disputes`, `ownership_approval_records`: govern legal title, co-owner voting, and disputes.
- `ownership_transfers`, `ownership_transfer_details`: protect atomic legal transfers and before/after ownership history.
- `agreement_versions`, `agreement_distribution_rules`, `agreement_signatures`: protect immutable contract terms and independent cashflow rules.
- `owner_ledger_entries`, `owner_entitlements`, `owner_statements`, `owner_statement_lines`, `owner_payouts`, `owner_payout_allocations`: protect the immutable financial sub-ledger, statements, and payouts.
- `property_documents` (extended for `OWNER`/`TRANSFER`/`JOINT_GROUP`): prevents unauthorized viewing/downloading of IDs, deeds, POAs, bank proofs, and court orders.

## 2. Operation Rules (`SELECT` / `INSERT` / `UPDATE` / `DELETE`)

- **`SELECT`**: Requires `app_has_company_access(company_id)` AND matching RBAC `owners.<resource>.view` permission (or branch/property scope), OR `app_is_linked_owner(company_id, owner_id)` for Owner Portal self-read. Draft statements are hidden from Owner Portal users (`status IN ('APPROVED','FINALIZED','SUPERSEDED')`).
- **`INSERT`**: Requires `app_has_company_access` / `app_has_property_access` AND matching write permission (e.g., `owners.owner.create`, `owners.share.create`, `owners.transfer.create`, `owners.entitlement.calculate`, `owners.payout.create`, `owners.document.upload`).
- **`UPDATE`**: Restricted to workflow permissions (`verify`, `approve`, `execute`, `reverse`, `update`). Immutable tables (`owner_ledger_entries`, `owner_merge_logs`, `owner_communications`, `agreement_signatures`) have **no `UPDATE` grant** and append-only triggers (`ERRCODE '42501'`).
- **`DELETE`**: Blocked for `app_user` on historical/financial/workflow tables (no `DELETE` grant). Only platform admin may delete draft/non-locked records where permitted.

## 3. Company Isolation

All application requests run inside `withRlsContext()` (`src/core/db/rls-context.ts`):
```sql
SET LOCAL ROLE app_user;
SELECT set_config('app.user_id', $userProfileId, true);
SELECT set_config('app.company_id', $verifiedCompanyId, true);
SELECT set_config('app.is_platform_admin', $flag, true);
```
`set_config(..., true)` binds session variables to the **current transaction only**, preventing cross-request context leaks in Supavisor/PgBouncer connection pools. The `activeCompanyId` is always resolved server-side from verified `role_assignments`.

## 4. RBAC Permission Evaluation in PostgreSQL

`public.app_has_permission(p_company_id uuid, p_permission_code text)` (`STABLE SECURITY DEFINER SET search_path = public`):
1. Verifies `user_profiles.account_status = 'ACTIVE'` and not locked.
2. Evaluates `platform_super_admin` bypass.
3. Confirms `p_company_id = app_current_company_id()`.
4. Checks `company_settings.auto_revoke_access_on_termination` against `employee_user_links` + `employees`.
5. Enforces strict precedence: **active `DENY` override > active `GRANT` override > active `role_permissions`**.
6. Never triggers recursive RLS because it runs `SECURITY DEFINER` directly over RBAC catalog tables.

## 5. Owner Portal Isolation

`owner_user_links` maps `user_profiles.id ↔ owners.id`. Helper `public.app_is_linked_owner(company_id, owner_id)` returns `true` only when the authenticated user has an active link to that exact owner in the active company. Portal-only users (`app_is_owner_portal_only`) cannot see any other owner's records, bank accounts, shares, agreements, ledger entries, statements, payouts, or documents.

## 6. Data Scope Enforcement

- **Company**: `app_has_company_access(company_id)`
- **Branch / Property / Building / Unit**: `app_has_branch_access`, `app_has_property_access`, `app_has_building_access`, `app_has_unit_access`
- **Own Records (Owner Portal)**: `app_is_linked_owner(company_id, owner_id)`

## 7. Privileged Backend Operations

- Auth bootstrap (`resolveByAuthUserId`) and migrations run with the `postgres` owner role.
- All authenticated runtime queries strictly drop privileges via `SET LOCAL ROLE app_user` (`NOBYPASSRLS`, `NOSUPERUSER`).
- Supabase Storage signed upload/read URLs use `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server *after* verifying RLS access and logging sensitive document downloads to `audit_logs`.

## 8. Representative SQL Policies

```sql
CREATE POLICY "owners_select_policy" ON "public"."owners"
  FOR SELECT TO app_user USING (
    "public"."app_can_read_owner"("company_id", "id", 'owners.owner.view')
  );

CREATE POLICY "owner_ledger_insert" ON "public"."owner_ledger_entries"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.entitlement.calculate')
      OR "public"."app_has_permission"("company_id", 'owners.payout.execute')
      OR "public"."app_has_permission"("company_id", 'owners.payout.reverse')
    )
  );
```

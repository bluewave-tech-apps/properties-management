# Organization & Staff Management Module — Technical Documentation

## 1. Architecture Overview

The module extends the **Properties Management** TanStack Start platform using strict clean architecture:
- **Frontend**: `TanStack Start` (`React 19`), `TanStack Router` file-based routes under `src/routes/admin/`, `TanStack Query`, `TanStack Table`, `Zustand`, `Tailwind CSS v4`, Radix-based shadcn primitives, `framer-motion`, `sonner`, `react-i18next` (`en` LTR / `ar` RTL with `IBM Plex Sans Arabic`).
- **Server Layer**: Thin `createServerFn` adapters in `src/modules/<name>/interface/server-fns.ts` enforcing Zod validation, server-side RBAC (`requirePermission`), active company verification, and transaction-scoped RLS (`withRlsContext`).
- **Database**: Self-hosted Supabase **PostgreSQL 17.6** + **Prisma 7.10.1** (`@prisma/adapter-pg`). **34 normalized tables**, **26 enums**, composite same-company foreign keys, partial unique indexes, CHECK constraints, and PostgreSQL table/column comments.
- **Identity**: Integrated with Supabase Auth (`auth.users`) via `public.user_profiles.auth_user_id` FK (`ON DELETE CASCADE`). **Zero custom password storage.**

## 2. Module Boundaries

| Module | Path | Responsibility |
| --- | --- | --- |
| `organization` | `src/modules/organization/` | Reference lookups, Companies, Company Settings, Branches, Hierarchical Departments, Org Chart, Teams |
| `employees` | `src/modules/employees/` | Employees, Lifecycle, Employment History, Transfers/Promotions, Branch/Dept Assignments, Approvals |
| `identity` | `src/modules/identity/` | User Profiles, Employee↔User Links, Idempotent Hashed-Token Invitations, Account Status |
| `rbac` | `src/modules/rbac/` | Permission Catalog, Platform/Company Roles, Permissions Matrix, Assignments, Overrides, AuthZ Engine |
| `data-scopes` | `src/modules/data-scopes/` | Scope Definitions, Role Assignment Scopes, Inheritance Evaluator |
| `staff-assignments` | `src/modules/staff-assignments/` | Property Portfolios, Property/Unit/Portfolio Assignments, Date-Conflict Checks, Workload Dashboard |
| `audit` | `src/modules/audit/` | Secret Redaction, Append-Only Audit Log Writer & Viewer |
| `notifications` | `src/modules/audit/interface/server-fns.ts` | Bilingual EN/AR In-App Notifications |
| `storage` | `src/modules/storage/` | Supabase Storage Signed Upload/Read URLs + `file_attachments` Metadata |

## 3. Defense-in-Depth PostgreSQL RLS & Triggers

Runtime queries execute inside `withRlsContext(ctx, fn)` (`src/core/db/rls-context.ts`):
```sql
SET LOCAL ROLE app_user; -- NOBYPASSRLS, NOSUPERUSER
SELECT set_config('app.user_id', $1, true);
SELECT set_config('app.company_id', $2, true);
SELECT set_config('app.is_platform_admin', $3, true);
```

- All 34 new tables have `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.
- Anonymous PostgREST role (`anon`) receives **0 rows** on all protected tables and is blocked from inserting/updating/deleting.
- **PostgreSQL 17 Supabase Compatibility Note**: `GRANT app_user TO CURRENT_USER;` triggers a `supautils` backend crash on PG 17.6. Migration `20261227000100_org_staff_rls_triggers` uses dynamic `EXECUTE format('GRANT app_user TO %I', current_user);` which works reliably.

### Active Database Triggers
1. `audit_logs_immutable_trg` — blocks `UPDATE` and `DELETE` on `audit_logs` (`ERRCODE '42501'`).
2. `companies_immutable_code_trg` — prevents mutating `companies.code` after insert.
3. `branches_single_head_office_trg` — enforces one active head office per company unless `company_settings.allow_multiple_head_offices = true`.
4. `departments_hierarchy_before_trg` / `departments_hierarchy_after_trg` — prevents circular parent-child loops and maintains materialized `path` and `depth`.
5. `role_assignments_company_match_trg` — ensures `role_assignments.company_id` matches `roles.company_id`.
6. `role_assignment_scopes_company_match_trg` — ensures attached data scopes belong to the assignment's company (or are `PLATFORM`).

## 4. RBAC & Data Scope Rules

- **Strict DB RBAC**: Legacy binary `app_metadata.role === 'admin'` check has been removed. All protected routes and server functions verify active DB `role_assignments`.
- **Precedence**: Inactive/suspended/locked user or terminated employee (when `auto_revoke_access_on_termination = true`) → **DENY ALL**. Otherwise: `DENY` override > `GRANT` override > Role permissions.
- **Anti-Escalation**: Non-Super-Admin actors cannot assign roles with a lower `hierarchy_rank` (higher privilege) or grant permissions they do not possess.
- **Cache Invalidation**: Any role, permission matrix, override, scope, status, or employee-termination mutation immediately invalidates `PrismaAuthorizationService` cache.
- **Seeded Catalog**: 10 modules, **79 granular permissions** (`module.resource.action`), **4 Platform role templates**, **16 Company role templates** (cloned per company upon creation).

## 5. Migrations & Seed Commands

```bash
# 1. Generate Prisma 7 Client
pnpm db:generate

# 2. Deploy migrations (non-destructive)
pnpm db:deploy

# 3. Run idempotent seed (safe for repeated runs & production DBs)
pnpm db:seed

# 4. Bootstrap initial Platform Super Admin (creates Supabase Auth user + user_profiles + role_assignment)
SUPABASE_URL=http://127.0.0.1:8014 \
SUPABASE_SERVICE_ROLE_KEY=<KEY> \
DATABASE_URL=<DIRECT_OR_POOL_URL> \
ADMIN_EMAIL=admin@yourdomain.com \
ADMIN_PASSWORD='<12+ char strong password>' \
pnpm auth:bootstrap-admin
```

## 6. Security Checklist

- [x] Zero custom password storage (Supabase Auth only).
- [x] Invitations store SHA-256 `token_hash` only, with expiration and `idempotency_key`.
- [x] Server never trusts client-supplied `company_id` or `user_id` — verified against active DB `role_assignments`.
- [x] `app_user` DB role is `NOBYPASSRLS` and `NOSUPERUSER`.
- [x] `FORCE ROW LEVEL SECURITY` verified on all 34 tables via live PG integration tests.
- [x] Composite `(company_id, id)` foreign keys reject cross-company references at DB engine level.
- [x] `audit_logs` is append-only (trigger-enforced) and redacts passwords, secrets, tokens, API keys, and `tokenHash`.
- [x] Deny-by-default authorization across all server functions.
- [ ] External legacy tables (`properties`, `customers`, `contact_messages`) are pending separate deployment; follow `add-property-fks.sql.md` afterward.

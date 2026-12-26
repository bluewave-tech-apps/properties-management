-- =============================================================================
-- Organization & Staff Management: Non-BYPASSRLS Role, Helper Functions,
-- Integrity Triggers, and Force Row-Level Security Policies
-- =============================================================================

-- 1. Restricted Runtime Database Role (NOBYPASSRLS)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
  END IF;
END
$$;

-- Allow the Prisma connection role (e.g. `postgres`) to assume `app_user` via SET LOCAL ROLE.
-- Note: use dynamic SQL with %I rather than bare CURRENT_USER to avoid a supautils hook crash on PG 17.
DO $$
BEGIN
  EXECUTE format('GRANT app_user TO %I', current_user);
END
$$;
GRANT USAGE ON SCHEMA "public" TO app_user;

-- Reference lookups: read-only for app_user
GRANT SELECT ON TABLE
  "public"."countries",
  "public"."currencies",
  "public"."timezones",
  "public"."cities",
  "public"."permission_modules",
  "public"."permissions"
TO app_user;

-- Audit logs: append-only (SELECT + INSERT only; UPDATE/DELETE also blocked by trigger)
GRANT SELECT, INSERT ON TABLE "public"."audit_logs" TO app_user;

-- Operational tenant & RBAC tables: scoped DML governed by RLS policies
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  "public"."companies",
  "public"."company_settings",
  "public"."branches",
  "public"."departments",
  "public"."teams",
  "public"."team_members",
  "public"."employees",
  "public"."employee_employment_history",
  "public"."employee_branch_assignments",
  "public"."employee_department_assignments",
  "public"."employee_reporting_lines",
  "public"."user_profiles",
  "public"."employee_user_links",
  "public"."user_invitations",
  "public"."roles",
  "public"."role_permissions",
  "public"."role_assignments",
  "public"."user_permission_overrides",
  "public"."data_scopes",
  "public"."role_assignment_scopes",
  "public"."property_portfolios",
  "public"."staff_assignments",
  "public"."employee_property_assignments",
  "public"."employee_portfolio_assignments",
  "public"."approval_requests",
  "public"."notifications",
  "public"."file_attachments"
TO app_user;

-- =============================================================================
-- 2. Security Context Helper Functions (STABLE, SECURITY DEFINER)
-- =============================================================================

CREATE OR REPLACE FUNCTION "public"."app_current_user_profile_id"()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_setting text;
  v_uid uuid;
BEGIN
  v_setting := NULLIF(current_setting('app.user_id', true), '');
  IF v_setting IS NOT NULL THEN
    RETURN v_setting::uuid;
  END IF;

  -- Fallback for PostgREST authenticated sessions using Supabase auth.uid()
  BEGIN
    v_uid := auth.uid();
  EXCEPTION WHEN OTHERS THEN
    v_uid := NULL;
  END;

  IF v_uid IS NOT NULL THEN
    RETURN (SELECT id FROM "public"."user_profiles" WHERE auth_user_id = v_uid LIMIT 1);
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."app_current_company_id"()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.company_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION "public"."app_is_platform_admin"()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(NULLIF(current_setting('app.is_platform_admin', true), '')::boolean, false);
$$;

CREATE OR REPLACE FUNCTION "public"."app_has_company_access"(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_company_id IS NOT NULL
    AND (
      "public"."app_is_platform_admin"()
      OR (
        p_company_id = "public"."app_current_company_id"()
        AND EXISTS (
          SELECT 1
          FROM "public"."role_assignments" ra
          JOIN "public"."user_profiles" up ON up.id = ra.user_profile_id
          WHERE ra.user_profile_id = "public"."app_current_user_profile_id"()
            AND ra.company_id = p_company_id
            AND ra.status = 'ACTIVE'
            AND ra.effective_from <= CURRENT_DATE
            AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
            AND up.account_status = 'ACTIVE'
        )
      )
    );
$$;

-- =============================================================================
-- 3. Integrity & Security Triggers
-- =============================================================================

-- 3.1 Append-only audit_logs trigger
CREATE OR REPLACE FUNCTION "public"."trg_audit_logs_immutable"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only; % operations are prohibited', TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS "audit_logs_immutable_trg" ON "public"."audit_logs";
CREATE TRIGGER "audit_logs_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."audit_logs"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_audit_logs_immutable"();

-- 3.2 Immutable company code after creation
CREATE OR REPLACE FUNCTION "public"."trg_companies_immutable_code"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.code <> OLD.code THEN
    RAISE EXCEPTION 'COMPANY_CODE_IMMUTABLE: Company code cannot be modified after creation'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "companies_immutable_code_trg" ON "public"."companies";
CREATE TRIGGER "companies_immutable_code_trg"
  BEFORE UPDATE OF "code" ON "public"."companies"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_companies_immutable_code"();

-- 3.3 Single active head office per company (unless allowed in company_settings)
CREATE OR REPLACE FUNCTION "public"."trg_branches_single_head_office"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allow_multiple boolean;
  v_existing_count integer;
BEGIN
  IF NEW.is_head_office = true AND NEW.status = 'ACTIVE' THEN
    SELECT COALESCE(allow_multiple_head_offices, false)
      INTO v_allow_multiple
      FROM "public"."company_settings"
      WHERE company_id = NEW.company_id;

    IF NOT COALESCE(v_allow_multiple, false) THEN
      SELECT count(*)
        INTO v_existing_count
        FROM "public"."branches"
        WHERE company_id = NEW.company_id
          AND is_head_office = true
          AND status = 'ACTIVE'
          AND id <> NEW.id;

      IF v_existing_count > 0 THEN
        RAISE EXCEPTION 'HEAD_OFFICE_CONFLICT: Only one active head office is allowed per company'
          USING ERRCODE = '23505';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "branches_single_head_office_trg" ON "public"."branches";
CREATE TRIGGER "branches_single_head_office_trg"
  BEFORE INSERT OR UPDATE OF "is_head_office", "status", "company_id"
  ON "public"."branches"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_branches_single_head_office"();

-- 3.4 Department circular reference prevention + materialized path/depth
CREATE OR REPLACE FUNCTION "public"."trg_departments_hierarchy_before"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent_path text;
  v_parent_depth integer;
  v_cursor uuid;
  v_guard integer := 0;
BEGIN
  IF NEW.parent_department_id IS NULL THEN
    NEW.depth := 0;
    NEW.path := '/' || NEW.id::text || '/';
    RETURN NEW;
  END IF;

  -- Walk upward to reject cycles
  v_cursor := NEW.parent_department_id;
  WHILE v_cursor IS NOT NULL LOOP
    v_guard := v_guard + 1;
    IF v_guard > 64 THEN
      RAISE EXCEPTION 'DEPARTMENT_CIRCULAR_REFERENCE: Hierarchy depth limit exceeded'
        USING ERRCODE = '22023';
    END IF;
    IF v_cursor = NEW.id THEN
      RAISE EXCEPTION 'DEPARTMENT_CIRCULAR_REFERENCE: Circular department hierarchy is not allowed'
        USING ERRCODE = '22023';
    END IF;
    SELECT parent_department_id INTO v_cursor
      FROM "public"."departments"
      WHERE id = v_cursor AND company_id = NEW.company_id;
  END LOOP;

  SELECT path, depth INTO v_parent_path, v_parent_depth
    FROM "public"."departments"
    WHERE id = NEW.parent_department_id AND company_id = NEW.company_id;

  IF v_parent_path IS NULL THEN
    RAISE EXCEPTION 'DEPARTMENT_PARENT_COMPANY_MISMATCH: Parent department must belong to the same company'
      USING ERRCODE = '23503';
  END IF;

  NEW.depth := v_parent_depth + 1;
  NEW.path := v_parent_path || NEW.id::text || '/';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "departments_hierarchy_before_trg" ON "public"."departments";
CREATE TRIGGER "departments_hierarchy_before_trg"
  BEFORE INSERT OR UPDATE OF "parent_department_id" ON "public"."departments"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_departments_hierarchy_before"();

CREATE OR REPLACE FUNCTION "public"."trg_departments_hierarchy_after"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.path IS DISTINCT FROM OLD.path THEN
    UPDATE "public"."departments"
      SET path = NEW.path || substring(path FROM length(OLD.path) + 1),
          depth = depth + (NEW.depth - OLD.depth)
      WHERE company_id = NEW.company_id
        AND path LIKE OLD.path || '%'
        AND id <> NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "departments_hierarchy_after_trg" ON "public"."departments";
CREATE TRIGGER "departments_hierarchy_after_trg"
  AFTER UPDATE OF "path" ON "public"."departments"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_departments_hierarchy_after"();

-- 3.5 role_assignments.company_id must match roles.company_id
CREATE OR REPLACE FUNCTION "public"."trg_role_assignments_company_match"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_company_id uuid;
  v_role_scope "public"."RoleScopeType";
BEGIN
  SELECT company_id, scope_type INTO v_role_company_id, v_role_scope
    FROM "public"."roles"
    WHERE id = NEW.role_id;

  IF v_role_scope IS NULL THEN
    RAISE EXCEPTION 'ROLE_NOT_FOUND: Role does not exist' USING ERRCODE = '23503';
  END IF;

  IF v_role_scope = 'PLATFORM' AND NEW.company_id IS NOT NULL THEN
    RAISE EXCEPTION 'ROLE_COMPANY_MISMATCH: Platform role assignments must have NULL company_id'
      USING ERRCODE = '23514';
  END IF;

  IF v_role_scope = 'COMPANY' AND (NEW.company_id IS NULL OR NEW.company_id <> v_role_company_id) THEN
    RAISE EXCEPTION 'ROLE_COMPANY_MISMATCH: Company role assignment must match role company_id'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "role_assignments_company_match_trg" ON "public"."role_assignments";
CREATE TRIGGER "role_assignments_company_match_trg"
  BEFORE INSERT OR UPDATE OF "role_id", "company_id" ON "public"."role_assignments"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_role_assignments_company_match"();

-- 3.6 role_assignment_scopes must belong to same company (or PLATFORM scope)
CREATE OR REPLACE FUNCTION "public"."trg_role_assignment_scopes_company_match"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assign_company uuid;
  v_scope_company uuid;
  v_scope_type "public"."DataScopeType";
BEGIN
  SELECT company_id INTO v_assign_company FROM "public"."role_assignments" WHERE id = NEW.role_assignment_id;
  SELECT company_id, scope_type INTO v_scope_company, v_scope_type FROM "public"."data_scopes" WHERE id = NEW.data_scope_id;

  IF v_scope_type <> 'PLATFORM' AND (v_assign_company IS NULL OR v_scope_company <> v_assign_company) THEN
    RAISE EXCEPTION 'SCOPE_OUTSIDE_COMPANY: Data scope company must match role assignment company'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "role_assignment_scopes_company_match_trg" ON "public"."role_assignment_scopes";
CREATE TRIGGER "role_assignment_scopes_company_match_trg"
  BEFORE INSERT OR UPDATE OF "role_assignment_id", "data_scope_id" ON "public"."role_assignment_scopes"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_role_assignment_scopes_company_match"();

-- =============================================================================
-- 4. Enable & Force Row-Level Security on All 34 Tables
-- =============================================================================

-- Helper DO block to enable + force RLS on every new table
DO $$
DECLARE
  v_tables text[] := ARRAY[
    'countries', 'currencies', 'timezones', 'cities',
    'file_attachments', 'audit_logs', 'notifications', 'approval_requests',
    'companies', 'company_settings', 'branches', 'departments', 'teams', 'team_members',
    'employees', 'employee_employment_history', 'employee_branch_assignments',
    'employee_department_assignments', 'employee_reporting_lines',
    'user_profiles', 'employee_user_links', 'user_invitations',
    'permission_modules', 'permissions', 'roles', 'role_permissions',
    'role_assignments', 'user_permission_overrides',
    'data_scopes', 'role_assignment_scopes',
    'property_portfolios', 'staff_assignments',
    'employee_property_assignments', 'employee_portfolio_assignments'
  ];
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    EXECUTE format('ALTER TABLE "public".%I ENABLE ROW LEVEL SECURITY;', v_tbl);
    EXECUTE format('ALTER TABLE "public".%I FORCE ROW LEVEL SECURITY;', v_tbl);
  END LOOP;
END
$$;

-- 4.1 Read-only reference lookup tables (app_user & authenticated can SELECT)
DO $$
DECLARE
  v_ref text[] := ARRAY['countries', 'currencies', 'timezones', 'cities', 'permission_modules', 'permissions'];
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_ref LOOP
    EXECUTE format(
      'CREATE POLICY %I ON "public".%I FOR SELECT TO app_user, authenticated USING (true);',
      v_tbl || '_read_policy', v_tbl
    );
  END LOOP;
END
$$;

-- 4.2 Companies table: readable by platform admin or assigned active member
CREATE POLICY "companies_select_policy" ON "public"."companies"
  FOR SELECT TO app_user
  USING ("public"."app_is_platform_admin"() OR "public"."app_has_company_access"(id));

CREATE POLICY "companies_insert_policy" ON "public"."companies"
  FOR INSERT TO app_user
  WITH CHECK ("public"."app_is_platform_admin"());

CREATE POLICY "companies_update_policy" ON "public"."companies"
  FOR UPDATE TO app_user
  USING ("public"."app_is_platform_admin"() OR "public"."app_has_company_access"(id))
  WITH CHECK ("public"."app_is_platform_admin"() OR "public"."app_has_company_access"(id));

CREATE POLICY "companies_delete_policy" ON "public"."companies"
  FOR DELETE TO app_user
  USING ("public"."app_is_platform_admin"());

-- 4.3 Standard company-scoped tables (strictly isolated by company_id)
DO $$
DECLARE
  v_tenant text[] := ARRAY[
    'company_settings', 'branches', 'departments', 'teams', 'team_members',
    'employees', 'employee_employment_history', 'employee_branch_assignments',
    'employee_department_assignments', 'employee_reporting_lines',
    'employee_user_links', 'approval_requests',
    'property_portfolios', 'staff_assignments',
    'employee_property_assignments', 'employee_portfolio_assignments'
  ];
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_tenant LOOP
    EXECUTE format(
      'CREATE POLICY %I ON "public".%I FOR ALL TO app_user '
      'USING ("public"."app_has_company_access"(company_id)) '
      'WITH CHECK ("public"."app_has_company_access"(company_id));',
      v_tbl || '_tenant_policy', v_tbl
    );
  END LOOP;
END
$$;

-- 4.4 Nullable company_id tables (platform admin sees NULL/all; company users see their company)
CREATE POLICY "roles_select_policy" ON "public"."roles"
  FOR SELECT TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR (company_id IS NULL AND scope_type = 'PLATFORM')
    OR "public"."app_has_company_access"(company_id)
  );

CREATE POLICY "roles_write_policy" ON "public"."roles"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

CREATE POLICY "role_permissions_policy" ON "public"."role_permissions"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR EXISTS (
      SELECT 1 FROM "public"."roles" r
      WHERE r.id = role_id
        AND (r.company_id IS NULL OR "public"."app_has_company_access"(r.company_id))
    )
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR EXISTS (
      SELECT 1 FROM "public"."roles" r
      WHERE r.id = role_id
        AND r.company_id IS NOT NULL
        AND "public"."app_has_company_access"(r.company_id)
    )
  );

CREATE POLICY "role_assignments_policy" ON "public"."role_assignments"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR user_profile_id = "public"."app_current_user_profile_id"()
    OR "public"."app_has_company_access"(company_id)
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

CREATE POLICY "user_permission_overrides_policy" ON "public"."user_permission_overrides"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR user_profile_id = "public"."app_current_user_profile_id"()
    OR "public"."app_has_company_access"(company_id)
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

CREATE POLICY "data_scopes_policy" ON "public"."data_scopes"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR (company_id IS NULL AND scope_type = 'PLATFORM')
    OR "public"."app_has_company_access"(company_id)
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

CREATE POLICY "role_assignment_scopes_policy" ON "public"."role_assignment_scopes"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR EXISTS (
      SELECT 1 FROM "public"."role_assignments" ra
      WHERE ra.id = role_assignment_id
        AND (ra.user_profile_id = "public"."app_current_user_profile_id"()
             OR "public"."app_has_company_access"(ra.company_id))
    )
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR EXISTS (
      SELECT 1 FROM "public"."role_assignments" ra
      WHERE ra.id = role_assignment_id
        AND ra.company_id IS NOT NULL
        AND "public"."app_has_company_access"(ra.company_id)
    )
  );

CREATE POLICY "user_profiles_select_policy" ON "public"."user_profiles"
  FOR SELECT TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR id = "public"."app_current_user_profile_id"()
    OR EXISTS (
      SELECT 1 FROM "public"."role_assignments" ra
      WHERE ra.user_profile_id = "public"."user_profiles".id
        AND ra.company_id = "public"."app_current_company_id"()
        AND "public"."app_has_company_access"(ra.company_id)
    )
  );

CREATE POLICY "user_profiles_write_policy" ON "public"."user_profiles"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR id = "public"."app_current_user_profile_id"()
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR id = "public"."app_current_user_profile_id"()
  );

CREATE POLICY "user_invitations_policy" ON "public"."user_invitations"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

CREATE POLICY "notifications_policy" ON "public"."notifications"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR recipient_user_profile_id = "public"."app_current_user_profile_id"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR recipient_user_profile_id = "public"."app_current_user_profile_id"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

CREATE POLICY "file_attachments_policy" ON "public"."file_attachments"
  FOR ALL TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR is_public = true
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  )
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

-- 4.5 Audit logs: insert allowed for active actors; select scoped to platform/company admin
CREATE POLICY "audit_logs_insert_policy" ON "public"."audit_logs"
  FOR INSERT TO app_user
  WITH CHECK (
    "public"."app_is_platform_admin"()
    OR company_id IS NULL
    OR "public"."app_has_company_access"(company_id)
  );

CREATE POLICY "audit_logs_select_policy" ON "public"."audit_logs"
  FOR SELECT TO app_user
  USING (
    "public"."app_is_platform_admin"()
    OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))
  );

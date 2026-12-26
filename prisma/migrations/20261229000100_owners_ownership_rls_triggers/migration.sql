-- =============================================================================
-- Owners & Ownership Management Module:
-- Grants, RBAC-Aware & Owner-Portal RLS Helpers, Integrity/Immutability/SoD Triggers,
-- and Force Row-Level Security Policies (22 new tables + upgraded bridge policies)
-- =============================================================================

-- 1. Least-privilege grants to restricted runtime role `app_user` (NOBYPASSRLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  "public"."owner_entity_types",
  "public"."owner_contacts",
  "public"."owner_addresses",
  "public"."owner_bank_accounts",
  "public"."owner_representatives",
  "public"."owner_user_links",
  "public"."ownership_groups",
  "public"."ownership_group_members",
  "public"."ownership_disputes",
  "public"."ownership_approval_records",
  "public"."agreement_distribution_rules",
  "public"."owner_entitlements",
  "public"."owner_payout_allocations"
TO app_user;

-- Controlled-mutability workflow tables: NO DELETE for app_user
GRANT SELECT, INSERT, UPDATE ON TABLE
  "public"."ownership_transfers",
  "public"."agreement_versions",
  "public"."owner_statements",
  "public"."owner_payouts"
TO app_user;

-- Append-only immutable tables: SELECT + INSERT only
GRANT SELECT, INSERT ON TABLE
  "public"."owner_communications",
  "public"."owner_merge_logs",
  "public"."ownership_transfer_details",
  "public"."agreement_signatures",
  "public"."owner_ledger_entries",
  "public"."owner_statement_lines"
TO app_user;

-- Ensure `anon` has ZERO privileges on all sensitive Owners & Ownership tables
REVOKE ALL ON TABLE
  "public"."owner_entity_types",
  "public"."owners",
  "public"."owner_contacts",
  "public"."owner_addresses",
  "public"."owner_bank_accounts",
  "public"."owner_representatives",
  "public"."owner_user_links",
  "public"."owner_communications",
  "public"."owner_merge_logs",
  "public"."property_ownerships",
  "public"."ownership_groups",
  "public"."ownership_group_members",
  "public"."ownership_disputes",
  "public"."ownership_approval_records",
  "public"."ownership_transfers",
  "public"."ownership_transfer_details",
  "public"."agreement_versions",
  "public"."agreement_distribution_rules",
  "public"."agreement_signatures",
  "public"."owner_ledger_entries",
  "public"."owner_entitlements",
  "public"."owner_statements",
  "public"."owner_statement_lines",
  "public"."owner_payouts",
  "public"."owner_payout_allocations"
FROM anon;

-- 2. RBAC-Aware & Owner-Portal RLS Helper Functions (STABLE, SECURITY DEFINER)

-- 2.1 Evaluates effective RBAC permission for the current user in a company.
--     Precedence: inactive account / terminated employee -> FALSE; DENY > GRANT > ROLE.
--     Platform super admin bypasses inside active company context.
CREATE OR REPLACE FUNCTION "public"."app_has_permission"(p_company_id uuid, p_permission_code text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_is_active boolean;
  v_is_super boolean;
  v_auto_revoke boolean;
  v_emp_revoked boolean := false;
  v_has_deny boolean := false;
  v_has_grant boolean := false;
  v_has_role boolean := false;
BEGIN
  IF p_company_id IS NULL OR p_permission_code IS NULL THEN
    RETURN false;
  END IF;

  v_user_id := "public"."app_current_user_profile_id"();
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT (up.account_status = 'ACTIVE' AND (up.locked_until IS NULL OR up.locked_until <= now()))
    INTO v_is_active
    FROM "public"."user_profiles" up
    WHERE up.id = v_user_id;

  IF NOT COALESCE(v_is_active, false) THEN
    RETURN false;
  END IF;

  -- Platform Super Admin check
  SELECT EXISTS (
    SELECT 1
    FROM "public"."role_assignments" ra
    JOIN "public"."roles" r ON r.id = ra.role_id
    WHERE ra.user_profile_id = v_user_id
      AND ra.status = 'ACTIVE'
      AND r.scope_type = 'PLATFORM'
      AND r.code = 'platform_super_admin'
      AND r.is_active = true
      AND ra.effective_from <= CURRENT_DATE
      AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
  ) INTO v_is_super;

  IF v_is_super THEN
    RETURN true;
  END IF;

  -- Platform admin session flag still requires active company context
  IF "public"."app_is_platform_admin"() THEN
    RETURN true;
  END IF;

  -- Enforce active company isolation
  IF p_company_id <> "public"."app_current_company_id"() THEN
    RETURN false;
  END IF;

  -- Check linked employee termination auto-revocation policy
  SELECT COALESCE(cs.auto_revoke_access_on_termination, true),
         EXISTS (
           SELECT 1
           FROM "public"."employee_user_links" eul
           JOIN "public"."employees" e ON e.company_id = eul.company_id AND e.id = eul.employee_id
           WHERE eul.company_id = p_company_id
             AND eul.user_profile_id = v_user_id
             AND eul.is_active = true
             AND e.status IN ('TERMINATED', 'SUSPENDED', 'ARCHIVED')
         )
    INTO v_auto_revoke, v_emp_revoked
    FROM "public"."company_settings" cs
    WHERE cs.company_id = p_company_id;

  IF COALESCE(v_auto_revoke, true) AND COALESCE(v_emp_revoked, false) THEN
    RETURN false;
  END IF;

  -- Active DENY override ALWAYS wins
  SELECT EXISTS (
    SELECT 1
    FROM "public"."user_permission_overrides" upo
    JOIN "public"."permissions" p ON p.id = upo.permission_id
    WHERE upo.user_profile_id = v_user_id
      AND (upo.company_id = p_company_id OR upo.company_id IS NULL)
      AND upo.status = 'ACTIVE'
      AND upo.effect = 'DENY'
      AND p.code = p_permission_code
      AND p.is_active = true
      AND upo.effective_from <= CURRENT_DATE
      AND (upo.effective_to IS NULL OR upo.effective_to >= CURRENT_DATE)
  ) INTO v_has_deny;

  IF v_has_deny THEN
    RETURN false;
  END IF;

  -- Active GRANT override
  SELECT EXISTS (
    SELECT 1
    FROM "public"."user_permission_overrides" upo
    JOIN "public"."permissions" p ON p.id = upo.permission_id
    WHERE upo.user_profile_id = v_user_id
      AND (upo.company_id = p_company_id OR upo.company_id IS NULL)
      AND upo.status = 'ACTIVE'
      AND upo.effect = 'GRANT'
      AND p.code = p_permission_code
      AND p.is_active = true
      AND upo.effective_from <= CURRENT_DATE
      AND (upo.effective_to IS NULL OR upo.effective_to >= CURRENT_DATE)
  ) INTO v_has_grant;

  IF v_has_grant THEN
    RETURN true;
  END IF;

  -- Inherited role permissions
  SELECT EXISTS (
    SELECT 1
    FROM "public"."role_assignments" ra
    JOIN "public"."roles" r ON r.id = ra.role_id
    JOIN "public"."role_permissions" rp ON rp.role_id = r.id
    JOIN "public"."permissions" p ON p.id = rp.permission_id
    WHERE ra.user_profile_id = v_user_id
      AND (ra.company_id = p_company_id OR r.scope_type = 'PLATFORM')
      AND ra.status = 'ACTIVE'
      AND r.is_active = true
      AND p.is_active = true
      AND p.code = p_permission_code
      AND ra.effective_from <= CURRENT_DATE
      AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
  ) INTO v_has_role;

  RETURN COALESCE(v_has_role, false);
END;
$$;

-- 2.2 Returns whether current user is linked directly to an owner record (Owner Portal isolation)
CREATE OR REPLACE FUNCTION "public"."app_is_linked_owner"(p_company_id uuid, p_owner_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_company_id IS NOT NULL
    AND p_owner_id IS NOT NULL
    AND p_company_id = "public"."app_current_company_id"()
    AND EXISTS (
      SELECT 1
      FROM "public"."owner_user_links" oul
      JOIN "public"."user_profiles" up ON up.id = oul.user_profile_id
      WHERE oul.company_id = p_company_id
        AND oul.owner_id = p_owner_id
        AND oul.user_profile_id = "public"."app_current_user_profile_id"()
        AND oul.is_active = true
        AND up.account_status = 'ACTIVE'
    );
$$;

-- 2.3 Returns whether current user has an OWN_RECORDS-only Owner Portal assignment
CREATE OR REPLACE FUNCTION "public"."app_is_owner_portal_only"(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    NOT "public"."app_is_platform_admin"()
    AND EXISTS (
      SELECT 1
      FROM "public"."role_assignments" ra
      JOIN "public"."roles" r ON r.id = ra.role_id
      WHERE ra.user_profile_id = "public"."app_current_user_profile_id"()
        AND ra.company_id = p_company_id
        AND ra.status = 'ACTIVE'
        AND r.code = 'owner_portal_user'
        AND ra.effective_from <= CURRENT_DATE
        AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
    )
    AND NOT EXISTS (
      SELECT 1
      FROM "public"."role_assignments" ra
      JOIN "public"."roles" r ON r.id = ra.role_id
      WHERE ra.user_profile_id = "public"."app_current_user_profile_id"()
        AND ra.company_id = p_company_id
        AND ra.status = 'ACTIVE'
        AND r.code <> 'owner_portal_user'
        AND ra.effective_from <= CURRENT_DATE
        AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
    );
$$;

-- 2.4 Staff OR Owner-self check for owner records
CREATE OR REPLACE FUNCTION "public"."app_can_read_owner"(p_company_id uuid, p_owner_id uuid, p_perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    "public"."app_has_company_access"(p_company_id)
    AND (
      "public"."app_is_linked_owner"(p_company_id, p_owner_id)
      OR (
        NOT "public"."app_is_owner_portal_only"(p_company_id)
        AND (
          "public"."app_has_permission"(p_company_id, p_perm)
          OR "public"."app_has_permission"(p_company_id, 'properties.owner.view')
        )
      )
    );
$$;

-- 2.5 Check access to ownership group by ID
CREATE OR REPLACE FUNCTION "public"."app_has_ownership_group_access"(p_company_id uuid, p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    "public"."app_is_platform_admin"()
    OR EXISTS (
      SELECT 1
      FROM "public"."ownership_groups" g
      WHERE g.company_id = p_company_id
        AND g.id = p_group_id
        AND "public"."app_has_company_access"(p_company_id)
        AND (
          (
            NOT "public"."app_is_owner_portal_only"(p_company_id)
            AND "public"."app_has_property_access"(g.company_id, g.property_id)
            AND "public"."app_has_permission"(p_company_id, 'owners.joint_group.view')
          )
          OR EXISTS (
            SELECT 1 FROM "public"."ownership_group_members" m
            WHERE m.company_id = g.company_id
              AND m.group_id = g.id
              AND m.is_active = true
              AND "public"."app_is_linked_owner"(m.company_id, m.owner_id)
          )
        )
    );
$$;

-- 2.6 Check access to transfer by ID
CREATE OR REPLACE FUNCTION "public"."app_has_transfer_access"(p_company_id uuid, p_transfer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    "public"."app_is_platform_admin"()
    OR EXISTS (
      SELECT 1
      FROM "public"."ownership_transfers" t
      WHERE t.company_id = p_company_id
        AND t.id = p_transfer_id
        AND "public"."app_has_company_access"(p_company_id)
        AND (
          (
            NOT "public"."app_is_owner_portal_only"(p_company_id)
            AND "public"."app_has_property_access"(t.company_id, t.property_id)
            AND "public"."app_has_permission"(p_company_id, 'owners.transfer.view')
          )
          OR EXISTS (
            SELECT 1 FROM "public"."ownership_transfer_details" td
            WHERE td.company_id = t.company_id
              AND td.transfer_id = t.id
              AND (
                (td.from_owner_id IS NOT NULL AND "public"."app_is_linked_owner"(td.company_id, td.from_owner_id))
                OR "public"."app_is_linked_owner"(td.company_id, td.to_owner_id)
              )
          )
        )
    );
$$;

-- 3. Integrity, Immutability, Cross-Level Guard & Segregation of Duties Triggers

-- 3.1 Comprehensive ownership validation trigger (replaces legacy property_ownerships_max_100_trg)
CREATE OR REPLACE FUNCTION "public"."trg_property_ownerships_max_100"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total numeric(7,2);
  v_bld_prop uuid;
  v_unit_prop uuid;
  v_unit_bld uuid;
  v_enforce_cross boolean;
  v_has_overlap boolean;
  v_conflict_exists boolean;
BEGIN
  -- Immutability guard for already VERIFIED/APPROVED ownership shares
  IF TG_OP = 'UPDATE' AND OLD.verification_status IN ('VERIFIED', 'APPROVED') THEN
    IF NEW.owner_id <> OLD.owner_id
       OR NEW.ownership_percentage <> OLD.ownership_percentage
       OR NEW.right_type <> OLD.right_type
       OR NEW.scope_level <> OLD.scope_level
       OR NEW.property_id <> OLD.property_id
       OR COALESCE(NEW.building_id, '00000000-0000-0000-0000-000000000000'::uuid) <> COALESCE(OLD.building_id, '00000000-0000-0000-0000-000000000000'::uuid)
       OR COALESCE(NEW.unit_id, '00000000-0000-0000-0000-000000000000'::uuid) <> COALESCE(OLD.unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
       OR NEW.effective_from <> OLD.effective_from
    THEN
      RAISE EXCEPTION 'OWNERSHIP_IMMUTABLE: Verified/Approved ownership share % cannot be modified directly; use a transfer or controlled correction.', OLD.id
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Parent hierarchy consistency checks
  IF NEW.building_id IS NOT NULL THEN
    SELECT property_id INTO v_bld_prop
      FROM "public"."buildings"
      WHERE company_id = NEW.company_id AND id = NEW.building_id;
    IF v_bld_prop IS DISTINCT FROM NEW.property_id THEN
      RAISE EXCEPTION 'OWNERSHIP_SCOPE_MISMATCH: Building does not belong to the specified property.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.unit_id IS NOT NULL THEN
    SELECT property_id, building_id INTO v_unit_prop, v_unit_bld
      FROM "public"."units"
      WHERE company_id = NEW.company_id AND id = NEW.unit_id;
    IF v_unit_prop IS DISTINCT FROM NEW.property_id THEN
      RAISE EXCEPTION 'OWNERSHIP_SCOPE_MISMATCH: Unit does not belong to the specified property.'
        USING ERRCODE = '23514';
    END IF;
    IF NEW.building_id IS NOT NULL AND v_unit_bld IS DISTINCT FROM NEW.building_id THEN
      RAISE EXCEPTION 'OWNERSHIP_SCOPE_MISMATCH: Unit does not belong to the specified building.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.is_active = true AND NEW.verification_status <> 'REJECTED' AND NEW.verification_status <> 'ENDED' THEN
    -- Advisory transaction lock per target + right_type to serialize concurrent ownership writes
    PERFORM pg_advisory_xact_lock(
      hashtext(NEW.company_id::text || ':' || NEW.scope_level::text || ':' ||
               COALESCE(NEW.unit_id, NEW.building_id, NEW.property_id)::text || ':' || NEW.right_type::text)
    );

    -- Prevent overlapping duplicate active records for same owner + target + right_type
    SELECT EXISTS (
      SELECT 1 FROM "public"."property_ownerships" po
      WHERE po.company_id = NEW.company_id
        AND po.id <> NEW.id
        AND po.owner_id = NEW.owner_id
        AND po.scope_level = NEW.scope_level
        AND po.property_id = NEW.property_id
        AND po.building_id IS NOT DISTINCT FROM NEW.building_id
        AND po.unit_id IS NOT DISTINCT FROM NEW.unit_id
        AND po.right_type = NEW.right_type
        AND po.is_active = true
        AND po.verification_status NOT IN ('REJECTED', 'ENDED')
        AND (po.effective_to IS NULL OR po.effective_to >= NEW.effective_from)
        AND (NEW.effective_to IS NULL OR NEW.effective_to >= po.effective_from)
    ) INTO v_has_overlap;

    IF v_has_overlap THEN
      RAISE EXCEPTION 'OWNERSHIP_OVERLAP: Overlapping active ownership record exists for this owner, target, and right type.'
        USING ERRCODE = '23505';
    END IF;

    -- Sum <= 100.00% scoped strictly to (scope_level, target, right_type) for overlapping dates
    SELECT COALESCE(SUM(po.ownership_percentage), 0)
      INTO v_total
      FROM "public"."property_ownerships" po
      WHERE po.company_id = NEW.company_id
        AND po.id <> NEW.id
        AND po.scope_level = NEW.scope_level
        AND po.property_id = NEW.property_id
        AND po.building_id IS NOT DISTINCT FROM NEW.building_id
        AND po.unit_id IS NOT DISTINCT FROM NEW.unit_id
        AND po.right_type = NEW.right_type
        AND po.is_active = true
        AND po.verification_status NOT IN ('REJECTED', 'ENDED')
        AND (po.effective_to IS NULL OR po.effective_to >= NEW.effective_from)
        AND (NEW.effective_to IS NULL OR NEW.effective_to >= po.effective_from);

    IF (v_total + NEW.ownership_percentage) > 100.00 THEN
      RAISE EXCEPTION 'OWNERSHIP_EXCEEDS_100: Active % share sum (%.2f%%) exceeds 100.00%% for this %.',
        NEW.right_type, (v_total + NEW.ownership_percentage), NEW.scope_level
        USING ERRCODE = '23514';
    END IF;

    -- Cross-level double-counting guard for LEGAL_OWNERSHIP
    IF NEW.right_type = 'LEGAL_OWNERSHIP' THEN
      SELECT COALESCE(enforce_cross_level_ownership_guard, true)
        INTO v_enforce_cross
        FROM "public"."company_settings"
        WHERE company_id = NEW.company_id;

      IF COALESCE(v_enforce_cross, true) THEN
        IF NEW.scope_level = 'PROPERTY' THEN
          SELECT EXISTS (
            SELECT 1 FROM "public"."property_ownerships" po
            WHERE po.company_id = NEW.company_id
              AND po.property_id = NEW.property_id
              AND po.scope_level IN ('BUILDING', 'UNIT')
              AND po.right_type = 'LEGAL_OWNERSHIP'
              AND po.is_active = true
              AND po.verification_status NOT IN ('REJECTED', 'ENDED')
              AND (po.effective_to IS NULL OR po.effective_to >= NEW.effective_from)
              AND (NEW.effective_to IS NULL OR NEW.effective_to >= po.effective_from)
          ) INTO v_conflict_exists;
        ELSIF NEW.scope_level = 'BUILDING' THEN
          SELECT EXISTS (
            SELECT 1 FROM "public"."property_ownerships" po
            WHERE po.company_id = NEW.company_id
              AND po.property_id = NEW.property_id
              AND po.right_type = 'LEGAL_OWNERSHIP'
              AND po.is_active = true
              AND po.verification_status NOT IN ('REJECTED', 'ENDED')
              AND (
                po.scope_level = 'PROPERTY'
                OR (po.scope_level = 'UNIT' AND po.building_id = NEW.building_id)
              )
              AND (po.effective_to IS NULL OR po.effective_to >= NEW.effective_from)
              AND (NEW.effective_to IS NULL OR NEW.effective_to >= po.effective_from)
          ) INTO v_conflict_exists;
        ELSIF NEW.scope_level = 'UNIT' THEN
          SELECT EXISTS (
            SELECT 1 FROM "public"."property_ownerships" po
            WHERE po.company_id = NEW.company_id
              AND po.property_id = NEW.property_id
              AND po.right_type = 'LEGAL_OWNERSHIP'
              AND po.is_active = true
              AND po.verification_status NOT IN ('REJECTED', 'ENDED')
              AND (
                po.scope_level = 'PROPERTY'
                OR (po.scope_level = 'BUILDING' AND po.building_id = NEW.building_id AND NEW.building_id IS NOT NULL)
              )
              AND (po.effective_to IS NULL OR po.effective_to >= NEW.effective_from)
              AND (NEW.effective_to IS NULL OR NEW.effective_to >= po.effective_from)
          ) INTO v_conflict_exists;
        END IF;

        IF v_conflict_exists THEN
          RAISE EXCEPTION 'CROSS_LEVEL_OWNERSHIP_CONFLICT: Active LEGAL_OWNERSHIP already exists at a parent or child scope level for this asset.'
            USING ERRCODE = '23514';
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "property_ownerships_max_100_trg" ON "public"."property_ownerships";
CREATE TRIGGER "property_ownerships_max_100_trg"
  BEFORE INSERT OR UPDATE ON "public"."property_ownerships"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_property_ownerships_max_100"();

-- 3.2 Append-only triggers (immutable legal & financial logs)
CREATE OR REPLACE FUNCTION "public"."trg_owners_append_only"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; % operations are prohibited.', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS "owner_ledger_entries_immutable_trg" ON "public"."owner_ledger_entries";
CREATE TRIGGER "owner_ledger_entries_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."owner_ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_owners_append_only"();

DROP TRIGGER IF EXISTS "owner_merge_logs_immutable_trg" ON "public"."owner_merge_logs";
CREATE TRIGGER "owner_merge_logs_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."owner_merge_logs"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_owners_append_only"();

DROP TRIGGER IF EXISTS "owner_communications_immutable_trg" ON "public"."owner_communications";
CREATE TRIGGER "owner_communications_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."owner_communications"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_owners_append_only"();

DROP TRIGGER IF EXISTS "agreement_signatures_immutable_trg" ON "public"."agreement_signatures";
CREATE TRIGGER "agreement_signatures_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."agreement_signatures"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_owners_append_only"();

-- 3.3 Agreement version immutability once APPROVED
CREATE OR REPLACE FUNCTION "public"."trg_agreement_versions_immutable"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'APPROVED' THEN
      RAISE EXCEPTION 'AGREEMENT_VERSION_IMMUTABLE: Approved agreement versions cannot be deleted.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'APPROVED' THEN
    RAISE EXCEPTION 'AGREEMENT_VERSION_IMMUTABLE: Approved agreement version v% cannot be modified; create a new version.', OLD.version_no
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "agreement_versions_immutable_trg" ON "public"."agreement_versions";
CREATE TRIGGER "agreement_versions_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."agreement_versions"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_agreement_versions_immutable"();

-- 3.4 Owner statement immutability once FINALIZED (only status -> SUPERSEDED permitted)
CREATE OR REPLACE FUNCTION "public"."trg_owner_statements_immutable"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('FINALIZED', 'SUPERSEDED') THEN
      RAISE EXCEPTION 'STATEMENT_IMMUTABLE: Finalized statements cannot be deleted.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'FINALIZED' THEN
    IF NEW.status <> 'SUPERSEDED'
       OR NEW.opening_balance <> OLD.opening_balance
       OR NEW.closing_balance <> OLD.closing_balance
       OR NEW.collected_total <> OLD.collected_total
       OR NEW.payouts_total <> OLD.payouts_total
    THEN
      RAISE EXCEPTION 'STATEMENT_IMMUTABLE: Finalized statement % cannot be modified; mark SUPERSEDED and generate a new statement.', OLD.statement_number
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "owner_statements_immutable_trg" ON "public"."owner_statements";
CREATE TRIGGER "owner_statements_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."owner_statements"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_owner_statements_immutable"();

-- 3.5 Owner payout immutability + Separation of Duties
CREATE OR REPLACE FUNCTION "public"."trg_owner_payouts_guard"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('APPROVED', 'PROCESSING', 'PAID', 'PARTIALLY_PAID', 'REVERSED') THEN
      RAISE EXCEPTION 'PAYOUT_IMMUTABLE: Approved or completed payouts cannot be deleted.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  -- Segregation of Duties: creator cannot self-approve unless platform admin
  IF NEW.status = 'APPROVED' AND OLD.status <> 'APPROVED' THEN
    IF NEW.created_by_user_id IS NOT NULL
       AND NEW.approved_by_user_id IS NOT NULL
       AND NEW.created_by_user_id = NEW.approved_by_user_id
       AND NOT "public"."app_is_platform_admin"()
    THEN
      RAISE EXCEPTION 'SOD_VIOLATION: Payout creator cannot self-approve payout %.', NEW.payout_number
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Completed payouts cannot be edited except controlled PAID -> REVERSED transition
  IF OLD.status = 'PAID' THEN
    IF NEW.status <> 'REVERSED'
       OR NEW.net_payable_amount <> OLD.net_payable_amount
       OR NEW.paid_amount <> OLD.paid_amount
       OR NEW.owner_id <> OLD.owner_id
    THEN
      RAISE EXCEPTION 'PAYOUT_IMMUTABLE: Paid payout % cannot be altered; use a controlled reversal.', OLD.payout_number
        USING ERRCODE = '42501';
    END IF;
  ELSIF OLD.status = 'REVERSED' THEN
    RAISE EXCEPTION 'PAYOUT_IMMUTABLE: Reversed payout % is permanently locked.', OLD.payout_number
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "owner_payouts_guard_trg" ON "public"."owner_payouts";
CREATE TRIGGER "owner_payouts_guard_trg"
  BEFORE UPDATE OR DELETE ON "public"."owner_payouts"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_owner_payouts_guard"();

-- 3.6 Ownership transfer immutability + Separation of Duties
CREATE OR REPLACE FUNCTION "public"."trg_ownership_transfers_guard"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('EXECUTED', 'FINANCIAL_RECONCILIATION', 'COMPLETED', 'REVERSED') THEN
      RAISE EXCEPTION 'TRANSFER_IMMUTABLE: Executed or completed transfers cannot be deleted.'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.status = 'APPROVED' AND OLD.status <> 'APPROVED' THEN
    IF NEW.created_by_user_id IS NOT NULL
       AND NEW.approved_by_user_id IS NOT NULL
       AND NEW.created_by_user_id = NEW.approved_by_user_id
       AND NOT "public"."app_is_platform_admin"()
    THEN
      RAISE EXCEPTION 'SOD_VIOLATION: Transfer creator cannot self-approve transfer %.', NEW.transfer_number
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF OLD.status = 'COMPLETED' AND NEW.status <> 'REVERSED' THEN
    RAISE EXCEPTION 'TRANSFER_IMMUTABLE: Completed transfer % cannot be modified; use a corrective or reversal transfer.', OLD.transfer_number
      USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'REVERSED' THEN
    RAISE EXCEPTION 'TRANSFER_IMMUTABLE: Reversed transfer % is permanently locked.', OLD.transfer_number
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "ownership_transfers_guard_trg" ON "public"."ownership_transfers";
CREATE TRIGGER "ownership_transfers_guard_trg"
  BEFORE UPDATE OR DELETE ON "public"."ownership_transfers"
  FOR EACH ROW EXECUTE FUNCTION "public"."trg_ownership_transfers_guard"();

-- 4. Enable & Force Row Level Security on all 22 new tables
DO $$
DECLARE
  t text;
  tbls text[] := ARRAY[
    'owner_entity_types',
    'owner_contacts',
    'owner_addresses',
    'owner_bank_accounts',
    'owner_representatives',
    'owner_user_links',
    'owner_communications',
    'owner_merge_logs',
    'ownership_groups',
    'ownership_group_members',
    'ownership_disputes',
    'ownership_approval_records',
    'ownership_transfers',
    'ownership_transfer_details',
    'agreement_versions',
    'agreement_distribution_rules',
    'agreement_signatures',
    'owner_ledger_entries',
    'owner_entitlements',
    'owner_statements',
    'owner_statement_lines',
    'owner_payouts',
    'owner_payout_allocations'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    EXECUTE format('ALTER TABLE "public".%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE "public".%I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END
$$;

-- 5. RLS Policies

-- 5.1 Owner Entity Types (global read + own-company read/write)
CREATE POLICY "owner_entity_types_select" ON "public"."owner_entity_types"
  FOR SELECT TO app_user USING (
    "company_id" IS NULL OR "public"."app_has_company_access"("company_id")
  );
CREATE POLICY "owner_entity_types_write" ON "public"."owner_entity_types"
  FOR ALL TO app_user
  USING ("company_id" IS NOT NULL AND "public"."app_has_permission"("company_id", 'owners.owner.update'))
  WITH CHECK ("company_id" IS NOT NULL AND "public"."app_has_permission"("company_id", 'owners.owner.update'));

-- 5.2 Upgrade `owners` policies (RBAC-aware + Owner Portal self-read)
DROP POLICY IF EXISTS "owners_select_policy" ON "public"."owners";
DROP POLICY IF EXISTS "owners_insert_policy" ON "public"."owners";
DROP POLICY IF EXISTS "owners_update_policy" ON "public"."owners";
DROP POLICY IF EXISTS "owners_delete_policy" ON "public"."owners";

CREATE POLICY "owners_select_policy" ON "public"."owners"
  FOR SELECT TO app_user USING (
    "public"."app_can_read_owner"("company_id", "id", 'owners.owner.view')
  );
CREATE POLICY "owners_insert_policy" ON "public"."owners"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.owner.create') OR "public"."app_has_permission"("company_id", 'properties.owner.manage'))
  );
CREATE POLICY "owners_update_policy" ON "public"."owners"
  FOR UPDATE TO app_user
  USING (
    "public"."app_has_company_access"("company_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.owner.update')
      OR "public"."app_has_permission"("company_id", 'owners.owner.verify')
      OR "public"."app_has_permission"("company_id", 'owners.owner.suspend')
      OR "public"."app_has_permission"("company_id", 'owners.owner.archive')
      OR "public"."app_has_permission"("company_id", 'owners.owner.merge')
      OR "public"."app_has_permission"("company_id", 'properties.owner.manage')
    )
  )
  WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.owner.update')
      OR "public"."app_has_permission"("company_id", 'owners.owner.verify')
      OR "public"."app_has_permission"("company_id", 'owners.owner.suspend')
      OR "public"."app_has_permission"("company_id", 'owners.owner.archive')
      OR "public"."app_has_permission"("company_id", 'owners.owner.merge')
      OR "public"."app_has_permission"("company_id", 'properties.owner.manage')
    )
  );
CREATE POLICY "owners_delete_policy" ON "public"."owners"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

-- 5.3 Owner Contacts, Addresses, Communications, Merge Logs
CREATE POLICY "owner_contacts_select" ON "public"."owner_contacts"
  FOR SELECT TO app_user USING ("public"."app_can_read_owner"("company_id", "owner_id", 'owners.owner.view'));
CREATE POLICY "owner_contacts_write" ON "public"."owner_contacts"
  FOR ALL TO app_user
  USING ("public"."app_has_permission"("company_id", 'owners.owner.update'))
  WITH CHECK ("public"."app_has_permission"("company_id", 'owners.owner.update'));

CREATE POLICY "owner_addresses_select" ON "public"."owner_addresses"
  FOR SELECT TO app_user USING ("public"."app_can_read_owner"("company_id", "owner_id", 'owners.owner.view'));
CREATE POLICY "owner_addresses_write" ON "public"."owner_addresses"
  FOR ALL TO app_user
  USING ("public"."app_has_permission"("company_id", 'owners.owner.update'))
  WITH CHECK ("public"."app_has_permission"("company_id", 'owners.owner.update'));

CREATE POLICY "owner_comms_select" ON "public"."owner_communications"
  FOR SELECT TO app_user USING ("public"."app_can_read_owner"("company_id", "owner_id", 'owners.owner.view'));
CREATE POLICY "owner_comms_insert" ON "public"."owner_communications"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND "public"."app_has_permission"("company_id", 'owners.owner.update')
  );

CREATE POLICY "owner_merge_logs_select" ON "public"."owner_merge_logs"
  FOR SELECT TO app_user USING (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.owner.view') OR "public"."app_has_permission"("company_id", 'audit.log.view'))
  );
CREATE POLICY "owner_merge_logs_insert" ON "public"."owner_merge_logs"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND "public"."app_has_permission"("company_id", 'owners.owner.merge')
  );

-- 5.4 Owner Bank Accounts (extra strict permission gate)
CREATE POLICY "owner_bank_select" ON "public"."owner_bank_accounts"
  FOR SELECT TO app_user USING (
    "public"."app_has_company_access"("company_id")
    AND (
      "public"."app_is_linked_owner"("company_id", "owner_id")
      OR "public"."app_has_permission"("company_id", 'owners.bank_account.view')
    )
  );
CREATE POLICY "owner_bank_insert" ON "public"."owner_bank_accounts"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND "public"."app_has_permission"("company_id", 'owners.bank_account.manage')
  );
CREATE POLICY "owner_bank_update" ON "public"."owner_bank_accounts"
  FOR UPDATE TO app_user
  USING (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.bank_account.manage') OR "public"."app_has_permission"("company_id", 'owners.bank_account.verify'))
  )
  WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.bank_account.manage') OR "public"."app_has_permission"("company_id", 'owners.bank_account.verify'))
  );
CREATE POLICY "owner_bank_delete" ON "public"."owner_bank_accounts"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

-- 5.5 Owner Representatives & User Links
CREATE POLICY "owner_reps_select" ON "public"."owner_representatives"
  FOR SELECT TO app_user USING ("public"."app_can_read_owner"("company_id", "owner_id", 'owners.representative.view'));
CREATE POLICY "owner_reps_write" ON "public"."owner_representatives"
  FOR ALL TO app_user
  USING ("public"."app_has_permission"("company_id", 'owners.representative.manage'))
  WITH CHECK ("public"."app_has_permission"("company_id", 'owners.representative.manage'));

CREATE POLICY "owner_user_links_select" ON "public"."owner_user_links"
  FOR SELECT TO app_user USING (
    "public"."app_is_platform_admin"()
    OR "user_profile_id" = "public"."app_current_user_profile_id"()
    OR (
      "public"."app_has_company_access"("company_id")
      AND ("public"."app_has_permission"("company_id", 'owners.owner.view') OR "public"."app_has_permission"("company_id", 'identity.user.view'))
    )
  );
CREATE POLICY "owner_user_links_write" ON "public"."owner_user_links"
  FOR ALL TO app_user
  USING ("public"."app_has_permission"("company_id", 'owners.owner.update') AND "public"."app_has_permission"("company_id", 'identity.user.link_employee'))
  WITH CHECK ("public"."app_has_permission"("company_id", 'owners.owner.update') AND "public"."app_has_permission"("company_id", 'identity.user.link_employee'));

-- 5.6 Upgrade `property_ownerships` policies (RBAC-aware + branch + Owner Portal)
DROP POLICY IF EXISTS "property_ownerships_select_policy" ON "public"."property_ownerships";
DROP POLICY IF EXISTS "property_ownerships_insert_policy" ON "public"."property_ownerships";
DROP POLICY IF EXISTS "property_ownerships_update_policy" ON "public"."property_ownerships";
DROP POLICY IF EXISTS "property_ownerships_delete_policy" ON "public"."property_ownerships";

CREATE POLICY "property_ownerships_select_policy" ON "public"."property_ownerships"
  FOR SELECT TO app_user USING (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR (
      "public"."app_has_property_access"("company_id", "property_id")
      AND ("public"."app_has_permission"("company_id", 'owners.share.view') OR "public"."app_has_permission"("company_id", 'properties.owner.view'))
    )
  );
CREATE POLICY "property_ownerships_insert_policy" ON "public"."property_ownerships"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_property_access"("company_id", "property_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.share.create')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.execute')
      OR "public"."app_has_permission"("company_id", 'properties.owner.manage')
    )
  );
CREATE POLICY "property_ownerships_update_policy" ON "public"."property_ownerships"
  FOR UPDATE TO app_user
  USING (
    "public"."app_has_property_access"("company_id", "property_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.share.update')
      OR "public"."app_has_permission"("company_id", 'owners.share.verify')
      OR "public"."app_has_permission"("company_id", 'owners.share.approve')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.execute')
      OR "public"."app_has_permission"("company_id", 'properties.owner.manage')
    )
  )
  WITH CHECK (
    "public"."app_has_property_access"("company_id", "property_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.share.update')
      OR "public"."app_has_permission"("company_id", 'owners.share.verify')
      OR "public"."app_has_permission"("company_id", 'owners.share.approve')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.execute')
      OR "public"."app_has_permission"("company_id", 'properties.owner.manage')
    )
  );
CREATE POLICY "property_ownerships_delete_policy" ON "public"."property_ownerships"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

-- 5.7 Joint Ownership Groups, Members, Disputes, Approval Records
CREATE POLICY "ownership_groups_select" ON "public"."ownership_groups"
  FOR SELECT TO app_user USING ("public"."app_has_ownership_group_access"("company_id", "id"));
CREATE POLICY "ownership_groups_insert" ON "public"."ownership_groups"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_property_access"("company_id", "property_id")
    AND "public"."app_has_permission"("company_id", 'owners.joint_group.create')
  );
CREATE POLICY "ownership_groups_update" ON "public"."ownership_groups"
  FOR UPDATE TO app_user
  USING ("public"."app_has_property_access"("company_id", "property_id") AND "public"."app_has_permission"("company_id", 'owners.joint_group.update'))
  WITH CHECK ("public"."app_has_property_access"("company_id", "property_id") AND "public"."app_has_permission"("company_id", 'owners.joint_group.update'));
CREATE POLICY "ownership_groups_delete" ON "public"."ownership_groups"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

CREATE POLICY "ownership_group_members_select" ON "public"."ownership_group_members"
  FOR SELECT TO app_user USING ("public"."app_has_ownership_group_access"("company_id", "group_id"));
CREATE POLICY "ownership_group_members_write" ON "public"."ownership_group_members"
  FOR ALL TO app_user
  USING ("public"."app_has_permission"("company_id", 'owners.joint_group.update'))
  WITH CHECK ("public"."app_has_permission"("company_id", 'owners.joint_group.update'));

CREATE POLICY "ownership_disputes_select" ON "public"."ownership_disputes"
  FOR SELECT TO app_user USING (
    ("raised_by_owner_id" IS NOT NULL AND "public"."app_is_linked_owner"("company_id", "raised_by_owner_id"))
    OR ("public"."app_has_property_access"("company_id", "property_id") AND "public"."app_has_permission"("company_id", 'owners.joint_group.view'))
  );
CREATE POLICY "ownership_disputes_write" ON "public"."ownership_disputes"
  FOR ALL TO app_user
  USING ("public"."app_has_permission"("company_id", 'owners.joint_group.disputes_manage'))
  WITH CHECK ("public"."app_has_permission"("company_id", 'owners.joint_group.disputes_manage'));

CREATE POLICY "ownership_approvals_select" ON "public"."ownership_approval_records"
  FOR SELECT TO app_user USING (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR ("public"."app_has_company_access"("company_id") AND "public"."app_has_permission"("company_id", 'owners.joint_group.view'))
  );
CREATE POLICY "ownership_approvals_write" ON "public"."ownership_approval_records"
  FOR ALL TO app_user
  USING (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR "public"."app_has_permission"("company_id", 'owners.joint_group.approve')
  )
  WITH CHECK (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR "public"."app_has_permission"("company_id", 'owners.joint_group.approve')
  );

-- 5.8 Ownership Transfers & Details
CREATE POLICY "ownership_transfers_select" ON "public"."ownership_transfers"
  FOR SELECT TO app_user USING ("public"."app_has_transfer_access"("company_id", "id"));
CREATE POLICY "ownership_transfers_insert" ON "public"."ownership_transfers"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_property_access"("company_id", "property_id")
    AND "public"."app_has_permission"("company_id", 'owners.transfer.create')
  );
CREATE POLICY "ownership_transfers_update" ON "public"."ownership_transfers"
  FOR UPDATE TO app_user
  USING (
    "public"."app_has_property_access"("company_id", "property_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.transfer.review')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.approve')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.execute')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.reverse')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.create')
    )
  )
  WITH CHECK (
    "public"."app_has_property_access"("company_id", "property_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.transfer.review')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.approve')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.execute')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.reverse')
      OR "public"."app_has_permission"("company_id", 'owners.transfer.create')
    )
  );

CREATE POLICY "ownership_transfer_details_select" ON "public"."ownership_transfer_details"
  FOR SELECT TO app_user USING ("public"."app_has_transfer_access"("company_id", "transfer_id"));
CREATE POLICY "ownership_transfer_details_insert" ON "public"."ownership_transfer_details"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.transfer.create') OR "public"."app_has_permission"("company_id", 'owners.transfer.reverse'))
  );

-- 5.9 Agreement Versions, Distribution Rules & Signatures
CREATE POLICY "agreement_versions_select" ON "public"."agreement_versions"
  FOR SELECT TO app_user USING (
    "public"."app_has_company_access"("company_id")
    AND (
      (
        NOT "public"."app_is_owner_portal_only"("company_id")
        AND "public"."app_has_agreement_access"("company_id", "agreement_id")
        AND ("public"."app_has_permission"("company_id", 'owners.agreement.versions_view') OR "public"."app_has_permission"("company_id", 'owners.agreement.view') OR "public"."app_has_permission"("company_id", 'properties.agreement.view'))
      )
      OR EXISTS (
        SELECT 1 FROM "public"."management_agreement_parties" p
        WHERE p.company_id = agreement_versions.company_id
          AND p.agreement_id = agreement_versions.agreement_id
          AND p.owner_id IS NOT NULL
          AND "public"."app_is_linked_owner"(p.company_id, p.owner_id)
      )
    )
  );
CREATE POLICY "agreement_versions_insert" ON "public"."agreement_versions"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_agreement_access"("company_id", "agreement_id")
    AND ("public"."app_has_permission"("company_id", 'owners.agreement.create') OR "public"."app_has_permission"("company_id", 'owners.agreement.update') OR "public"."app_has_permission"("company_id", 'properties.agreement.create'))
  );
CREATE POLICY "agreement_versions_update" ON "public"."agreement_versions"
  FOR UPDATE TO app_user
  USING (
    "public"."app_has_agreement_access"("company_id", "agreement_id")
    AND ("public"."app_has_permission"("company_id", 'owners.agreement.update') OR "public"."app_has_permission"("company_id", 'owners.agreement.approve'))
  )
  WITH CHECK (
    "public"."app_has_agreement_access"("company_id", "agreement_id")
    AND ("public"."app_has_permission"("company_id", 'owners.agreement.update') OR "public"."app_has_permission"("company_id", 'owners.agreement.approve'))
  );

CREATE POLICY "agreement_dist_rules_select" ON "public"."agreement_distribution_rules"
  FOR SELECT TO app_user USING (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR (
      "public"."app_has_company_access"("company_id")
      AND ("public"."app_has_permission"("company_id", 'owners.agreement.view') OR "public"."app_has_permission"("company_id", 'owners.financial.view'))
    )
  );
CREATE POLICY "agreement_dist_rules_write" ON "public"."agreement_distribution_rules"
  FOR ALL TO app_user
  USING ("public"."app_has_permission"("company_id", 'owners.agreement.update') OR "public"."app_has_permission"("company_id", 'owners.agreement.create'))
  WITH CHECK ("public"."app_has_permission"("company_id", 'owners.agreement.update') OR "public"."app_has_permission"("company_id", 'owners.agreement.create'));

CREATE POLICY "agreement_signatures_select" ON "public"."agreement_signatures"
  FOR SELECT TO app_user USING (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.agreement.view') OR "public"."app_has_permission"("company_id", 'properties.agreement.view'))
  );
CREATE POLICY "agreement_signatures_insert" ON "public"."agreement_signatures"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.agreement.approve') OR "public"."app_has_permission"("company_id", 'owners.agreement.update'))
  );

-- 5.10 Owner Financial Sub-Ledger, Entitlements, Statements & Payouts (strict RBAC + Owner-self isolation)
CREATE POLICY "owner_ledger_select" ON "public"."owner_ledger_entries"
  FOR SELECT TO app_user USING (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR (
      "public"."app_has_company_access"("company_id")
      AND (
        "public"."app_has_permission"("company_id", 'owners.financial.view')
        OR "public"."app_has_permission"("company_id", 'owners.statement.view')
        OR "public"."app_has_permission"("company_id", 'owners.payout.view')
      )
    )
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

CREATE POLICY "owner_entitlements_select" ON "public"."owner_entitlements"
  FOR SELECT TO app_user USING (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR ("public"."app_has_company_access"("company_id") AND "public"."app_has_permission"("company_id", 'owners.entitlement.view'))
  );
CREATE POLICY "owner_entitlements_write" ON "public"."owner_entitlements"
  FOR ALL TO app_user
  USING ("public"."app_has_company_access"("company_id") AND "public"."app_has_permission"("company_id", 'owners.entitlement.calculate'))
  WITH CHECK ("public"."app_has_company_access"("company_id") AND "public"."app_has_permission"("company_id", 'owners.entitlement.calculate'));

CREATE POLICY "owner_statements_select" ON "public"."owner_statements"
  FOR SELECT TO app_user USING (
    ("public"."app_is_linked_owner"("company_id", "owner_id") AND "status" IN ('APPROVED', 'FINALIZED', 'SUPERSEDED'))
    OR ("public"."app_has_company_access"("company_id") AND "public"."app_has_permission"("company_id", 'owners.statement.view'))
  );
CREATE POLICY "owner_statements_insert" ON "public"."owner_statements"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND "public"."app_has_permission"("company_id", 'owners.statement.generate')
  );
CREATE POLICY "owner_statements_update" ON "public"."owner_statements"
  FOR UPDATE TO app_user
  USING (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.statement.generate') OR "public"."app_has_permission"("company_id", 'owners.statement.approve'))
  )
  WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.statement.generate') OR "public"."app_has_permission"("company_id", 'owners.statement.approve'))
  );

CREATE POLICY "owner_statement_lines_select" ON "public"."owner_statement_lines"
  FOR SELECT TO app_user USING (
    EXISTS (
      SELECT 1 FROM "public"."owner_statements" s
      WHERE s.company_id = owner_statement_lines.company_id
        AND s.id = owner_statement_lines.statement_id
    )
  );
CREATE POLICY "owner_statement_lines_insert" ON "public"."owner_statement_lines"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND "public"."app_has_permission"("company_id", 'owners.statement.generate')
  );

CREATE POLICY "owner_payouts_select" ON "public"."owner_payouts"
  FOR SELECT TO app_user USING (
    "public"."app_is_linked_owner"("company_id", "owner_id")
    OR ("public"."app_has_company_access"("company_id") AND "public"."app_has_permission"("company_id", 'owners.payout.view'))
  );
CREATE POLICY "owner_payouts_insert" ON "public"."owner_payouts"
  FOR INSERT TO app_user WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND ("public"."app_has_permission"("company_id", 'owners.payout.create') OR "public"."app_has_permission"("company_id", 'owners.payout.reverse'))
  );
CREATE POLICY "owner_payouts_update" ON "public"."owner_payouts"
  FOR UPDATE TO app_user
  USING (
    "public"."app_has_company_access"("company_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.payout.create')
      OR "public"."app_has_permission"("company_id", 'owners.payout.approve')
      OR "public"."app_has_permission"("company_id", 'owners.payout.execute')
      OR "public"."app_has_permission"("company_id", 'owners.payout.reverse')
    )
  )
  WITH CHECK (
    "public"."app_has_company_access"("company_id")
    AND (
      "public"."app_has_permission"("company_id", 'owners.payout.create')
      OR "public"."app_has_permission"("company_id", 'owners.payout.approve')
      OR "public"."app_has_permission"("company_id", 'owners.payout.execute')
      OR "public"."app_has_permission"("company_id", 'owners.payout.reverse')
    )
  );

CREATE POLICY "owner_payout_alloc_select" ON "public"."owner_payout_allocations"
  FOR SELECT TO app_user USING (
    EXISTS (
      SELECT 1 FROM "public"."owner_payouts" p
      WHERE p.company_id = owner_payout_allocations.company_id
        AND p.id = owner_payout_allocations.payout_id
    )
  );
CREATE POLICY "owner_payout_alloc_write" ON "public"."owner_payout_allocations"
  FOR ALL TO app_user
  USING ("public"."app_has_company_access"("company_id") AND ("public"."app_has_permission"("company_id", 'owners.payout.create') OR "public"."app_has_permission"("company_id", 'owners.payout.execute')))
  WITH CHECK ("public"."app_has_company_access"("company_id") AND ("public"."app_has_permission"("company_id", 'owners.payout.create') OR "public"."app_has_permission"("company_id", 'owners.payout.execute')));

-- 5.11 Upgrade `property_documents` policies to cover OWNER, TRANSFER, JOINT_GROUP targets
DROP POLICY IF EXISTS "property_docs_select_policy" ON "public"."property_documents";
DROP POLICY IF EXISTS "property_docs_insert_policy" ON "public"."property_documents";
DROP POLICY IF EXISTS "property_docs_update_policy" ON "public"."property_documents";

CREATE POLICY "property_docs_select_policy" ON "public"."property_documents"
  FOR SELECT TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
    OR (owner_id IS NOT NULL AND "public"."app_can_read_owner"(company_id, owner_id, 'owners.document.view'))
    OR (ownership_transfer_id IS NOT NULL AND "public"."app_has_transfer_access"(company_id, ownership_transfer_id))
    OR (ownership_group_id IS NOT NULL AND "public"."app_has_ownership_group_access"(company_id, ownership_group_id))
  );

CREATE POLICY "property_docs_insert_policy" ON "public"."property_documents"
  FOR INSERT TO app_user WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
    OR (owner_id IS NOT NULL AND "public"."app_has_permission"(company_id, 'owners.document.upload'))
    OR (ownership_transfer_id IS NOT NULL AND "public"."app_has_permission"(company_id, 'owners.document.upload'))
    OR (ownership_group_id IS NOT NULL AND "public"."app_has_permission"(company_id, 'owners.document.upload'))
  );

CREATE POLICY "property_docs_update_policy" ON "public"."property_documents"
  FOR UPDATE TO app_user
  USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
    OR (
      (owner_id IS NOT NULL OR ownership_transfer_id IS NOT NULL OR ownership_group_id IS NOT NULL)
      AND "public"."app_has_company_access"(company_id)
      AND (
        "public"."app_has_permission"("company_id", 'owners.document.verify')
        OR "public"."app_has_permission"("company_id", 'owners.document.approve')
        OR "public"."app_has_permission"("company_id", 'owners.document.upload')
        OR "public"."app_has_permission"("company_id", 'owners.document.delete')
      )
    )
  )
  WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
    OR (
      (owner_id IS NOT NULL OR ownership_transfer_id IS NOT NULL OR ownership_group_id IS NOT NULL)
      AND "public"."app_has_company_access"(company_id)
      AND (
        "public"."app_has_permission"("company_id", 'owners.document.verify')
        OR "public"."app_has_permission"("company_id", 'owners.document.approve')
        OR "public"."app_has_permission"("company_id", 'owners.document.upload')
        OR "public"."app_has_permission"("company_id", 'owners.document.delete')
      )
    )
  );

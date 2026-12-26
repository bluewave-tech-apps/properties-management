-- =============================================================================
-- Property Management Module: Grants, Branch/Property RLS Helpers,
-- Integrity Triggers & Force Row-Level Security Policies (28 new tables)
-- =============================================================================

-- 1. Grants to restricted runtime role `app_user` (NOBYPASSRLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  "public"."property_types",
  "public"."properties",
  "public"."owners",
  "public"."property_ownerships",
  "public"."buildings",
  "public"."building_floors",
  "public"."units",
  "public"."unit_transformations",
  "public"."unit_transformation_items",
  "public"."property_classifications",
  "public"."property_classification_assignments",
  "public"."property_feature_definitions",
  "public"."property_feature_values",
  "public"."amenity_categories",
  "public"."amenity_definitions",
  "public"."amenity_assignments",
  "public"."property_document_types",
  "public"."property_documents",
  "public"."property_media_categories",
  "public"."property_media",
  "public"."management_agreements",
  "public"."management_agreement_parties",
  "public"."management_agreement_scopes",
  "public"."management_fee_rules"
TO app_user;

-- Immutable/historical tables: SELECT + INSERT (+ UPDATE only on valuations before approval)
GRANT SELECT, INSERT, UPDATE ON TABLE "public"."property_valuations" TO app_user;
GRANT SELECT, INSERT ON TABLE
  "public"."property_document_versions",
  "public"."property_status_history",
  "public"."unit_status_history"
TO app_user;

-- Minimal read-only grants for anonymous public website role (`anon`), strictly filtered by RLS
GRANT SELECT ON TABLE
  "public"."property_types",
  "public"."properties",
  "public"."buildings",
  "public"."building_floors",
  "public"."units",
  "public"."property_classifications",
  "public"."amenity_categories",
  "public"."amenity_definitions",
  "public"."amenity_assignments",
  "public"."property_media_categories",
  "public"."property_media"
TO anon;

-- 2. Branch & Property Scope Helper Functions (STABLE, SECURITY DEFINER)

CREATE OR REPLACE FUNCTION "public"."app_has_branch_access"(p_company_id uuid, p_branch_id uuid)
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
        "public"."app_has_company_access"(p_company_id)
        AND (
          -- Company-wide or Platform scope explicitly granted
          EXISTS (
            SELECT 1
            FROM "public"."role_assignments" ra
            JOIN "public"."role_assignment_scopes" ras ON ras.role_assignment_id = ra.id
            JOIN "public"."data_scopes" ds ON ds.id = ras.data_scope_id
            WHERE ra.user_profile_id = "public"."app_current_user_profile_id"()
              AND ra.company_id = p_company_id
              AND ra.status = 'ACTIVE'
              AND ra.effective_from <= CURRENT_DATE
              AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
              AND ds.is_active = true
              AND ds.scope_type IN ('PLATFORM', 'COMPANY')
          )
          -- Specific branch scope matches target branch
          OR (
            p_branch_id IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM "public"."role_assignments" ra
              JOIN "public"."role_assignment_scopes" ras ON ras.role_assignment_id = ra.id
              JOIN "public"."data_scopes" ds ON ds.id = ras.data_scope_id
              WHERE ra.user_profile_id = "public"."app_current_user_profile_id"()
                AND ra.company_id = p_company_id
                AND ra.status = 'ACTIVE'
                AND ra.effective_from <= CURRENT_DATE
                AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
                AND ds.is_active = true
                AND ds.scope_type = 'BRANCH'
                AND ds.branch_id = p_branch_id
            )
          )
          -- Backwards-compatible default: if user has NO branch-restricted scope rows attached, grant company-wide access
          OR NOT EXISTS (
            SELECT 1
            FROM "public"."role_assignments" ra
            JOIN "public"."role_assignment_scopes" ras ON ras.role_assignment_id = ra.id
            JOIN "public"."data_scopes" ds ON ds.id = ras.data_scope_id
            WHERE ra.user_profile_id = "public"."app_current_user_profile_id"()
              AND ra.company_id = p_company_id
              AND ra.status = 'ACTIVE'
              AND ra.effective_from <= CURRENT_DATE
              AND (ra.effective_to IS NULL OR ra.effective_to >= CURRENT_DATE)
              AND ds.is_active = true
              AND ds.scope_type = 'BRANCH'
          )
        )
      )
    );
$$;

CREATE OR REPLACE FUNCTION "public"."app_has_property_access"(p_company_id uuid, p_property_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_company_id IS NOT NULL
    AND p_property_id IS NOT NULL
    AND (
      "public"."app_is_platform_admin"()
      OR EXISTS (
        SELECT 1
        FROM "public"."properties" p
        WHERE p.company_id = p_company_id
          AND p.id = p_property_id
          AND "public"."app_has_branch_access"(p.company_id, p.branch_id)
      )
    );
$$;

CREATE OR REPLACE FUNCTION "public"."app_has_building_access"(p_company_id uuid, p_building_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_company_id IS NOT NULL
    AND p_building_id IS NOT NULL
    AND (
      "public"."app_is_platform_admin"()
      OR EXISTS (
        SELECT 1
        FROM "public"."buildings" b
        WHERE b.company_id = p_company_id
          AND b.id = p_building_id
          AND "public"."app_has_property_access"(b.company_id, b.property_id)
      )
    );
$$;

CREATE OR REPLACE FUNCTION "public"."app_has_unit_access"(p_company_id uuid, p_unit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_company_id IS NOT NULL
    AND p_unit_id IS NOT NULL
    AND (
      "public"."app_is_platform_admin"()
      OR EXISTS (
        SELECT 1
        FROM "public"."units" u
        WHERE u.company_id = p_company_id
          AND u.id = p_unit_id
          AND "public"."app_has_property_access"(u.company_id, u.property_id)
      )
    );
$$;

CREATE OR REPLACE FUNCTION "public"."app_has_agreement_access"(p_company_id uuid, p_agreement_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_company_id IS NOT NULL
    AND p_agreement_id IS NOT NULL
    AND (
      "public"."app_is_platform_admin"()
      OR EXISTS (
        SELECT 1
        FROM "public"."management_agreements" a
        WHERE a.company_id = p_company_id
          AND a.id = p_agreement_id
          AND "public"."app_has_branch_access"(a.company_id, a.branch_id)
      )
    );
$$;

-- 3. Integrity Triggers (8)

-- 3.1 Active ownership shares per property cannot exceed 100.00%
CREATE OR REPLACE FUNCTION "public"."trg_property_ownerships_max_100"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total numeric(7,2);
BEGIN
  IF NEW.is_active = true THEN
    SELECT COALESCE(SUM(ownership_percentage), 0)
      INTO v_total
      FROM "public"."property_ownerships"
      WHERE company_id = NEW.company_id
        AND property_id = NEW.property_id
        AND is_active = true
        AND id <> NEW.id;

    IF (v_total + NEW.ownership_percentage) > 100.00 THEN
      RAISE EXCEPTION 'OWNERSHIP_EXCEEDS_100: Active ownership percentage sum (%.2f%%) exceeds 100%%',
        (v_total + NEW.ownership_percentage)
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "property_ownerships_max_100_trg" ON "public"."property_ownerships";
CREATE TRIGGER "property_ownerships_max_100_trg"
  BEFORE INSERT OR UPDATE OF "ownership_percentage", "is_active", "property_id"
  ON "public"."property_ownerships"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_property_ownerships_max_100"();

-- 3.2 Unit parent consistency + Property Type structural rules
CREATE OR REPLACE FUNCTION "public"."trg_units_parent_consistency"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bld_prop_id uuid;
  v_flr_bld_id uuid;
  v_allows_direct boolean;
  v_requires_floors boolean;
BEGIN
  SELECT pt.allows_direct_units, pt.requires_floors
    INTO v_allows_direct, v_requires_floors
    FROM "public"."properties" p
    JOIN "public"."property_types" pt ON pt.id = p.property_type_id
    WHERE p.company_id = NEW.company_id AND p.id = NEW.property_id;

  IF NEW.building_id IS NULL THEN
    IF v_allows_direct = false THEN
      RAISE EXCEPTION 'UNIT_REQUIRES_BUILDING: This property type does not allow direct units without a building'
        USING ERRCODE = '23514';
    END IF;
  ELSE
    SELECT property_id INTO v_bld_prop_id
      FROM "public"."buildings"
      WHERE company_id = NEW.company_id AND id = NEW.building_id;

    IF v_bld_prop_id IS NULL OR v_bld_prop_id <> NEW.property_id THEN
      RAISE EXCEPTION 'UNIT_BUILDING_PROPERTY_MISMATCH: Building does not belong to the specified property'
        USING ERRCODE = '23503';
    END IF;

    IF v_requires_floors = true AND NEW.floor_id IS NULL THEN
      RAISE EXCEPTION 'UNIT_REQUIRES_FLOOR: This property type requires a floor for building units'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.floor_id IS NOT NULL THEN
    SELECT building_id INTO v_flr_bld_id
      FROM "public"."building_floors"
      WHERE company_id = NEW.company_id AND id = NEW.floor_id;

    IF v_flr_bld_id IS NULL OR v_flr_bld_id <> NEW.building_id THEN
      RAISE EXCEPTION 'UNIT_FLOOR_BUILDING_MISMATCH: Floor does not belong to the specified building'
        USING ERRCODE = '23503';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "units_parent_consistency_trg" ON "public"."units";
CREATE TRIGGER "units_parent_consistency_trg"
  BEFORE INSERT OR UPDATE OF "property_id", "building_id", "floor_id"
  ON "public"."units"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_units_parent_consistency"();

-- 3.3 Property classifications hierarchy cycle guard + materialized path/depth
CREATE OR REPLACE FUNCTION "public"."trg_classifications_hierarchy_before"()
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
  IF NEW.parent_id IS NULL THEN
    NEW.depth := 0;
    NEW.path := '/' || NEW.id::text || '/';
    RETURN NEW;
  END IF;

  v_cursor := NEW.parent_id;
  WHILE v_cursor IS NOT NULL LOOP
    v_guard := v_guard + 1;
    IF v_guard > 32 THEN
      RAISE EXCEPTION 'CLASSIFICATION_CIRCULAR_REFERENCE: Hierarchy depth limit exceeded'
        USING ERRCODE = '22023';
    END IF;
    IF v_cursor = NEW.id THEN
      RAISE EXCEPTION 'CLASSIFICATION_CIRCULAR_REFERENCE: Circular classification hierarchy is prohibited'
        USING ERRCODE = '22023';
    END IF;
    SELECT parent_id INTO v_cursor
      FROM "public"."property_classifications"
      WHERE id = v_cursor;
  END LOOP;

  SELECT path, depth INTO v_parent_path, v_parent_depth
    FROM "public"."property_classifications"
    WHERE id = NEW.parent_id;

  IF v_parent_path IS NULL THEN
    RAISE EXCEPTION 'CLASSIFICATION_PARENT_NOT_FOUND: Parent classification does not exist'
      USING ERRCODE = '23503';
  END IF;

  NEW.depth := v_parent_depth + 1;
  NEW.path := v_parent_path || NEW.id::text || '/';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "classifications_hierarchy_before_trg" ON "public"."property_classifications";
CREATE TRIGGER "classifications_hierarchy_before_trg"
  BEFORE INSERT OR UPDATE OF "parent_id" ON "public"."property_classifications"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_classifications_hierarchy_before"();

CREATE OR REPLACE FUNCTION "public"."trg_classifications_hierarchy_after"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.path IS DISTINCT FROM OLD.path THEN
    UPDATE "public"."property_classifications"
      SET path = NEW.path || substring(path FROM length(OLD.path) + 1),
          depth = depth + (NEW.depth - OLD.depth)
      WHERE path LIKE OLD.path || '%'
        AND id <> NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "classifications_hierarchy_after_trg" ON "public"."property_classifications";
CREATE TRIGGER "classifications_hierarchy_after_trg"
  AFTER UPDATE OF "path" ON "public"."property_classifications"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_classifications_hierarchy_after"();

-- 3.4 Property feature values must match configured data_type and target
CREATE OR REPLACE FUNCTION "public"."trg_feature_values_type_check"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_data_type "public"."FeatureDataType";
  v_targets "public"."EntityTargetType"[];
BEGIN
  SELECT data_type, applicable_targets
    INTO v_data_type, v_targets
    FROM "public"."property_feature_definitions"
    WHERE id = NEW.feature_definition_id;

  IF v_data_type IS NULL THEN
    RAISE EXCEPTION 'FEATURE_DEF_NOT_FOUND: Feature definition does not exist' USING ERRCODE = '23503';
  END IF;

  IF NOT (NEW.target_type = ANY(v_targets)) THEN
    RAISE EXCEPTION 'FEATURE_TARGET_NOT_ALLOWED: Feature is not applicable to target type %', NEW.target_type
      USING ERRCODE = '23514';
  END IF;

  IF (v_data_type = 'TEXT' AND NEW.value_text IS NULL)
     OR (v_data_type = 'NUMBER' AND NEW.value_number IS NULL)
     OR (v_data_type = 'BOOLEAN' AND NEW.value_boolean IS NULL)
     OR (v_data_type = 'DATE' AND NEW.value_date IS NULL) THEN
    RAISE EXCEPTION 'FEATURE_VALUE_TYPE_MISMATCH: Expected non-null value for data type %', v_data_type
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "feature_values_type_check_trg" ON "public"."property_feature_values";
CREATE TRIGGER "feature_values_type_check_trg"
  BEFORE INSERT OR UPDATE ON "public"."property_feature_values"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_feature_values_type_check"();

-- 3.5 Unit transformation DAG circular reference prevention
CREATE OR REPLACE FUNCTION "public"."trg_unit_transformation_items_dag"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_cycle boolean;
BEGIN
  IF NEW.item_role = 'RESULT' THEN
    -- Check if any SOURCE of this transformation is already reachable as a descendant of NEW.unit_id
    WITH RECURSIVE descendants(unit_id) AS (
      SELECT ti_res.unit_id
      FROM "public"."unit_transformation_items" ti_src
      JOIN "public"."unit_transformation_items" ti_res
        ON ti_res.transformation_id = ti_src.transformation_id
       AND ti_res.item_role = 'RESULT'
      WHERE ti_src.unit_id = NEW.unit_id
        AND ti_src.item_role = 'SOURCE'
      UNION
      SELECT ti_res.unit_id
      FROM descendants d
      JOIN "public"."unit_transformation_items" ti_src
        ON ti_src.unit_id = d.unit_id
       AND ti_src.item_role = 'SOURCE'
      JOIN "public"."unit_transformation_items" ti_res
        ON ti_res.transformation_id = ti_src.transformation_id
       AND ti_res.item_role = 'RESULT'
    )
    SELECT EXISTS (
      SELECT 1
      FROM "public"."unit_transformation_items" cur_src
      WHERE cur_src.transformation_id = NEW.transformation_id
        AND cur_src.item_role = 'SOURCE'
        AND (cur_src.unit_id = NEW.unit_id OR cur_src.unit_id IN (SELECT unit_id FROM descendants))
    ) INTO v_has_cycle;

    IF v_has_cycle THEN
      RAISE EXCEPTION 'TRANSFORMATION_CYCLE_DETECTED: Circular unit transformation lineage is prohibited'
        USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "unit_transformation_items_dag_trg" ON "public"."unit_transformation_items";
CREATE TRIGGER "unit_transformation_items_dag_trg"
  BEFORE INSERT OR UPDATE ON "public"."unit_transformation_items"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_unit_transformation_items_dag"();

-- 3.6 Property valuations: immutable after APPROVED + creator != approver SoD
CREATE OR REPLACE FUNCTION "public"."trg_property_valuations_immutable"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.approval_status = 'APPROVED' THEN
      RAISE EXCEPTION 'VALUATION_IMMUTABLE: Approved valuations cannot be deleted'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.approval_status = 'APPROVED' THEN
    RAISE EXCEPTION 'VALUATION_IMMUTABLE: Approved valuations are immutable; create a correction linked via previous_valuation_id'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.approval_status = 'APPROVED'
     AND NEW.created_by_user_id IS NOT NULL
     AND NEW.approved_by_user_id IS NOT NULL
     AND NEW.created_by_user_id = NEW.approved_by_user_id
     AND NOT "public"."app_is_platform_admin"() THEN
    RAISE EXCEPTION 'VALUATION_SELF_APPROVAL_DENIED: Valuation creator cannot approve their own valuation'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "property_valuations_immutable_trg" ON "public"."property_valuations";
CREATE TRIGGER "property_valuations_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."property_valuations"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_property_valuations_immutable"();

-- 3.7 Append-only status history tables
CREATE OR REPLACE FUNCTION "public"."trg_status_history_immutable"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; % operations are prohibited', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS "property_status_history_immutable_trg" ON "public"."property_status_history";
CREATE TRIGGER "property_status_history_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."property_status_history"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_status_history_immutable"();

DROP TRIGGER IF EXISTS "unit_status_history_immutable_trg" ON "public"."unit_status_history";
CREATE TRIGGER "unit_status_history_immutable_trg"
  BEFORE UPDATE OR DELETE ON "public"."unit_status_history"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_status_history_immutable"();

-- 3.8 Management fee rules: prevent rewriting historical expired rules
CREATE OR REPLACE FUNCTION "public"."trg_management_fee_rules_history_guard"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.effective_to IS NOT NULL AND OLD.effective_to < CURRENT_DATE THEN
    RAISE EXCEPTION 'FEE_RULE_HISTORICAL_IMMUTABLE: Past fee rules cannot be modified or deleted; add a new effective-dated rule'
      USING ERRCODE = '42501';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS "management_fee_rules_history_guard_trg" ON "public"."management_fee_rules";
CREATE TRIGGER "management_fee_rules_history_guard_trg"
  BEFORE UPDATE OR DELETE ON "public"."management_fee_rules"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."trg_management_fee_rules_history_guard"();

-- 4. Enable & Force Row-Level Security on All 28 New Tables
DO $$
DECLARE
  v_tables text[] := ARRAY[
    'property_types', 'properties', 'owners', 'property_ownerships',
    'buildings', 'building_floors', 'units',
    'unit_transformations', 'unit_transformation_items',
    'property_classifications', 'property_classification_assignments',
    'property_feature_definitions', 'property_feature_values',
    'amenity_categories', 'amenity_definitions', 'amenity_assignments',
    'management_agreements', 'management_agreement_parties',
    'management_agreement_scopes', 'management_fee_rules',
    'property_document_types', 'property_documents', 'property_document_versions',
    'property_media_categories', 'property_media',
    'property_valuations',
    'property_status_history', 'unit_status_history'
  ];
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    EXECUTE format('ALTER TABLE "public".%I ENABLE ROW LEVEL SECURITY;', v_tbl);
    EXECUTE format('ALTER TABLE "public".%I FORCE ROW LEVEL SECURITY;', v_tbl);
  END LOOP;
END
$$;

-- 5. Policies

-- 5.1 Global + Company Catalog Tables (7)
DO $$
DECLARE
  v_cats text[] := ARRAY[
    'property_types', 'property_classifications', 'property_feature_definitions',
    'amenity_categories', 'amenity_definitions',
    'property_document_types', 'property_media_categories'
  ];
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_cats LOOP
    EXECUTE format(
      'CREATE POLICY %I ON "public".%I FOR SELECT TO app_user '
      'USING ("public"."app_is_platform_admin"() OR company_id IS NULL OR "public"."app_has_company_access"(company_id));',
      v_tbl || '_select_policy', v_tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON "public".%I FOR INSERT TO app_user '
      'WITH CHECK ("public"."app_is_platform_admin"() OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id)));',
      v_tbl || '_insert_policy', v_tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON "public".%I FOR UPDATE TO app_user '
      'USING ("public"."app_is_platform_admin"() OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id))) '
      'WITH CHECK ("public"."app_is_platform_admin"() OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id)));',
      v_tbl || '_update_policy', v_tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON "public".%I FOR DELETE TO app_user '
      'USING ("public"."app_is_platform_admin"() OR (company_id IS NOT NULL AND "public"."app_has_company_access"(company_id)));',
      v_tbl || '_delete_policy', v_tbl
    );
  END LOOP;
END
$$;

-- Public anon read policies for active global catalogs shown on public site
CREATE POLICY "property_types_anon_read" ON "public"."property_types"
  FOR SELECT TO anon USING (company_id IS NULL AND is_active = true);
CREATE POLICY "property_classifications_anon_read" ON "public"."property_classifications"
  FOR SELECT TO anon USING (company_id IS NULL AND is_active = true);
CREATE POLICY "amenity_categories_anon_read" ON "public"."amenity_categories"
  FOR SELECT TO anon USING (company_id IS NULL AND is_active = true);
CREATE POLICY "amenity_definitions_anon_read" ON "public"."amenity_definitions"
  FOR SELECT TO anon USING (company_id IS NULL AND is_active = true);
CREATE POLICY "property_media_categories_anon_read" ON "public"."property_media_categories"
  FOR SELECT TO anon USING (company_id IS NULL AND is_active = true);

-- 5.2 Properties (company + branch RLS; anon sees approved published active only)
CREATE POLICY "properties_select_policy" ON "public"."properties"
  FOR SELECT TO app_user
  USING ("public"."app_has_branch_access"(company_id, branch_id));

CREATE POLICY "properties_insert_policy" ON "public"."properties"
  FOR INSERT TO app_user
  WITH CHECK ("public"."app_has_branch_access"(company_id, branch_id));

CREATE POLICY "properties_update_policy" ON "public"."properties"
  FOR UPDATE TO app_user
  USING ("public"."app_has_branch_access"(company_id, branch_id))
  WITH CHECK ("public"."app_has_branch_access"(company_id, branch_id));

CREATE POLICY "properties_delete_policy" ON "public"."properties"
  FOR DELETE TO app_user
  USING ("public"."app_is_platform_admin"());

CREATE POLICY "properties_anon_read" ON "public"."properties"
  FOR SELECT TO anon
  USING (is_published = true AND lifecycle_status = 'ACTIVE' AND approval_status = 'APPROVED');

-- 5.3 Owners (company-scoped) & Property Ownerships (property branch-scoped)
CREATE POLICY "owners_select_policy" ON "public"."owners"
  FOR SELECT TO app_user USING ("public"."app_has_company_access"(company_id));
CREATE POLICY "owners_insert_policy" ON "public"."owners"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_company_access"(company_id));
CREATE POLICY "owners_update_policy" ON "public"."owners"
  FOR UPDATE TO app_user
  USING ("public"."app_has_company_access"(company_id))
  WITH CHECK ("public"."app_has_company_access"(company_id));
CREATE POLICY "owners_delete_policy" ON "public"."owners"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

CREATE POLICY "property_ownerships_select_policy" ON "public"."property_ownerships"
  FOR SELECT TO app_user USING ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "property_ownerships_insert_policy" ON "public"."property_ownerships"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "property_ownerships_update_policy" ON "public"."property_ownerships"
  FOR UPDATE TO app_user
  USING ("public"."app_has_property_access"(company_id, property_id))
  WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "property_ownerships_delete_policy" ON "public"."property_ownerships"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

-- 5.4 Buildings, Floors, Units, Transformations, Classification Assignments
CREATE POLICY "buildings_select_policy" ON "public"."buildings"
  FOR SELECT TO app_user USING ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "buildings_insert_policy" ON "public"."buildings"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "buildings_update_policy" ON "public"."buildings"
  FOR UPDATE TO app_user
  USING ("public"."app_has_property_access"(company_id, property_id))
  WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "buildings_delete_policy" ON "public"."buildings"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());
CREATE POLICY "buildings_anon_read" ON "public"."buildings"
  FOR SELECT TO anon USING (
    EXISTS (
      SELECT 1 FROM "public"."properties" p
      WHERE p.id = buildings.property_id AND p.is_published = true AND p.lifecycle_status = 'ACTIVE' AND p.approval_status = 'APPROVED'
    )
  );

CREATE POLICY "building_floors_select_policy" ON "public"."building_floors"
  FOR SELECT TO app_user USING ("public"."app_has_building_access"(company_id, building_id));
CREATE POLICY "building_floors_insert_policy" ON "public"."building_floors"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_building_access"(company_id, building_id));
CREATE POLICY "building_floors_update_policy" ON "public"."building_floors"
  FOR UPDATE TO app_user
  USING ("public"."app_has_building_access"(company_id, building_id))
  WITH CHECK ("public"."app_has_building_access"(company_id, building_id));
CREATE POLICY "building_floors_delete_policy" ON "public"."building_floors"
  FOR DELETE TO app_user USING ("public"."app_has_building_access"(company_id, building_id));
CREATE POLICY "building_floors_anon_read" ON "public"."building_floors"
  FOR SELECT TO anon USING (
    EXISTS (
      SELECT 1 FROM "public"."buildings" b
      JOIN "public"."properties" p ON p.id = b.property_id
      WHERE b.id = building_floors.building_id AND p.is_published = true AND p.lifecycle_status = 'ACTIVE' AND p.approval_status = 'APPROVED'
    )
  );

CREATE POLICY "units_select_policy" ON "public"."units"
  FOR SELECT TO app_user USING ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "units_insert_policy" ON "public"."units"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "units_update_policy" ON "public"."units"
  FOR UPDATE TO app_user
  USING ("public"."app_has_property_access"(company_id, property_id))
  WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "units_delete_policy" ON "public"."units"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());
CREATE POLICY "units_anon_read" ON "public"."units"
  FOR SELECT TO anon USING (
    is_published = true AND is_active = true AND operational_status = 'ACTIVE'
    AND EXISTS (
      SELECT 1 FROM "public"."properties" p
      WHERE p.id = units.property_id AND p.is_published = true AND p.lifecycle_status = 'ACTIVE' AND p.approval_status = 'APPROVED'
    )
  );

CREATE POLICY "unit_transformations_select_policy" ON "public"."unit_transformations"
  FOR SELECT TO app_user USING ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "unit_transformations_insert_policy" ON "public"."unit_transformations"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "unit_transformations_update_policy" ON "public"."unit_transformations"
  FOR UPDATE TO app_user
  USING ("public"."app_has_property_access"(company_id, property_id))
  WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "unit_transformations_delete_policy" ON "public"."unit_transformations"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

CREATE POLICY "unit_transformation_items_select_policy" ON "public"."unit_transformation_items"
  FOR SELECT TO app_user USING ("public"."app_has_unit_access"(company_id, unit_id));
CREATE POLICY "unit_transformation_items_insert_policy" ON "public"."unit_transformation_items"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_unit_access"(company_id, unit_id));
CREATE POLICY "unit_transformation_items_delete_policy" ON "public"."unit_transformation_items"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

CREATE POLICY "property_class_assign_select_policy" ON "public"."property_classification_assignments"
  FOR SELECT TO app_user USING ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "property_class_assign_insert_policy" ON "public"."property_classification_assignments"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "property_class_assign_update_policy" ON "public"."property_classification_assignments"
  FOR UPDATE TO app_user
  USING ("public"."app_has_property_access"(company_id, property_id))
  WITH CHECK ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "property_class_assign_delete_policy" ON "public"."property_classification_assignments"
  FOR DELETE TO app_user USING ("public"."app_has_property_access"(company_id, property_id));

-- 5.5 Feature Values & Amenity Assignments (parent-entity scoped)
CREATE POLICY "feature_values_select_policy" ON "public"."property_feature_values"
  FOR SELECT TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "feature_values_insert_policy" ON "public"."property_feature_values"
  FOR INSERT TO app_user WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "feature_values_update_policy" ON "public"."property_feature_values"
  FOR UPDATE TO app_user
  USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  )
  WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "feature_values_delete_policy" ON "public"."property_feature_values"
  FOR DELETE TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );

CREATE POLICY "amenity_assign_select_policy" ON "public"."amenity_assignments"
  FOR SELECT TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "amenity_assign_insert_policy" ON "public"."amenity_assignments"
  FOR INSERT TO app_user WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "amenity_assign_delete_policy" ON "public"."amenity_assignments"
  FOR DELETE TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "amenity_assign_anon_read" ON "public"."amenity_assignments"
  FOR SELECT TO anon USING (
    property_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM "public"."properties" p
      WHERE p.id = amenity_assignments.property_id AND p.is_published = true AND p.lifecycle_status = 'ACTIVE' AND p.approval_status = 'APPROVED'
    )
  );

-- 5.6 Management Agreements, Parties, Scopes, Fee Rules (branch-scoped)
CREATE POLICY "mgmt_agreements_select_policy" ON "public"."management_agreements"
  FOR SELECT TO app_user USING ("public"."app_has_branch_access"(company_id, branch_id));
CREATE POLICY "mgmt_agreements_insert_policy" ON "public"."management_agreements"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_branch_access"(company_id, branch_id));
CREATE POLICY "mgmt_agreements_update_policy" ON "public"."management_agreements"
  FOR UPDATE TO app_user
  USING ("public"."app_has_branch_access"(company_id, branch_id))
  WITH CHECK ("public"."app_has_branch_access"(company_id, branch_id));
CREATE POLICY "mgmt_agreements_delete_policy" ON "public"."management_agreements"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

CREATE POLICY "mgmt_agr_parties_policy" ON "public"."management_agreement_parties"
  FOR ALL TO app_user
  USING ("public"."app_has_agreement_access"(company_id, agreement_id))
  WITH CHECK ("public"."app_has_agreement_access"(company_id, agreement_id));

CREATE POLICY "mgmt_agr_scopes_policy" ON "public"."management_agreement_scopes"
  FOR ALL TO app_user
  USING ("public"."app_has_agreement_access"(company_id, agreement_id))
  WITH CHECK ("public"."app_has_agreement_access"(company_id, agreement_id));

CREATE POLICY "mgmt_fee_rules_select_policy" ON "public"."management_fee_rules"
  FOR SELECT TO app_user USING ("public"."app_has_agreement_access"(company_id, agreement_id));
CREATE POLICY "mgmt_fee_rules_insert_policy" ON "public"."management_fee_rules"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_agreement_access"(company_id, agreement_id));
CREATE POLICY "mgmt_fee_rules_update_policy" ON "public"."management_fee_rules"
  FOR UPDATE TO app_user
  USING ("public"."app_has_agreement_access"(company_id, agreement_id))
  WITH CHECK ("public"."app_has_agreement_access"(company_id, agreement_id));
CREATE POLICY "mgmt_fee_rules_delete_policy" ON "public"."management_fee_rules"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

-- 5.7 Documents & Versions (never readable by anon)
CREATE POLICY "property_docs_select_policy" ON "public"."property_documents"
  FOR SELECT TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
  );
CREATE POLICY "property_docs_insert_policy" ON "public"."property_documents"
  FOR INSERT TO app_user WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
  );
CREATE POLICY "property_docs_update_policy" ON "public"."property_documents"
  FOR UPDATE TO app_user
  USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
  )
  WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    OR (agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(company_id, agreement_id))
  );
CREATE POLICY "property_docs_delete_policy" ON "public"."property_documents"
  FOR DELETE TO app_user USING ("public"."app_is_platform_admin"());

CREATE POLICY "property_doc_versions_select_policy" ON "public"."property_document_versions"
  FOR SELECT TO app_user USING (
    EXISTS (
      SELECT 1 FROM "public"."property_documents" d
      WHERE d.company_id = property_document_versions.company_id AND d.id = property_document_versions.document_id
        AND (
          (d.property_id IS NOT NULL AND "public"."app_has_property_access"(d.company_id, d.property_id))
          OR (d.building_id IS NOT NULL AND "public"."app_has_building_access"(d.company_id, d.building_id))
          OR (d.unit_id IS NOT NULL AND "public"."app_has_unit_access"(d.company_id, d.unit_id))
          OR (d.agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(d.company_id, d.agreement_id))
        )
    )
  );
CREATE POLICY "property_doc_versions_insert_policy" ON "public"."property_document_versions"
  FOR INSERT TO app_user WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."property_documents" d
      WHERE d.company_id = property_document_versions.company_id AND d.id = property_document_versions.document_id
        AND (
          (d.property_id IS NOT NULL AND "public"."app_has_property_access"(d.company_id, d.property_id))
          OR (d.building_id IS NOT NULL AND "public"."app_has_building_access"(d.company_id, d.building_id))
          OR (d.unit_id IS NOT NULL AND "public"."app_has_unit_access"(d.company_id, d.unit_id))
          OR (d.agreement_id IS NOT NULL AND "public"."app_has_agreement_access"(d.company_id, d.agreement_id))
        )
    )
  );

-- 5.8 Media (parent-scoped; anon sees approved published PUBLIC only)
CREATE POLICY "property_media_select_policy" ON "public"."property_media"
  FOR SELECT TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "property_media_insert_policy" ON "public"."property_media"
  FOR INSERT TO app_user WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "property_media_update_policy" ON "public"."property_media"
  FOR UPDATE TO app_user
  USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  )
  WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "property_media_delete_policy" ON "public"."property_media"
  FOR DELETE TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (building_id IS NOT NULL AND "public"."app_has_building_access"(company_id, building_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "property_media_anon_read" ON "public"."property_media"
  FOR SELECT TO anon USING (
    is_published = true AND visibility = 'PUBLIC' AND approval_status = 'APPROVED'
    AND (
      (property_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM "public"."properties" p
        WHERE p.id = property_media.property_id AND p.is_published = true AND p.lifecycle_status = 'ACTIVE' AND p.approval_status = 'APPROVED'
      ))
      OR (unit_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM "public"."units" u
        JOIN "public"."properties" p ON p.id = u.property_id
        WHERE u.id = property_media.unit_id AND u.is_published = true AND p.is_published = true AND p.lifecycle_status = 'ACTIVE' AND p.approval_status = 'APPROVED'
      ))
    )
  );

-- 5.9 Valuations (immutable after approval; never readable by anon)
CREATE POLICY "property_valuations_select_policy" ON "public"."property_valuations"
  FOR SELECT TO app_user USING (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "property_valuations_insert_policy" ON "public"."property_valuations"
  FOR INSERT TO app_user WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );
CREATE POLICY "property_valuations_update_policy" ON "public"."property_valuations"
  FOR UPDATE TO app_user
  USING (
    approval_status <> 'APPROVED'
    AND (
      (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
      OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
    )
  )
  WITH CHECK (
    (property_id IS NOT NULL AND "public"."app_has_property_access"(company_id, property_id))
    OR (unit_id IS NOT NULL AND "public"."app_has_unit_access"(company_id, unit_id))
  );

-- 5.10 Status History Tables (append-only)
CREATE POLICY "property_status_history_select_policy" ON "public"."property_status_history"
  FOR SELECT TO app_user USING ("public"."app_has_property_access"(company_id, property_id));
CREATE POLICY "property_status_history_insert_policy" ON "public"."property_status_history"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_property_access"(company_id, property_id));

CREATE POLICY "unit_status_history_select_policy" ON "public"."unit_status_history"
  FOR SELECT TO app_user USING ("public"."app_has_unit_access"(company_id, unit_id));
CREATE POLICY "unit_status_history_insert_policy" ON "public"."unit_status_history"
  FOR INSERT TO app_user WITH CHECK ("public"."app_has_unit_access"(company_id, unit_id));

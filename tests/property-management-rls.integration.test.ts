// @vitest-environment node
import 'dotenv/config'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import pg from 'pg'

const RUN = process.env.RUN_DB_TESTS === '1'
const describeDb = RUN ? describe : describe.skip

/**
 * Live PostgreSQL 17.6 Integration, Trigger, Branch-Scoped RLS & Security Tests
 * for the Property Management Module.
 * Run with: $env:RUN_DB_TESTS="1"; pnpm test tests/property-management-rls.integration.test.ts
 * All test data is created inside a transaction and rolled back cleanly.
 */
describeDb('Property Management RLS, Triggers & Integrity', () => {
  let client: pg.Client

  beforeAll(async () => {
    const url = process.env.DIRECT_URL || process.env.DATABASE_URL
    if (!url) throw new Error('DATABASE_URL required')
    client = new pg.Client({ connectionString: url })
    await client.connect()
  })

  afterAll(async () => {
    await client?.end()
  })

  async function expectTxError(name: string, sql: string, params: unknown[], pattern: RegExp) {
    await client.query(`SAVEPOINT ${name}`)
    try {
      await client.query(sql, params)
      throw new Error(`Expected query to fail matching ${pattern}`)
    } catch (err) {
      expect(err instanceof Error ? err.message : String(err)).toMatch(pattern)
      await client.query(`ROLLBACK TO SAVEPOINT ${name}`)
    } finally {
      await client.query(`RELEASE SAVEPOINT ${name}`).catch(() => undefined)
    }
  }

  it('verifies all 85 operational tables exist with ENABLE + FORCE ROW LEVEL SECURITY', async () => {
    const res = await client.query(`
      SELECT relname, relrowsecurity, relforcerowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND relkind = 'r' AND relname <> '_prisma_migrations'
      ORDER BY relname
    `)
    expect(res.rows.length).toBe(85)
    for (const r of res.rows) {
      expect(r.relrowsecurity).toBe(true)
      expect(r.relforcerowsecurity).toBe(true)
    }
  })

  it('verifies integrity triggers, cross-company FKs, branch RLS, and anon public visibility', async () => {
    await client.query('BEGIN')
    try {
      const country = (await client.query(`SELECT id FROM countries WHERE iso2 = 'SA' LIMIT 1`)).rows[0].id
      const currency = (await client.query(`SELECT id FROM currencies WHERE code = 'SAR' LIMIT 1`)).rows[0].id
      const tz = (await client.query(`SELECT id FROM timezones WHERE iana_name = 'Asia/Riyadh' LIMIT 1`)).rows[0].id
      const officeType = (await client.query(`SELECT id FROM property_types WHERE code = 'administrative' AND company_id IS NULL`)).rows[0].id
      const landType = (await client.query(`SELECT id FROM property_types WHERE code = 'land' AND company_id IS NULL`)).rows[0].id
      const resType = (await client.query(`SELECT id FROM property_types WHERE code = 'residential' AND company_id IS NULL`)).rows[0].id
      const numFeat = (await client.query(`SELECT id FROM property_feature_definitions WHERE code = 'ceiling_height' AND company_id IS NULL`)).rows[0].id

      const compA = (await client.query(
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('PM_A', 'PM Co A', 'شركة أ', $1, $2, $3, 'ACTIVE', now()) RETURNING id`,
        [country, currency, tz],
      )).rows[0].id
      const compB = (await client.query(
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('PM_B', 'PM Co B', 'شركة ب', $1, $2, $3, 'ACTIVE', now()) RETURNING id`,
        [country, currency, tz],
      )).rows[0].id

      const brA1 = (await client.query(
        `INSERT INTO branches (company_id, code, name_en, name_ar, branch_type, is_head_office, country_id, status, updated_at)
         VALUES ($1, 'HQ', 'Branch A1', 'فرع أ1', 'HEAD_OFFICE', true, $2, 'ACTIVE', now()) RETURNING id`,
        [compA, country],
      )).rows[0].id
      const brA2 = (await client.query(
        `INSERT INTO branches (company_id, code, name_en, name_ar, branch_type, is_head_office, country_id, status, updated_at)
         VALUES ($1, 'BR2', 'Branch A2', 'فرع أ2', 'SALES', false, $2, 'ACTIVE', now()) RETURNING id`,
        [compA, country],
      )).rows[0].id
      const brB1 = (await client.query(
        `INSERT INTO branches (company_id, code, name_en, name_ar, branch_type, is_head_office, country_id, status, updated_at)
         VALUES ($1, 'HQ', 'Branch B1', 'فرع ب1', 'HEAD_OFFICE', true, $2, 'ACTIVE', now()) RETURNING id`,
        [compB, country],
      )).rows[0].id

      // Users
      const auth1 = '11111111-1111-1111-1111-111111111111'
      const auth2 = '22222222-2222-2222-2222-222222222222'
      await client.query(`INSERT INTO auth.users (id, email, aud, role) VALUES ($1, 'pm-u1@test.com', 'authenticated', 'authenticated'), ($2, 'pm-u2@test.com', 'authenticated', 'authenticated')`, [auth1, auth2])
      const u1 = (await client.query(`INSERT INTO user_profiles (auth_user_id, email, display_name, account_status, updated_at) VALUES ($1, 'pm-u1@test.com', 'User 1', 'ACTIVE', now()) RETURNING id`, [auth1])).rows[0].id
      const u2 = (await client.query(`INSERT INTO user_profiles (auth_user_id, email, display_name, account_status, updated_at) VALUES ($1, 'pm-u2@test.com', 'User 2', 'ACTIVE', now()) RETURNING id`, [auth2])).rows[0].id

      // Properties: pubA1 (published, active, approved in brA1), draftA2 (draft in brA2), propB1 (in compB)
      const propA1 = (await client.query(
        `INSERT INTO properties (company_id, branch_id, property_type_id, code, name_en, name_ar, country_id, lifecycle_status, approval_status, is_published, created_by_user_id)
         VALUES ($1, $2, $3, 'PRP-0001', 'Tower A1', 'برج أ1', $4, 'ACTIVE', 'APPROVED', true, $5) RETURNING id`,
        [compA, brA1, officeType, country, u1],
      )).rows[0].id
      const propA2 = (await client.query(
        `INSERT INTO properties (company_id, branch_id, property_type_id, code, name_en, name_ar, country_id, lifecycle_status, approval_status, is_published, created_by_user_id)
         VALUES ($1, $2, $3, 'PRP-0002', 'Draft Villa A2', 'فيلا أ2', $4, 'DRAFT', 'DRAFT', false, $5) RETURNING id`,
        [compA, brA2, resType, country, u1],
      )).rows[0].id
      const propLand = (await client.query(
        `INSERT INTO properties (company_id, branch_id, property_type_id, code, name_en, name_ar, country_id, lifecycle_status, approval_status, is_published)
         VALUES ($1, $2, $3, 'PRP-0003', 'Land Plot', 'أرض', $4, 'ACTIVE', 'APPROVED', false) RETURNING id`,
        [compA, brA1, landType, country],
      )).rows[0].id
      const propB1 = (await client.query(
        `INSERT INTO properties (company_id, branch_id, property_type_id, code, name_en, name_ar, country_id, lifecycle_status, approval_status, is_published)
         VALUES ($1, $2, $3, 'PRP-0001', 'Comp B Tower', 'برج ب', $4, 'ACTIVE', 'APPROVED', true) RETURNING id`,
        [compB, brB1, resType, country],
      )).rows[0].id

      // 1. Ownership > 100% trigger (second owner avoids OWN_OVERLAP guard so >100% fires cleanly)
      const owner1 = (await client.query(`INSERT INTO owners (company_id, code, name_en, name_ar) VALUES ($1, 'OWN-1', 'Owner 1', 'مالك 1') RETURNING id`, [compA])).rows[0].id
      const owner2 = (await client.query(`INSERT INTO owners (company_id, code, name_en, name_ar) VALUES ($1, 'OWN-2', 'Owner 2', 'مالك 2') RETURNING id`, [compA])).rows[0].id
      await client.query(`INSERT INTO property_ownerships (company_id, property_id, owner_id, ownership_percentage, effective_from) VALUES ($1, $2, $3, 70.00, CURRENT_DATE)`, [compA, propA1, owner1])
      await expectTxError(
        'sp_own100',
        `INSERT INTO property_ownerships (company_id, property_id, owner_id, ownership_percentage, effective_from) VALUES ($1, $2, $3, 40.00, CURRENT_DATE)`,
        [compA, propA1, owner2],
        /OWNERSHIP_EXCEEDS_100/,
      )

      // 2. Unit structural rule: administrative requires building & floor
      await expectTxError(
        'sp_unit_direct',
        `INSERT INTO units (company_id, property_id, code, unit_number, name_en, name_ar, total_area_sqm, net_area_sqm)
         VALUES ($1, $2, 'U-D', '101', 'Direct', 'مباشر', 100, 90)`,
        [compA, propA1],
        /UNIT_REQUIRES_BUILDING/,
      )
      const bldA1 = (await client.query(`INSERT INTO buildings (company_id, property_id, code, name_en, name_ar) VALUES ($1, $2, 'BLD-1', 'Main', 'رئيسي') RETURNING id`, [compA, propA1])).rows[0].id
      await expectTxError(
        'sp_unit_floor',
        `INSERT INTO units (company_id, property_id, building_id, code, unit_number, name_en, name_ar, total_area_sqm, net_area_sqm)
         VALUES ($1, $2, $3, 'U-F', '101', 'NoFloor', 'بدون طابق', 100, 90)`,
        [compA, propA1, bldA1],
        /UNIT_REQUIRES_FLOOR/,
      )
      const flrA1 = (await client.query(`INSERT INTO building_floors (company_id, building_id, floor_number, code, name_en, name_ar) VALUES ($1, $2, 1, 'F1', 'Floor 1', 'طابق 1') RETURNING id`, [compA, bldA1])).rows[0].id
      const unit1 = (await client.query(
        `INSERT INTO units (company_id, property_id, building_id, floor_id, code, unit_number, name_en, name_ar, total_area_sqm, net_area_sqm)
         VALUES ($1, $2, $3, $4, 'U-1', '101', 'Office 101', 'مكتب 101', 200, 180) RETURNING id`,
        [compA, propA1, bldA1, flrA1],
      )).rows[0].id

      // 3. Cross-company building FK rejected on unit (caught by parent consistency trigger + composite FK)
      await expectTxError(
        'sp_unit_xfk',
        `INSERT INTO units (company_id, property_id, building_id, code, unit_number, name_en, name_ar, total_area_sqm, net_area_sqm)
         VALUES ($1, $2, $3, 'U-X', '999', 'Cross', 'تقاطع', 100, 90)`,
        [compB, propB1, bldA1],
        /UNIT_BUILDING_PROPERTY_MISMATCH|foreign key/i,
      )

      // 4. Feature value data type enforcement trigger
      await expectTxError(
        'sp_feat_type',
        `INSERT INTO property_feature_values (company_id, feature_definition_id, target_type, unit_id, value_text)
         VALUES ($1, $2, 'UNIT', $3, 'wrong_text_for_number')`,
        [compA, numFeat, unit1],
        /FEATURE_VALUE_TYPE_MISMATCH/,
      )

      // 5. Transformation cycle detection DAG trigger
      const unit2 = (await client.query(
        `INSERT INTO units (company_id, property_id, building_id, floor_id, code, unit_number, name_en, name_ar, total_area_sqm, net_area_sqm)
         VALUES ($1, $2, $3, $4, 'U-2', '102', 'Office 102', 'مكتب 102', 200, 180) RETURNING id`,
        [compA, propA1, bldA1, flrA1],
      )).rows[0].id
      const tr1 = (await client.query(
        `INSERT INTO unit_transformations (company_id, property_id, transformation_type, idempotency_key, transformation_date, reason, source_total_area_sqm, result_total_area_sqm, area_diff_sqm, area_diff_percent, tolerance_percent_snapshot)
         VALUES ($1, $2, 'SPLIT', 'idem-1', CURRENT_DATE, 'Split test', 200, 200, 0, 0, 2) RETURNING id`,
        [compA, propA1],
      )).rows[0].id
      await client.query(`INSERT INTO unit_transformation_items (company_id, transformation_id, unit_id, item_role, area_snapshot_sqm) VALUES ($1, $2, $3, 'SOURCE', 200), ($1, $2, $4, 'RESULT', 200)`, [compA, tr1, unit1, unit2])
      const tr2 = (await client.query(
        `INSERT INTO unit_transformations (company_id, property_id, transformation_type, idempotency_key, transformation_date, reason, source_total_area_sqm, result_total_area_sqm, area_diff_sqm, area_diff_percent, tolerance_percent_snapshot)
         VALUES ($1, $2, 'MERGE', 'idem-2', CURRENT_DATE, 'Cycle test', 200, 200, 0, 0, 2) RETURNING id`,
        [compA, propA1],
      )).rows[0].id
      await client.query(`INSERT INTO unit_transformation_items (company_id, transformation_id, unit_id, item_role, area_snapshot_sqm) VALUES ($1, $2, $3, 'SOURCE', 200)`, [compA, tr2, unit2])
      await expectTxError(
        'sp_tr_cycle',
        `INSERT INTO unit_transformation_items (company_id, transformation_id, unit_id, item_role, area_snapshot_sqm) VALUES ($1, $2, $3, 'RESULT', 200)`,
        [compA, tr2, unit1],
        /TRANSFORMATION_CYCLE_DETECTED/,
      )

      // 6. Valuation SoD + immutability after APPROVED
      const valId = (await client.query(
        `INSERT INTO property_valuations (company_id, target_type, property_id, valuation_amount, currency_id, valuation_date, method, approval_status, created_by_user_id)
         VALUES ($1, 'PROPERTY', $2, 1500000, $3, CURRENT_DATE, 'MARKET_VALUE', 'PENDING_APPROVAL', $4) RETURNING id`,
        [compA, propA1, currency, u1],
      )).rows[0].id
      await expectTxError(
        'sp_val_sod',
        `UPDATE property_valuations SET approval_status = 'APPROVED', approved_by_user_id = $1 WHERE id = $2`,
        [u1, valId],
        /VALUATION_SELF_APPROVAL_DENIED/,
      )
      await client.query(`UPDATE property_valuations SET approval_status = 'APPROVED', approved_by_user_id = $1, approved_at = now() WHERE id = $2`, [u2, valId])
      await expectTxError(
        'sp_val_imm',
        `UPDATE property_valuations SET valuation_amount = 999999 WHERE id = $1`,
        [valId],
        /VALUATION_IMMUTABLE/,
      )

      // 7. Status history append-only
      const shId = (await client.query(
        `INSERT INTO property_status_history (company_id, property_id, new_lifecycle_status, reason) VALUES ($1, $2, 'ACTIVE', 'init') RETURNING id`,
        [compA, propA1],
      )).rows[0].id
      await expectTxError(
        'sp_sh_imm',
        `DELETE FROM property_status_history WHERE id = $1`,
        [shId],
        /append-only/,
      )

      // 8. Branch-scoped RLS test under `app_user` (u1 restricted to brA1 ONLY)
      const roleA = (await client.query(`INSERT INTO roles (scope_type, company_id, code, name_en, name_ar, updated_at) VALUES ('COMPANY', $1, 'br_mgr_test', 'Br Mgr', 'مدير فرع', now()) RETURNING id`, [compA])).rows[0].id
      const ra1 = (await client.query(`INSERT INTO role_assignments (user_profile_id, role_id, company_id, effective_from, status, updated_at) VALUES ($1, $2, $3, CURRENT_DATE, 'ACTIVE', now()) RETURNING id`, [u1, roleA, compA])).rows[0].id
      const brScope = (await client.query(`INSERT INTO data_scopes (company_id, scope_type, name_en, name_ar, branch_id, updated_at) VALUES ($1, 'BRANCH', 'Branch A1 Only', 'فرع أ1', $2, now()) RETURNING id`, [compA, brA1])).rows[0].id
      await client.query(`INSERT INTO role_assignment_scopes (role_assignment_id, data_scope_id) VALUES ($1, $2)`, [ra1, brScope])

      await client.query(`SET LOCAL ROLE app_user`)
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [u1])
      await client.query(`SELECT set_config('app.company_id', $1, true)`, [compA])
      await client.query(`SELECT set_config('app.is_platform_admin', 'false', true)`)

      const visProps = (await client.query(`SELECT id FROM properties ORDER BY code`)).rows.map((r) => r.id)
      expect(visProps).toContain(propA1)
      expect(visProps).toContain(propLand)
      expect(visProps).not.toContain(propA2) // blocked by branch scope!
      expect(visProps).not.toContain(propB1) // blocked by company isolation!

      // Cross-branch INSERT blocked by WITH CHECK
      await expectTxError(
        'sp_rls_br_ins',
        `INSERT INTO properties (company_id, branch_id, property_type_id, code, name_en, name_ar, country_id)
         VALUES ($1, $2, $3, 'EVIL-BR', 'Evil', 'شرير', $4)`,
        [compA, brA2, resType, country],
        /row-level security/i,
      )

      // 9. Public `anon` role RLS check: sees only approved published properties; zero owners/docs/valuations
      await client.query(`SET LOCAL ROLE anon`)
      const anonProps = (await client.query(`SELECT id FROM properties`)).rows.map((r) => r.id)
      expect(anonProps).toContain(propA1)
      expect(anonProps).toContain(propB1)
      expect(anonProps).not.toContain(propA2) // draft hidden
      expect(anonProps).not.toContain(propLand) // unpublished hidden

      await expectTxError('sp_anon_owners', `SELECT id FROM owners`, [], /permission denied/i)
      await expectTxError('sp_anon_docs', `SELECT id FROM property_documents`, [], /permission denied/i)
      await expectTxError('sp_anon_vals', `SELECT id FROM property_valuations`, [], /permission denied/i)
      await expectTxError('sp_anon_agrs', `SELECT id FROM management_agreements`, [], /permission denied/i)
    } finally {
      await client.query('ROLLBACK')
    }
  })
})

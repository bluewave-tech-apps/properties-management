// @vitest-environment node
import 'dotenv/config'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import pg from 'pg'

const RUN = process.env.RUN_DB_TESTS === '1'
const describeDb = RUN ? describe : describe.skip

/**
 * Live PostgreSQL 17.6 Integration, Trigger, and Row-Level Security (RLS) Tests.
 * Run with: RUN_DB_TESTS=1 pnpm test tests/org-staff-rls.integration.test.ts
 * All test data is created and cleaned up inside rolled-back transactions.
 */
describeDb('PostgreSQL RLS, Triggers & Multi-Company Isolation', () => {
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

  it('verifies all 34 Org & Staff tables exist with FORCE ROW LEVEL SECURITY', async () => {
    const res = await client.query(`
      SELECT relname, relrowsecurity, relforcerowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND relkind = 'r' AND relname <> '_prisma_migrations'
      ORDER BY relname
    `)
    expect(res.rows.length).toBeGreaterThanOrEqual(34)
    for (const r of res.rows) {
      expect(r.relrowsecurity).toBe(true)
      expect(r.relforcerowsecurity).toBe(true)
    }
  })

  it('verifies app_user role is NOBYPASSRLS and NOSUPERUSER', async () => {
    const res = await client.query(
      `SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'app_user'`,
    )
    expect(res.rows[0]).toEqual({ rolname: 'app_user', rolsuper: false, rolbypassrls: false })
  })

  it('proves cross-company isolation, append-only audit_logs, dept cycle guard, and single head office', async () => {
    await client.query('BEGIN')
    try {
      const country = (await client.query(`SELECT id FROM countries WHERE iso2 = 'SA' LIMIT 1`)).rows[0].id
      const currency = (await client.query(`SELECT id FROM currencies WHERE code = 'SAR' LIMIT 1`)).rows[0].id
      const tz = (await client.query(`SELECT id FROM timezones WHERE iana_name = 'Asia/Riyadh' LIMIT 1`)).rows[0].id

      const compA = (await client.query(
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('TEST_A', 'Test Co A', 'شركة أ', $1, $2, $3, 'ACTIVE', now()) RETURNING id`,
        [country, currency, tz],
      )).rows[0].id
      const compB = (await client.query(
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('TEST_B', 'Test Co B', 'شركة ب', $1, $2, $3, 'ACTIVE', now()) RETURNING id`,
        [country, currency, tz],
      )).rows[0].id

      await client.query(`INSERT INTO company_settings (company_id, updated_at) VALUES ($1, now()), ($2, now())`, [compA, compB])

      // 1. Company code immutability trigger
      await expectTxError(
        'sp_imm',
        `UPDATE companies SET code = 'MUTATED' WHERE id = $1`,
        [compA],
        /COMPANY_CODE_IMMUTABLE/,
      )

      // 2. Single active head office trigger
      const brA = (await client.query(
        `INSERT INTO branches (company_id, code, name_en, name_ar, branch_type, is_head_office, country_id, status, updated_at)
         VALUES ($1, 'HQ', 'HQ A', 'مقر أ', 'HEAD_OFFICE', true, $2, 'ACTIVE', now()) RETURNING id`,
        [compA, country],
      )).rows[0].id
      await client.query(
        `INSERT INTO branches (company_id, code, name_en, name_ar, branch_type, is_head_office, country_id, status, updated_at)
         VALUES ($1, 'HQ', 'HQ B', 'مقر ب', 'HEAD_OFFICE', true, $2, 'ACTIVE', now())`,
        [compB, country],
      )
      await expectTxError(
        'sp_hq',
        `INSERT INTO branches (company_id, code, name_en, name_ar, branch_type, is_head_office, country_id, status, updated_at)
         VALUES ($1, 'HQ2', 'HQ A2', 'مقر أ2', 'HEAD_OFFICE', true, $2, 'ACTIVE', now())`,
        [compA, country],
        /HEAD_OFFICE_CONFLICT/,
      )

      // 3. Department hierarchy materialized path + circular reference guard
      const d1 = (await client.query(
        `INSERT INTO departments (company_id, code, name_en, name_ar, updated_at) VALUES ($1, 'SALES', 'Sales', 'المبيعات', now()) RETURNING id, path, depth`,
        [compA],
      )).rows[0]
      const d2 = (await client.query(
        `INSERT INTO departments (company_id, parent_department_id, code, name_en, name_ar, updated_at) VALUES ($1, $2, 'RES', 'Residential', 'سكني', now()) RETURNING id, path, depth`,
        [compA, d1.id],
      )).rows[0]
      expect(d1.depth).toBe(0)
      expect(d2.depth).toBe(1)
      expect(d2.path).toBe(`/${d1.id}/${d2.id}/`)

      await expectTxError(
        'sp_cyc',
        `UPDATE departments SET parent_department_id = $1 WHERE id = $2`,
        [d2.id, d1.id],
        /DEPARTMENT_CIRCULAR_REFERENCE/,
      )

      // 4. Composite FK rejects cross-company employee branch assignment
      await expectTxError(
        'sp_xfk',
        `INSERT INTO employees (company_id, employee_number, first_name_en, last_name_en, full_name_en, primary_branch_id, primary_department_id, job_title_en, hire_date, updated_at)
         VALUES ($1, 'E-X', 'Cross', 'Co', 'Cross Co', $2, $3, 'Agent', CURRENT_DATE, now())`,
        [compB, brA, d1.id],
        /foreign key/i,
      )

      // 5. Append-only audit_logs trigger blocks UPDATE & DELETE
      const auditId = (await client.query(
        `INSERT INTO audit_logs (company_id, action, module, entity_type) VALUES ($1, 'test.event', 'test', 'company') RETURNING id`,
        [compA],
      )).rows[0].id
      await expectTxError(
        'sp_aud1',
        `UPDATE audit_logs SET action = 'tampered' WHERE id = $1`,
        [auditId],
        /append-only/,
      )
      await expectTxError(
        'sp_aud2',
        `DELETE FROM audit_logs WHERE id = $1`,
        [auditId],
        /append-only/,
      )

      // 6. Cross-company role assignment mismatch trigger
      const roleB = (await client.query(
        `INSERT INTO roles (scope_type, company_id, code, name_en, name_ar, updated_at) VALUES ('COMPANY', $1, 'role_b', 'Role B', 'دور ب', now()) RETURNING id`,
        [compB],
      )).rows[0].id
      const fakeAuthId = '99999999-9999-9999-9999-999999999999'
      await client.query(
        `INSERT INTO auth.users (id, email, aud, role) VALUES ($1, 'rls-test@example.com', 'authenticated', 'authenticated')`,
        [fakeAuthId],
      )
      const userProfileId = (await client.query(
        `INSERT INTO user_profiles (auth_user_id, email, display_name, account_status, updated_at) VALUES ($1, 'rls-test@example.com', 'RLS User', 'ACTIVE', now()) RETURNING id`,
        [fakeAuthId],
      )).rows[0].id
      await expectTxError(
        'sp_role_mm',
        `INSERT INTO role_assignments (user_profile_id, role_id, company_id, effective_from, status, updated_at) VALUES ($1, $2, $3, CURRENT_DATE, 'ACTIVE', now())`,
        [userProfileId, roleB, compA],
        /ROLE_COMPANY_MISMATCH/,
      )

      // 7. Cross-company RLS enforcement under `SET LOCAL ROLE app_user`
      const roleA = (await client.query(
        `INSERT INTO roles (scope_type, company_id, code, name_en, name_ar, updated_at) VALUES ('COMPANY', $1, 'rls_mgr', 'RLS Mgr', 'مدير', now()) RETURNING id`,
        [compA],
      )).rows[0].id
      await client.query(
        `INSERT INTO role_assignments (user_profile_id, role_id, company_id, effective_from, status, updated_at) VALUES ($1, $2, $3, CURRENT_DATE, 'ACTIVE', now())`,
        [userProfileId, roleA, compA],
      )

      await client.query(`SET LOCAL ROLE app_user`)
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [userProfileId])
      await client.query(`SELECT set_config('app.company_id', $1, true)`, [compA])
      await client.query(`SELECT set_config('app.is_platform_admin', 'false', true)`)

      const visibleCompanies = (await client.query(`SELECT id FROM companies`)).rows.map((r) => r.id)
      expect(visibleCompanies).toEqual([compA])
      expect(visibleCompanies).not.toContain(compB)

      const visibleBranches = (await client.query(`SELECT company_id FROM branches`)).rows
      expect(visibleBranches.every((b) => b.company_id === compA)).toBe(true)

      await expectTxError(
        'sp_rls_ins',
        `INSERT INTO branches (company_id, code, name_en, name_ar, branch_type, country_id, status, updated_at)
         VALUES ($1, 'EVIL', 'Evil', 'شرير', 'SALES', $2, 'ACTIVE', now())`,
        [compB, country],
        /row-level security/i,
      )
    } finally {
      await client.query('ROLLBACK')
    }
  })

  it('denies anonymous PostgREST role (`anon`) access to protected tables (0 rows + INSERT blocked)', async () => {
    await client.query('BEGIN')
    try {
      const country = (await client.query(`SELECT id FROM countries WHERE iso2 = 'SA' LIMIT 1`)).rows[0].id
      const currency = (await client.query(`SELECT id FROM currencies WHERE code = 'SAR' LIMIT 1`)).rows[0].id
      const tz = (await client.query(`SELECT id FROM timezones WHERE iana_name = 'Asia/Riyadh' LIMIT 1`)).rows[0].id
      const cId = (await client.query(
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('ANON_CHK', 'Anon Hidden', 'مخفي', $1, $2, $3, 'ACTIVE', now()) RETURNING id`,
        [country, currency, tz],
      )).rows[0].id
      await client.query(
        `INSERT INTO audit_logs (company_id, action, module, entity_type) VALUES ($1, 'hidden.event', 'test', 'company')`,
        [cId],
      )

      await client.query(`SET LOCAL ROLE anon`)
      expect((await client.query(`SELECT id FROM companies`)).rows).toHaveLength(0)
      expect((await client.query(`SELECT id FROM employees`)).rows).toHaveLength(0)
      expect((await client.query(`SELECT id FROM audit_logs`)).rows).toHaveLength(0)
      await expectTxError(
        'sp_anon_ins',
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('ANON_EVIL', 'Evil', 'شرير', $1, $2, $3, 'ACTIVE', now())`,
        [country, currency, tz],
        /row-level security|permission denied/i,
      )
    } finally {
      await client.query('ROLLBACK')
    }
  })
})

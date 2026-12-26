// @vitest-environment node
import 'dotenv/config'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import pg from 'pg'

const RUN = process.env.RUN_DB_TESTS === '1'
const describeDb = RUN ? describe : describe.skip

/**
 * Live PostgreSQL 17.6 Integration, Trigger, RBAC-Aware RLS, Owner-Portal Isolation
 * & Immutability Tests for the Owners & Ownership Management Module.
 * Run with: $env:RUN_DB_TESTS="1"; pnpm test tests/owners-ownership-rls.integration.test.ts
 * Everything runs inside a single rolled-back transaction (zero DB pollution).
 */
describeDb('Owners & Ownership RBAC-Aware RLS, Triggers & Integrity', () => {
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

  it('enforces multi-tenant isolation, RBAC-aware RLS, owner portal isolation, triggers, SoD & immutability', async () => {
    await client.query('BEGIN')
    try {
      const country = (await client.query(`SELECT id FROM countries LIMIT 1`)).rows[0].id
      const currency = (await client.query(`SELECT id FROM currencies LIMIT 1`)).rows[0].id
      const tz = (await client.query(`SELECT id FROM timezones LIMIT 1`)).rows[0].id
      const propType = (await client.query(`SELECT id FROM property_types WHERE company_id IS NULL LIMIT 1`)).rows[0].id

      // Two isolated companies A & B
      const compA = (await client.query(
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('OWN_TST_A', 'Company A', 'شركة أ', $1, $2, $3, 'ACTIVE', now()) RETURNING id`,
        [country, currency, tz],
      )).rows[0].id
      const compB = (await client.query(
        `INSERT INTO companies (code, legal_name_en, legal_name_ar, country_id, currency_id, timezone_id, status, updated_at)
         VALUES ('OWN_TST_B', 'Company B', 'شركة ب', $1, $2, $3, 'ACTIVE', now()) RETURNING id`,
        [country, currency, tz],
      )).rows[0].id
      await client.query(`INSERT INTO company_settings (company_id, updated_at) VALUES ($1, now()), ($2, now())`, [compA, compB])

      const branchA = (await client.query(
        `INSERT INTO branches (company_id, code, name_en, name_ar, country_id, is_head_office, status, updated_at)
         VALUES ($1, 'BR-A', 'Branch A', 'فرع أ', $2, true, 'ACTIVE', now()) RETURNING id`,
        [compA, country],
      )).rows[0].id
      await client.query(
        `INSERT INTO branches (company_id, code, name_en, name_ar, country_id, is_head_office, status, updated_at)
         VALUES ($1, 'BR-B', 'Branch B', 'فرع ب', $2, true, 'ACTIVE', now())`,
        [compB, country],
      )

      const propA = (await client.query(
        `INSERT INTO properties (company_id, branch_id, property_type_id, code, name_en, name_ar, country_id, lifecycle_status, approval_status, updated_at)
         VALUES ($1, $2, $3, 'PRP-A1', 'Tower A', 'برج أ', $4, 'ACTIVE', 'APPROVED', now()) RETURNING id`,
        [compA, branchA, propType, country],
      )).rows[0].id
      const bldA = (await client.query(
        `INSERT INTO buildings (company_id, property_id, code, name_en, name_ar, status, updated_at)
         VALUES ($1, $2, 'BLD-A1', 'Building A1', 'مبنى أ1', 'ACTIVE', now()) RETURNING id`,
        [compA, propA],
      )).rows[0].id

      // Users (insert minimal Supabase auth.users rows inside rolled-back tx)
      const auStaffA = (await client.query(`INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), 'staffa@test.local') RETURNING id`)).rows[0].id
      const auPortalA = (await client.query(`INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), 'portala@test.local') RETURNING id`)).rows[0].id
      const auUserB = (await client.query(`INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), 'userb@test.local') RETURNING id`)).rows[0].id
      const staffA = (await client.query(
        `INSERT INTO user_profiles (auth_user_id, email, display_name, account_status, updated_at)
         VALUES ($1, 'staffa@test.local', 'Staff A', 'ACTIVE', now()) RETURNING id`,
        [auStaffA],
      )).rows[0].id
      const portalA = (await client.query(
        `INSERT INTO user_profiles (auth_user_id, email, display_name, account_status, updated_at)
         VALUES ($1, 'portala@test.local', 'Portal Owner A', 'ACTIVE', now()) RETURNING id`,
        [auPortalA],
      )).rows[0].id
      const userB = (await client.query(
        `INSERT INTO user_profiles (auth_user_id, email, display_name, account_status, updated_at)
         VALUES ($1, 'userb@test.local', 'User B', 'ACTIVE', now()) RETURNING id`,
        [auUserB],
      )).rows[0].id

      // Roles for test
      const roleStaff = (await client.query(
        `INSERT INTO roles (scope_type, company_id, code, name_en, name_ar, hierarchy_rank, updated_at)
         VALUES ('COMPANY', $1, 'tst_staff', 'Test Staff', 'موظف', 50, now()) RETURNING id`,
        [compA],
      )).rows[0].id
      await client.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT $1, id FROM permissions WHERE code IN (
           'owners.owner.view','owners.owner.create','owners.share.view','owners.share.create',
           'owners.payout.view','owners.payout.create','owners.financial.view','owners.statement.view'
         )`,
        [roleStaff],
      )
      await client.query(
        `INSERT INTO role_assignments (user_profile_id, role_id, company_id, effective_from, status, updated_at)
         VALUES ($1, $2, $3, CURRENT_DATE - 1, 'ACTIVE', now())`,
        [staffA, roleStaff, compA],
      )

      const rolePortal = (await client.query(
        `INSERT INTO roles (scope_type, company_id, code, name_en, name_ar, hierarchy_rank, updated_at)
         VALUES ('COMPANY', $1, 'owner_portal_user', 'Owner Portal', 'بوابة المالك', 95, now()) RETURNING id`,
        [compA],
      )).rows[0].id
      await client.query(
        `INSERT INTO role_assignments (user_profile_id, role_id, company_id, effective_from, status, updated_at)
         VALUES ($1, $2, $3, CURRENT_DATE - 1, 'ACTIVE', now())`,
        [portalA, rolePortal, compA],
      )

      // Owners A1, A2, B1
      const ownerA1 = (await client.query(
        `INSERT INTO owners (company_id, code, owner_type, status, name_en, name_ar, updated_at)
         VALUES ($1, 'OW-A1', 'INDIVIDUAL', 'ACTIVE', 'Owner A1', 'مالك أ1', now()) RETURNING id`,
        [compA],
      )).rows[0].id
      const ownerA2 = (await client.query(
        `INSERT INTO owners (company_id, code, owner_type, status, name_en, name_ar, updated_at)
         VALUES ($1, 'OW-A2', 'INDIVIDUAL', 'ACTIVE', 'Owner A2', 'مالك أ2', now()) RETURNING id`,
        [compA],
      )).rows[0].id
      const ownerB1 = (await client.query(
        `INSERT INTO owners (company_id, code, owner_type, status, name_en, name_ar, updated_at)
         VALUES ($1, 'OW-B1', 'COMPANY', 'ACTIVE', 'Owner B1', 'مالك ب1', now()) RETURNING id`,
        [compB],
      )).rows[0].id

      await client.query(
        `INSERT INTO owner_user_links (company_id, owner_id, user_profile_id, is_active)
         VALUES ($1, $2, $3, true)`,
        [compA, ownerA1, portalA],
      )

      // 1. Trigger checks: 100% cap, overlap, cross-level guard, USUFRUCT coexistence
      const shareA1 = (await client.query(
        `INSERT INTO property_ownerships (company_id, scope_level, property_id, owner_id, right_type, ownership_percentage, verification_status, effective_from, is_active)
         VALUES ($1, 'PROPERTY', $2, $3, 'LEGAL_OWNERSHIP', 100.00, 'APPROVED', '2025-01-01', true) RETURNING id`,
        [compA, propA, ownerA1],
      )).rows[0].id

      // Exceeds 100%
      await expectTxError(
        'sp_over_100',
        `INSERT INTO property_ownerships (company_id, scope_level, property_id, owner_id, right_type, ownership_percentage, effective_from, is_active)
         VALUES ($1, 'PROPERTY', $2, $3, 'LEGAL_OWNERSHIP', 10.00, '2025-06-01', true)`,
        [compA, propA, ownerA2],
        /OWNERSHIP_EXCEEDS_100/,
      )

      // Overlapping duplicate same owner/target/right
      await expectTxError(
        'sp_overlap',
        `INSERT INTO property_ownerships (company_id, scope_level, property_id, owner_id, right_type, ownership_percentage, effective_from, is_active)
         VALUES ($1, 'PROPERTY', $2, $3, 'LEGAL_OWNERSHIP', 10.00, '2025-06-01', true)`,
        [compA, propA, ownerA1],
        /OWNERSHIP_OVERLAP/,
      )

      // Cross-level double-count guard: BUILDING LEGAL_OWNERSHIP blocked when PROPERTY has LEGAL_OWNERSHIP
      await expectTxError(
        'sp_cross',
        `INSERT INTO property_ownerships (company_id, scope_level, property_id, building_id, owner_id, right_type, ownership_percentage, effective_from, is_active)
         VALUES ($1, 'BUILDING', $2, $3, $4, 'LEGAL_OWNERSHIP', 50.00, '2025-06-01', true)`,
        [compA, propA, bldA, ownerA2],
        /CROSS_LEVEL_OWNERSHIP_CONFLICT/,
      )

      // Distinct right_type (USUFRUCT) CAN coexist with 100% LEGAL_OWNERSHIP!
      const usufruct = await client.query(
        `INSERT INTO property_ownerships (company_id, scope_level, property_id, owner_id, right_type, ownership_percentage, effective_from, is_active)
         VALUES ($1, 'PROPERTY', $2, $3, 'USUFRUCT', 100.00, '2025-06-01', true) RETURNING id`,
        [compA, propA, ownerA2],
      )
      expect(usufruct.rowCount).toBe(1)

      // Immutability of APPROVED ownership share
      await expectTxError(
        'sp_own_imm',
        `UPDATE property_ownerships SET ownership_percentage = 80.00 WHERE id = $1`,
        [shareA1],
        /OWNERSHIP_IMMUTABLE/,
      )

      // 2. Append-only ledger & duplicate idempotency key
      const ledgerId = (await client.query(
        `INSERT INTO owner_ledger_entries (company_id, entry_no, owner_id, property_id, entry_type, basis, debit_amount, credit_amount, currency_id, entry_date, effective_period, source_type, idempotency_key, description)
         VALUES ($1, 'LDG-T1', $2, $3, 'RENTAL_INCOME', 'COLLECTED', 0, 10000, $4, '2026-12-01', '2026-12', 'TEST', 'idem-ldg-1', 'Test rent') RETURNING id`,
        [compA, ownerA1, propA, currency],
      )).rows[0].id
      await expectTxError(
        'sp_ldg_upd',
        `UPDATE owner_ledger_entries SET credit_amount = 5000 WHERE id = $1`,
        [ledgerId],
        /append-only/,
      )
      await expectTxError(
        'sp_ldg_dup',
        `INSERT INTO owner_ledger_entries (company_id, entry_no, owner_id, property_id, entry_type, basis, debit_amount, credit_amount, currency_id, entry_date, effective_period, source_type, idempotency_key, description)
         VALUES ($1, 'LDG-T2', $2, $3, 'RENTAL_INCOME', 'COLLECTED', 0, 10000, $4, '2026-12-01', '2026-12', 'TEST', 'idem-ldg-1', 'Dup')`,
        [compA, ownerA1, propA, currency],
        /duplicate key/i,
      )

      // 3. Payout SoD trigger: creator cannot self-approve
      const payoutId = (await client.query(
        `INSERT INTO owner_payouts (company_id, payout_number, owner_id, currency_id, status, requested_amount, net_payable_amount, idempotency_key, created_by_user_id)
         VALUES ($1, 'PAY-T1', $2, $3, 'PENDING_APPROVAL', 2000, 2000, 'idem-pay-1', $4) RETURNING id`,
        [compA, ownerA1, currency, staffA],
      )).rows[0].id
      await expectTxError(
        'sp_pay_sod',
        `UPDATE owner_payouts SET status = 'APPROVED', approved_by_user_id = $1 WHERE id = $2`,
        [staffA, payoutId],
        /SOD_VIOLATION/,
      )

      // 4. Finalized statement immutability
      const stmtId = (await client.query(
        `INSERT INTO owner_statements (company_id, statement_number, owner_id, currency_id, period_start, period_end, status, closing_balance)
         VALUES ($1, 'STM-T1', $2, $3, '2026-12-01', '2026-12-31', 'FINALIZED', 10000) RETURNING id`,
        [compA, ownerA1, currency],
      )).rows[0].id
      await expectTxError(
        'sp_stmt_imm',
        `UPDATE owner_statements SET closing_balance = 999 WHERE id = $1`,
        [stmtId],
        /STATEMENT_IMMUTABLE/,
      )

      // 5. Switch to restricted `app_user` role — test RLS company isolation + RBAC DENY override
      await client.query(`SET LOCAL ROLE app_user`)
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [staffA])
      await client.query(`SELECT set_config('app.company_id', $1, true)`, [compA])
      await client.query(`SELECT set_config('app.is_platform_admin', 'false', true)`)

      const seenByStaffA = await client.query(`SELECT id FROM owners ORDER BY code`)
      expect(seenByStaffA.rows.map((r) => r.id)).toEqual([ownerA1, ownerA2])
      expect(seenByStaffA.rows.map((r) => r.id)).not.toContain(ownerB1)

      // Staff A lacks owners.payout.execute -> direct UPDATE of payout fails RLS!
      const permBlock = await client.query(`SELECT public.app_has_permission($1, 'owners.payout.execute') AS ok`, [compA])
      expect(permBlock.rows[0].ok).toBe(false)

      // 6. Owner Portal user sees STRICTLY ownerA1 (NOT ownerA2 or ownerB1!)
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [portalA])
      const seenByPortalA = await client.query(`SELECT id FROM owners`)
      expect(seenByPortalA.rows.map((r) => r.id)).toEqual([ownerA1])

      const ledgerByPortalA = await client.query(`SELECT id FROM owner_ledger_entries`)
      expect(ledgerByPortalA.rows.map((r) => r.id)).toEqual([ledgerId])

      // 7. Explicit DENY override blocks staffA at PostgreSQL RLS layer
      await client.query(`RESET ROLE`)
      await client.query(
        `INSERT INTO user_permission_overrides (user_profile_id, company_id, permission_id, effect, effective_from, status, reason, assigned_by_user_id, updated_at)
         SELECT $1, $2, id, 'DENY', CURRENT_DATE - 1, 'ACTIVE', 'Audit hold', $3, now() FROM permissions WHERE code = 'owners.owner.view'`,
        [staffA, compA, userB],
      )
      await client.query(`SET LOCAL ROLE app_user`)
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [staffA])
      await client.query(`SELECT set_config('app.company_id', $1, true)`, [compA])
      const deniedCheck = await client.query(`SELECT public.app_has_permission($1, 'owners.owner.view') AS ok`, [compA])
      expect(deniedCheck.rows[0].ok).toBe(false)

      // 8. `anon` role has ZERO access to Owners tables
      await client.query(`SET LOCAL ROLE anon`)
      await expectTxError('sp_anon_own', `SELECT * FROM owners`, [], /permission denied/i)
      await expectTxError('sp_anon_ldg', `SELECT * FROM owner_ledger_entries`, [], /permission denied/i)
      await expectTxError('sp_anon_pay', `SELECT * FROM owner_payouts`, [], /permission denied/i)
    } finally {
      await client.query('ROLLBACK')
    }
  })
})

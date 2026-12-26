# Owners & Ownership Management Module — Developer Guide

## 1. Architecture Overview

The **Owners & Ownership Management Module** extends the existing **Properties Management** platform (`TanStack Start` + `React 19` + `Prisma 7.10.1` + `PostgreSQL 17.6` / self-hosted Supabase) with all eight submodules:

1. **Owners Management** — Individual/Company/Organization/Configurable legal entities, lifecycle (`DRAFT → PENDING_VERIFICATION → ACTIVE / REJECTED → SUSPENDED / INACTIVE → ARCHIVED`), AES-256-GCM encrypted PII & bank accounts, HMAC-SHA256 blind-index duplicate detection, controlled merge (`owner_merge_logs`), contacts, addresses, representatives/POA, communications, audit history.
2. **Ownership Shares** — Property, Building, and Unit level shares extending `property_ownerships` in-place; separates `LEGAL_OWNERSHIP` from `USUFRUCT` / other real rights; `Decimal(5, 2)` precision (tolerating 0.01% rounding remainder on 3-way splits); advisory-locked concurrency & cross-level double-count guard trigger.
3. **Joint Ownership** — Groups, members, primary contact (communication only), configurable approval policies (`UNANIMOUS`, `MAJORITY_OF_OWNERS`, `OWNERSHIP_WEIGHTED_MAJORITY`, `AUTHORIZED_REPRESENTATIVE`, `CONTRACT_BASED`, `LEGALLY_REQUIRED`), silence ≠ approval default, individual votes (`ownership_approval_records`), disputes.
4. **Ownership Transfers** — Full atomic workflow (`DRAFT → OWNERSHIP_VERIFICATION → DOCUMENT_REVIEW → PENDING_APPROVAL → APPROVED → EXECUTED → FINANCIAL_RECONCILIATION → COMPLETED`), SoD enforced by service & DB trigger, preserves historical shares and active leases, isolates prior liabilities, controlled reversals.
5. **Owner Agreements** — Extends `management_agreements` for all 4 types (`PROPERTY_MANAGEMENT`, `OWNER_FINANCIAL`, `JOINT_OWNERSHIP`, `SPECIAL_AUTHORIZATION`), immutable `agreement_versions`, `agreement_distribution_rules` decoupled from legal ownership, `agreement_signatures`.
6. **Owner Financials & Statements** — Append-only immutable `owner_ledger_entries` sub-ledger (distinguishing `ACCRUED` vs `COLLECTED` vs `SETTLEMENT`), `owner_entitlements`, `owner_statements` (immutable once `FINALIZED`), server-generated **PDF (`pdf-lib`)** & **Excel (`exceljs`)** exports, `OwnerAccountingPort` for future GL integration.
7. **Owner Payouts** — `ON_DEMAND`, `SCHEDULED`, `THRESHOLD_BASED` policies, available payable balance validation, verified bank requirement, SoD & dual-approval threshold (`company_settings.payout_dual_approval_threshold`), idempotency, partial/failed handling, controlled reversals.
8. **Owner Documents** — Extends `property_documents` (`OWNER`, `TRANSFER`, `JOINT_GROUP` targets) reusing private `property-docs` Supabase bucket, upload vs verify SoD, expiry tracking, retention-locked delete guard, audited signed downloads.

## 2. Environment Variables

```env
# 64-char hex / 32-byte AES-256-GCM key (required when saving/revealing encrypted PII or IBAN)
OWNER_PII_ENCRYPTION_KEY=<64-hex-chars>
# Optional separate HMAC-SHA256 blind-index key (HKDF-derived from encryption key if omitted)
OWNER_PII_BLIND_INDEX_KEY=<64-hex-chars>
```

## 3. Migrations & Deployment

```powershell
pnpm exec prisma validate
pnpm db:generate
pnpm db:deploy
pnpm db:seed
```

Applied additive migrations (never modifies pre-existing migrations):
- `20261229000000_owners_ownership_schema`
- `20261229000100_owners_ownership_rls_triggers`

### Rollback Guidance
Restore from pre-migration PostgreSQL backup in production. Do **not** run `prisma migrate reset` in production.

## 4. PDF Export Arabic Shaping Note

- `exceljs` (`.xlsx`) exports preserve full bilingual UTF-8 Arabic & English strings natively.
- `pdf-lib` uses standard WinAnsi Helvetica for crisp English/tabular PDF statements. An Arabic TTF + glyph shaping plugin can be added inside `src/modules/owners/application/statement-export-service.ts` (`pdfSafe()` hook).

## 5. Screen & Route Inventory

| Route | Permission |
| --- | --- |
| `/admin/owners/dashboard` | `owners.dashboard.view` |
| `/admin/owners` | `owners.owner.view` |
| `/admin/owners/$id` | `owners.owner.view` |
| `/admin/owners/registry` | `owners.share.view` |
| `/admin/owners/joint-groups` | `owners.joint_group.view` |
| `/admin/owners/transfers` | `owners.transfer.view` |
| `/admin/owners/agreements` | `owners.agreement.view` |
| `/admin/owners/financials` | `owners.financial.view` |
| `/admin/owners/payouts` | `owners.payout.view` |
| `/admin/owners/documents` | `owners.document.view` |
| `/admin/owners/reports` | `owners.report.view` |
| `/admin/properties/owners` | Redirects to `/admin/owners` |

## 6. Verification Commands

```powershell
pnpm typecheck
pnpm lint
pnpm test
$env:RUN_DB_TESTS="1"; pnpm test tests/owners-ownership-rls.integration.test.ts
pnpm build
```

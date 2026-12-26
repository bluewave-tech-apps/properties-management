# Owners & Ownership Module — RBAC Matrix

Introduces the `owners` permission module (**58 granular 3-segment permissions**) following the platform's `<module>.<resource>.<action>` convention.

## 1. Permission Groups

| Resource | Actions |
| --- | --- |
| `dashboard` | `view` |
| `report` | `view`, `export` |
| `owner` | `view`, `create`, `update`, `archive`, `verify`, `suspend`, `merge`, `pii_view` |
| `bank_account` | `view`, `manage`, `verify` |
| `representative` | `view`, `manage` |
| `share` | `view`, `create`, `update`, `verify`, `approve`, `history_view` |
| `joint_group` | `view`, `create`, `update`, `approve`, `representatives_manage`, `disputes_manage` |
| `transfer` | `view`, `create`, `review`, `approve`, `execute`, `reverse` |
| `agreement` | `view`, `create`, `update`, `approve`, `terminate`, `versions_view` |
| `financial` | `view` |
| `entitlement` | `view`, `calculate` |
| `statement` | `view`, `generate`, `approve`, `export` |
| `payout` | `view`, `create`, `approve`, `execute`, `reverse` |
| `document` | `view`, `upload`, `verify`, `approve`, `download`, `delete` |

## 2. Business Role Templates (12 Required Roles)

| Role Code | Rank | Summary |
| --- | --- | --- |
| `company_administrator` | 25 | Full company access including all `owners.*` permissions |
| `finance_manager` | 35 | Approves/finalizes statements, approves/executes/reverses payouts, reveals PII, verifies bank accounts |
| `legal_officer` | 45 | Verifies owners, manages disputes, reviews/approves transfers & agreements, verifies/approves legal docs |
| `ownership_transfer_officer` | 48 | Creates, reviews, executes, and reverses ownership transfers |
| `property_manager` | 50 | Day-to-day owners, shares, agreements, and owner documents (no payout execution) |
| `ownership_verification_officer` | 50 | Verifies owner identity, bank proofs, shares, and joint ownership votes |
| `owner_management_officer` | 52 | Registers/updates owners, contacts, bank accounts, representatives, joint groups |
| `finance_officer` | 54 | Calculates entitlements, drafts statements, creates payout requests (no self-approval) |
| `accountant` | 55 | Ledger visibility, entitlement posting, statement generation & export |
| `document_verification_officer` | 58 | Uploads, verifies, approves, downloads owner documents |
| `read_only_auditor` | 90 | Read-only access across all `*.view` / `*_view` permissions |
| `owner_portal_user` | 95 | Read-only self-service strictly isolated to linked `owner_id` via `owner_user_links` RLS |

## 3. Segregation of Duties (SoD)

- **Transfer Approval**: `created_by_user_id <> approved_by_user_id` (enforced in backend service & `ownership_transfers_guard_trg`).
- **Payout Approval**: `created_by_user_id <> approved_by_user_id` (enforced in backend service & `owner_payouts_guard_trg`).
- **Payout Dual-Approval Threshold**: Payouts ≥ `company_settings.payout_dual_approval_threshold` (default `50,000.00`) are flagged for dual approval.
- **Document Verification**: Uploader (`created_by_user_id`) cannot verify their own uploaded document.
- **PII Reveal**: Requires dedicated `owners.owner.pii_view` permission and writes an immutable audit event with reason.
- **Backward Compatibility**: Existing `properties.owner.view` / `properties.owner.manage` permissions remain honored inside RLS policies for existing PM endpoints; `/admin/properties/owners` redirects cleanly to `/admin/owners`.

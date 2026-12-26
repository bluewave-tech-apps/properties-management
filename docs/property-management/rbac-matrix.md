# Property Management — RBAC Matrix

Reuses the existing `properties` permission module and extends it from `5` → `53` granular permissions (`127` platform-wide), preserving the existing `<module>.<resource>.<action>` convention with zero duplicates.

## 1. Permissions Catalog (`properties.*`)

| Resource | Actions |
| --- | --- |
| `property` | `view`, `create`, `update`, `delete`, `publish`, `archive`, `approve`, `reject` |
| `type` | `view`, `manage` |
| `building` | `view`, `create`, `update`, `archive` |
| `floor` | `view`, `manage` |
| `unit` | `view`, `create`, `update`, `archive`, `split`, `merge`, `change_status` |
| `owner` | `view`, `manage` |
| `classification` | `view`, `manage` |
| `feature` | `view`, `manage` |
| `amenity` | `view`, `manage` |
| `document` | `view`, `upload`, `update`, `verify`, `approve`, `delete` |
| `media` | `view`, `upload`, `manage`, `approve`, `publish` |
| `valuation` | `view`, `create`, `update`, `approve` |
| `agreement` | `view`, `create`, `update`, `approve`, `terminate` |
| `report` | `view`, `export` |

## 2. Business Role Templates (Cloned per Company)

| Role Code | Rank | Purpose |
| --- | --- | --- |
| `property_administrator` | 28 | Full `properties.*` access including catalogs and configuration. |
| `property_supervisor` | 42 | Approval & review authority (properties, docs, media, transformations, valuations, agreements). |
| `property_manager` *(extended)* | 50 | Day-to-day management of properties, buildings, floors, units, owners, classifications, features, amenities, docs, media, agreements (no self-approval of valuations/agreements). |
| `property_valuation_officer` | 60 | Creates and updates draft valuations and reports. Cannot approve own valuations. |
| `property_document_officer` | 60 | Uploads, updates, verifies documents, monitors expiry reports. No delete/approval rights. |
| `property_data_entry` | 72 | Registers properties, buildings, floors, units; uploads docs & media. Zero approval/publish/delete rights. |
| `property_read_only` | 88 | Read-only access to all `properties.*.view` permissions. |

## 3. Precedence & Anti-Escalation
- Inactive/suspended/locked user or revoked terminated employee → **DENY ALL**.
- `DENY` override > `GRANT` override > Role permissions.
- Non-Super-Admin users cannot assign higher-ranked roles or grant permissions they do not hold.
- Separation of Duties (SoD): creators cannot approve their own property registrations, unit transformations, or valuations (enforced both in backend services and by PostgreSQL trigger on `property_valuations`).

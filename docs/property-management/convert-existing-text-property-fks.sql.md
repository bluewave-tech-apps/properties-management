# Optional Follow-Up: Convert Existing Org & Staff `TEXT` Property IDs to `UUID` Foreign Keys

The new Property Management Module uses `UUID` primary keys on `public.properties` and `public.units` matching the 34 Org & Staff tables.

Existing columns on `data_scopes`, `employee_property_assignments`, and `staff_assignments` were kept as `TEXT` to guarantee zero destructive schema alterations. Once you are ready to enforce database-level UUID foreign keys from those tables to `public.properties(id)` and `public.units(id)`, review and run:

```sql
-- 1. Verify all existing non-null values are valid UUIDs pointing to real rows:
SELECT property_id FROM public.employee_property_assignments
WHERE property_id !~* '^[0-9a-f-]{36}$' OR property_id::uuid NOT IN (SELECT id FROM public.properties);

SELECT property_id FROM public.data_scopes
WHERE property_id IS NOT NULL AND (property_id !~* '^[0-9a-f-]{36}$' OR property_id::uuid NOT IN (SELECT id FROM public.properties));

-- 2. Convert TEXT -> UUID and attach strict foreign keys:
ALTER TABLE public.employee_property_assignments
  ALTER COLUMN property_id TYPE uuid USING property_id::uuid,
  ALTER COLUMN unit_id TYPE uuid USING NULLIF(unit_id, '')::uuid,
  ADD CONSTRAINT employee_property_assignments_property_fk
    FOREIGN KEY (company_id, property_id) REFERENCES public.properties(company_id, id) ON DELETE RESTRICT,
  ADD CONSTRAINT employee_property_assignments_unit_fk
    FOREIGN KEY (company_id, unit_id) REFERENCES public.units(company_id, id) ON DELETE RESTRICT;

ALTER TABLE public.data_scopes
  ALTER COLUMN property_id TYPE uuid USING NULLIF(property_id, '')::uuid,
  ALTER COLUMN unit_id TYPE uuid USING NULLIF(unit_id, '')::uuid,
  ADD CONSTRAINT data_scopes_property_fk
    FOREIGN KEY (property_id) REFERENCES public.properties(id) ON DELETE RESTRICT,
  ADD CONSTRAINT data_scopes_unit_fk
    FOREIGN KEY (unit_id) REFERENCES public.units(id) ON DELETE RESTRICT;
```

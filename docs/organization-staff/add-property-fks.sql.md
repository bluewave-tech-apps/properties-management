# Follow-Up Migration: Attach Property Foreign Keys

Because `public.properties` does not exist in the live PostgreSQL database as of the initial Organization & Staff module deployment (Round 1 A1 / Round 2 A1), `employee_property_assignments.property_id` and `data_scopes.property_id` are stored as validated `TEXT` columns matching the existing `Property` model's `cuid()` primary key format.

Once `public.properties` is deployed in PostgreSQL, review and run this SQL migration:

```sql
-- Verify no orphaned property_id values exist before adding the FK:
SELECT DISTINCT property_id
FROM public.employee_property_assignments
WHERE property_id NOT IN (SELECT id FROM public.properties);

SELECT DISTINCT property_id
FROM public.data_scopes
WHERE property_id IS NOT NULL
  AND property_id NOT IN (SELECT id FROM public.properties);

-- Attach real referential integrity constraints:
ALTER TABLE public.employee_property_assignments
  ADD CONSTRAINT employee_property_assignments_property_id_fkey
  FOREIGN KEY (property_id) REFERENCES public.properties(id) ON DELETE RESTRICT;

ALTER TABLE public.data_scopes
  ADD CONSTRAINT data_scopes_property_id_fkey
  FOREIGN KEY (property_id) REFERENCES public.properties(id) ON DELETE RESTRICT;
```

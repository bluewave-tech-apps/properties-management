-- Lock down direct PostgREST access via anon/authenticated roles.
-- Server-side Prisma connects as `postgres` (rolbypassrls = true) and continues to work unchanged.
ALTER TABLE "public"."properties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."contact_messages" ENABLE ROW LEVEL SECURITY;

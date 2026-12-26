# Production Deployment Runbook (Single VPS)

## Architecture Summary

- **Edge / Load Balancer**: `traefik:v3.6` terminating HTTPS via Let's Encrypt HTTP-01 (`80` → `443` redirect), active health checks against `/api/ready`, security headers, gzip/brotli compression, and per-IP rate limiting.
- **App Replicas**: **3 replicas** of the Nitro-built TanStack Start server (`node:24-alpine`, non-root user, port `3014`).
- **Backend**: Self-hosted Supabase stack (`properties_backend/docker-compose.yml`) connected over the shared external Docker network `properties-net`.
- **Database Pool Budget**: `3 replicas × DB_POOL_MAX=8 = 24` direct connections to `db:5414`.
- **Admin Security**: Supabase Auth SSR cookies (`app_metadata.role === 'admin'`). Keep `DISABLE_SIGNUP=true` in `properties_backend/.env` in production.

## 1. Prerequisites

1. Point DNS `A` records for `APP_DOMAIN` and `API_DOMAIN` to your VPS public IP.
2. Open firewall ports `22`, `80`, and `443` only (keep `5414`, `8014`, `8025`, and `8080` blocked externally).
3. Populate `properties_backend/volumes/` with your Supabase self-hosting configuration files:
   - `volumes/db/{realtime,webhooks,roles,jwt,_supabase,logs,pooler}.sql`
   - `volumes/api/{kong.yml,kong-entrypoint.sh}`
   - `volumes/pooler/pooler.exs`
   - `volumes/functions/main/`
   - `volumes/snippets/` and `volumes/storage/`
4. In `properties_backend/.env`, set production values including:
   - `DISABLE_SIGNUP=true`
   - `SITE_URL=https://<APP_DOMAIN>`
   - `SUPABASE_PUBLIC_URL=https://<API_DOMAIN>`
   - `API_EXTERNAL_URL=https://<API_DOMAIN>/auth/v1`
   - `API_DOMAIN=<API_DOMAIN>`
   - Strong randomly generated `POSTGRES_PASSWORD`, `JWT_SECRET`, `SECRET_KEY_BASE`, `VAULT_ENC_KEY`, `DASHBOARD_PASSWORD`.

## 2. Create Shared Network & Start Supabase

```bash
docker network create properties-net
docker compose -f properties_backend/docker-compose.yml --env-file properties_backend/.env up -d --pull never
docker compose -f properties_backend/docker-compose.yml ps
```

Wait until `db`, `kong`, `auth`, `rest`, `storage`, and `studio` show `healthy`.

## 3. Configure Production Env & Deploy App Stack

```bash
cp .env.prod.example .env.prod
# Fill APP_DOMAIN, API_DOMAIN, ACME_EMAIL, DATABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

The `migrate` job runs `prisma migrate deploy` first; only after it succeeds do all 3 `app` replicas boot.

## 4. Bootstrap First Admin Account

Run once against Kong's loopback port (or via SSH tunnel):

```bash
SUPABASE_URL=http://127.0.0.1:8014 \
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY> \
ADMIN_EMAIL=admin@yourdomain.com \
ADMIN_PASSWORD='<12+ char strong password>' \
pnpm auth:bootstrap-admin
```

## 5. Secure Access to Internal Dashboards (SSH Tunnel)

Traefik Dashboard and Supabase Studio are **never exposed publicly**. Tunnel them from your workstation:

```bash
ssh -L 8080:127.0.0.1:8080 -L 8014:127.0.0.1:8014 -L 8025:127.0.0.1:8025 user@your-vps
```

- Traefik dashboard: `http://127.0.0.1:8080`
- Supabase Studio: `http://127.0.0.1:8014`
- Mailpit UI: `http://127.0.0.1:8025`

## 6. Scaling & Rolling Updates

- Adjust replica count:
  ```bash
  docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --scale app=4
  ```
  Keep `(replicas × DB_POOL_MAX) + 40 < Postgres max_connections`.
- Optional Redis profile (in `properties_backend`):
  ```bash
  docker compose -f properties_backend/docker-compose.yml --env-file properties_backend/.env --profile security up -d --pull never
  ```
- Inspect health and logs:
  ```bash
  docker compose -f docker-compose.prod.yml ps
  docker compose -f docker-compose.prod.yml logs -f traefik app
  ```

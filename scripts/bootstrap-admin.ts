import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

/**
 * Bootstraps or promotes an admin user in Supabase Auth with `app_metadata.role = 'admin'`.
 *
 * Usage:
 *   $env:SUPABASE_URL="http://127.0.0.1:8014"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="..."
 *   $env:ADMIN_EMAIL="admin@example.com"
 *   $env:ADMIN_PASSWORD="a-very-strong-password"
 *   pnpm auth:bootstrap-admin
 */
async function main() {
  const url = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const email = process.env.ADMIN_EMAIL?.trim()
  const password = process.env.ADMIN_PASSWORD

  if (!url || !serviceKey || !email || !password) {
    console.error(
      'Missing required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD',
    )
    process.exit(1)
  }

  if (password.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters long.')
    process.exit(1)
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: listData, error: listError } =
    await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    })
  if (listError) {
    throw listError
  }

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  )

  if (existing) {
    const { error } = await supabase.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      app_metadata: { ...existing.app_metadata, role: 'admin' },
    })
    if (error) throw error
    console.log(
      `Updated existing user ${email} (${existing.id}) with app_metadata.role='admin'.`,
    )
    return
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: 'admin' },
  })
  if (error) throw error
  console.log(
    `Created admin user ${email} (${data.user.id}) with app_metadata.role='admin'.`,
  )
}

main().catch((err) => {
  console.error('Failed to bootstrap admin user:', err)
  process.exit(1)
})

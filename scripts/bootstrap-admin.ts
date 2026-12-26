import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { PrismaClient } from '../src/generated/prisma/client'

/**
 * Bootstraps or promotes a Platform Super Admin in Supabase Auth AND in the
 * database-backed RBAC tables (`user_profiles` + `role_assignments`).
 *
 * Usage:
 *   $env:SUPABASE_URL="http://127.0.0.1:8014"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="..."
 *   $env:DATABASE_URL="postgresql://..."
 *   $env:ADMIN_EMAIL="admin@example.com"
 *   $env:ADMIN_PASSWORD="a-very-strong-password"
 *   pnpm auth:bootstrap-admin
 */
async function main() {
  const url = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  const displayName = process.env.ADMIN_DISPLAY_NAME?.trim() || 'Platform Super Admin'

  if (!url || !serviceKey || !dbUrl || !email || !password) {
    console.error(
      'Missing required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD',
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

  const { data: listData, error: listError } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  })
  if (listError) throw listError

  let authUser = listData.users.find((u) => u.email?.toLowerCase() === email)
  if (authUser) {
    const { data, error } = await supabase.auth.admin.updateUserById(authUser.id, {
      password,
      email_confirm: true,
    })
    if (error) throw error
    authUser = data.user
    console.log(`Updated existing Supabase Auth user ${email} (${authUser.id}).`)
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (error) throw error
    authUser = data.user
    console.log(`Created Supabase Auth user ${email} (${authUser.id}).`)
  }

  const pool = new Pool({ connectionString: dbUrl })
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

  try {
    const superRole = await prisma.role.findFirst({
      where: { scopeType: 'PLATFORM', companyId: null, code: 'platform_super_admin' },
    })
    if (!superRole) {
      throw new Error('Role `platform_super_admin` not found. Run `pnpm db:seed` first.')
    }

    const profile = await prisma.userProfile.upsert({
      where: { authUserId: authUser.id },
      update: {
        email,
        displayName,
        accountStatus: 'ACTIVE',
        isVerified: true,
      },
      create: {
        authUserId: authUser.id,
        email,
        displayName,
        accountStatus: 'ACTIVE',
        isVerified: true,
      },
    })

    const existingAssign = await prisma.roleAssignment.findFirst({
      where: {
        userProfileId: profile.id,
        roleId: superRole.id,
        companyId: null,
        status: 'ACTIVE',
      },
    })

    if (!existingAssign) {
      await prisma.roleAssignment.create({
        data: {
          userProfileId: profile.id,
          roleId: superRole.id,
          companyId: null,
          effectiveFrom: new Date(),
          status: 'ACTIVE',
          reason: 'Bootstrap Platform Super Admin',
        },
      })

      await prisma.auditLog.create({
        data: {
          actorUserProfileId: profile.id,
          actorEmail: email,
          action: 'rbac.role.assign',
          module: 'rbac',
          entityType: 'role_assignment',
          newValues: { roleCode: 'platform_super_admin', email },
          reason: 'Initial platform super admin bootstrap',
        },
      })
    }

    console.log(`Bootstrapped DB RBAC Platform Super Admin: ${email} (profile ${profile.id}).`)
  } finally {
    await prisma.$disconnect()
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Failed to bootstrap admin user:', err)
  process.exit(1)
})

import { createHash, randomBytes } from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getAuthEnv, getServerEnv } from '@/core/env'
import { getPrisma } from '@/core/db/prisma'
import { requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { invalidateUserAuthzCache } from '@/modules/rbac/infrastructure/prisma-authorization-service'

const UuidSchema = z.string().uuid()
const AccountStatusEnum = z.enum(['ACTIVE', 'INVITED', 'SUSPENDED', 'LOCKED', 'DEACTIVATED'])

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex')
}

export const listUsersFn = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().optional(), status: AccountStatusEnum.optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requirePermission('identity.user.view')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) =>
        tx.userProfile.findMany({
          where: {
            ...(data?.status ? { accountStatus: data.status } : {}),
            ...(data?.q
              ? {
                  OR: [
                    { email: { contains: data.q, mode: 'insensitive' as const } },
                    { displayName: { contains: data.q, mode: 'insensitive' as const } },
                  ],
                }
              : {}),
          },
          include: {
            employeeLinks: {
              where: { isActive: true },
              include: { employee: { select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true, status: true } } },
            },
            roleAssignments: {
              where: { status: 'ACTIVE' },
              include: { role: { select: { id: true, code: true, nameEn: true, nameAr: true, scopeType: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
    )
  })

export const getUserProfileFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('identity.user.view')
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const user = await tx.userProfile.findUnique({
          where: { id: data.id },
          include: {
            employeeLinks: {
              include: {
                company: { select: { legalNameEn: true, legalNameAr: true, code: true } },
                employee: { select: { id: true, employeeNumber: true, fullNameEn: true, fullNameAr: true, jobTitleEn: true, jobTitleAr: true, status: true } },
              },
              orderBy: { linkedAt: 'desc' },
            },
            roleAssignments: {
              include: {
                role: true,
                company: { select: { legalNameEn: true, legalNameAr: true, code: true } },
                scopes: { include: { dataScope: true } },
              },
              orderBy: { createdAt: 'desc' },
            },
            permissionOverrides: {
              include: { permission: true },
              orderBy: { createdAt: 'desc' },
            },
          },
        })
        if (!user) throw AppError.notFound('User account not found.')
        const accessHistory = await tx.auditLog.findMany({
          where: { actorUserProfileId: data.id },
          orderBy: { createdAt: 'desc' },
          take: 30,
        })
        return { user, accessHistory }
      },
    )
  })

export const listInvitationsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const ctx = await requirePermission('identity.user.view')
  return withRlsContext(
    {
      userProfileId: ctx.userProfileId,
      companyId: ctx.activeCompanyId,
      isPlatformAdmin: ctx.isPlatformAdmin,
    },
    async (tx) =>
      tx.userInvitation.findMany({
        where: ctx.isPlatformAdmin ? {} : ctx.activeCompanyId ? { companyId: ctx.activeCompanyId } : {},
        include: {
          company: { select: { legalNameEn: true, code: true } },
          employee: { select: { employeeNumber: true, fullNameEn: true } },
          invitedBy: { select: { email: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
  )
})

export const inviteUserFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      email: z.string().trim().email().transform((v) => v.toLowerCase()),
      employeeId: UuidSchema.optional().or(z.literal('')),
      roleIds: z.array(UuidSchema).default([]),
      expiresInHours: z.number().int().min(1).max(720).default(72),
      idempotencyKey: z.string().trim().min(8).max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('identity.user.invite')
    const idempKey = data.idempotencyKey ?? `inv-${ctx.activeCompanyId ?? 'platform'}-${data.email}-${new Date().toISOString().slice(0, 13)}`
    const prisma = getPrisma()

    const existing = await prisma.userInvitation.findUnique({ where: { idempotencyKey: idempKey } })
    if (existing) {
      return {
        invitationId: existing.id,
        status: existing.status,
        reused: true,
        acceptUrl: null as string | null,
      }
    }

    const rawToken = randomBytes(32).toString('hex')
    const tokenHash = hashToken(rawToken)
    const expiresAt = new Date(Date.now() + data.expiresInHours * 3_600_000)

    const invite = await withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const created = await tx.userInvitation.create({
          data: {
            companyId: ctx.activeCompanyId,
            employeeId: data.employeeId || null,
            email: data.email,
            invitedByUserId: ctx.userProfileId,
            tokenHash,
            idempotencyKey: idempKey,
            roleIds: data.roleIds,
            status: 'PENDING',
            expiresAt,
          },
        })
        await recordAuditEvent(tx, {
          companyId: ctx.activeCompanyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'identity.user.invite',
          module: 'identity',
          entityType: 'user_invitation',
          entityId: created.id,
          newValues: { email: data.email, expiresAt: expiresAt.toISOString(), roleCount: data.roleIds.length },
        })
        return created
      },
    )

    const appUrl = getServerEnv().APP_URL.replace(/\/$/, '')
    const acceptUrl = `${appUrl}/accept-invite?token=${rawToken}`

    // Try sending via Supabase Admin invite API when service role key is configured
    try {
      const authEnv = getAuthEnv()
      if (authEnv.SUPABASE_SERVICE_ROLE_KEY) {
        const supa = createClient(authEnv.SUPABASE_URL, authEnv.SUPABASE_SERVICE_ROLE_KEY, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
        await supa.auth.admin.inviteUserByEmail(data.email, { redirectTo: acceptUrl })
      }
    } catch {
      // Graceful fallback: return copyable acceptUrl so local/offline SMTP never blocks onboarding
    }

    return { invitationId: invite.id, status: invite.status, reused: false, acceptUrl }
  })

export const revokeInvitationFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('identity.user.revoke_invitation')
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const updated = await tx.userInvitation.update({
          where: { id: data.id },
          data: { status: 'REVOKED', revokedAt: new Date() },
        })
        await recordAuditEvent(tx, {
          companyId: updated.companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'identity.user.revoke_invitation',
          module: 'identity',
          entityType: 'user_invitation',
          entityId: updated.id,
        })
        return { ok: true as const }
      },
    )
  })

export const acceptInvitationFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      token: z.string().min(20),
      displayName: z.string().trim().min(2).max(160),
      password: z.string().min(12, 'Password must be at least 12 characters'),
    }),
  )
  .handler(async ({ data }) => {
    const prisma = getPrisma()
    const tokenHash = hashToken(data.token)
    const invite = await prisma.userInvitation.findUnique({ where: { tokenHash } })
    if (!invite || invite.status !== 'PENDING') {
      throw AppError.domain('INVITATION_INVALID', 'This invitation link is invalid or already used.')
    }
    if (invite.expiresAt.getTime() < Date.now()) {
      await prisma.userInvitation.update({ where: { id: invite.id }, data: { status: 'EXPIRED' } })
      throw AppError.domain('INVITATION_EXPIRED', 'This invitation link has expired.')
    }

    const authEnv = getAuthEnv()
    if (!authEnv.SUPABASE_SERVICE_ROLE_KEY) {
      throw AppError.internal('Auth service role key is not configured for onboarding.')
    }
    const supa = createClient(authEnv.SUPABASE_URL, authEnv.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: createdAuth, error } = await supa.auth.admin.createUser({
      email: invite.email,
      password: data.password,
      email_confirm: true,
    })
    if (error || !createdAuth.user) {
      throw AppError.conflict(error?.message ?? 'Could not create authentication identity.')
    }

    await prisma.$transaction(async (tx) => {
      const profile = await tx.userProfile.upsert({
        where: { authUserId: createdAuth.user.id },
        update: { displayName: data.displayName, accountStatus: 'ACTIVE', isVerified: true },
        create: {
          authUserId: createdAuth.user.id,
          email: invite.email,
          displayName: data.displayName,
          accountStatus: 'ACTIVE',
          isVerified: true,
        },
      })

      if (invite.companyId && invite.employeeId) {
        await tx.employeeUserLink.create({
          data: {
            companyId: invite.companyId,
            employeeId: invite.employeeId,
            userProfileId: profile.id,
            linkedByUserId: invite.invitedByUserId,
          },
        })
      }

      for (const roleId of invite.roleIds) {
        const role = await tx.role.findUnique({ where: { id: roleId } })
        if (!role) continue
        await tx.roleAssignment.create({
          data: {
            userProfileId: profile.id,
            roleId: role.id,
            companyId: role.scopeType === 'PLATFORM' ? null : role.companyId,
            effectiveFrom: new Date(),
            status: 'ACTIVE',
            assignedByUserId: invite.invitedByUserId,
            reason: 'Assigned during invitation acceptance',
          },
        })
      }

      await tx.userInvitation.update({
        where: { id: invite.id },
        data: { status: 'ACCEPTED', acceptedAt: new Date(), acceptedUserProfileId: profile.id },
      })

      await recordAuditEvent(tx, {
        companyId: invite.companyId,
        actorUserProfileId: profile.id,
        actorEmail: invite.email,
        action: 'identity.invitation.accept',
        module: 'identity',
        entityType: 'user_invitation',
        entityId: invite.id,
      })
    })

    return { ok: true as const, email: invite.email }
  })

export const changeUserStatusFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      userProfileId: UuidSchema,
      accountStatus: AccountStatusEnum,
      reason: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const needed = data.accountStatus === 'ACTIVE' ? 'identity.user.activate' : data.accountStatus === 'LOCKED' ? 'identity.user.lock' : 'identity.user.suspend'
    const ctx = await requirePermission(needed)
    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId: ctx.activeCompanyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const before = await tx.userProfile.findUnique({ where: { id: data.userProfileId } })
        if (!before) throw AppError.notFound('User not found.')
        await tx.userProfile.update({
          where: { id: data.userProfileId },
          data: {
            accountStatus: data.accountStatus,
            suspendedAt: data.accountStatus === 'SUSPENDED' ? new Date() : null,
            suspendedReason: data.accountStatus === 'SUSPENDED' ? (data.reason ?? null) : null,
          },
        })
        invalidateUserAuthzCache(data.userProfileId)
        await recordAuditEvent(tx, {
          companyId: ctx.activeCompanyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: needed,
          module: 'identity',
          entityType: 'user_profile',
          entityId: data.userProfileId,
          previousValues: { accountStatus: before.accountStatus },
          newValues: { accountStatus: data.accountStatus },
          reason: data.reason,
        })
        return { ok: true as const }
      },
    )
  })

export const linkEmployeeToUserFn = createServerFn({ method: 'POST' })
  .validator(z.object({ employeeId: UuidSchema, userProfileId: UuidSchema }))
  .handler(async ({ data }) => {
    const ctx = await requirePermission('identity.user.link_employee')
    if (!ctx.activeCompanyId) throw AppError.domain('SCOPE_OUTSIDE_COMPANY', 'Select a company first.')
    const companyId = ctx.activeCompanyId

    return withRlsContext(
      { userProfileId: ctx.userProfileId, companyId, isPlatformAdmin: ctx.isPlatformAdmin },
      async (tx) => {
        const dup = await tx.employeeUserLink.findFirst({
          where: { OR: [{ employeeId: data.employeeId, isActive: true }, { companyId, userProfileId: data.userProfileId, isActive: true }] },
        })
        if (dup) throw AppError.domain('USER_ALREADY_LINKED', 'Employee or user account is already actively linked in this company.')
        const link = await tx.employeeUserLink.create({
          data: {
            companyId,
            employeeId: data.employeeId,
            userProfileId: data.userProfileId,
            linkedByUserId: ctx.userProfileId,
          },
        })
        invalidateUserAuthzCache(data.userProfileId)
        await recordAuditEvent(tx, {
          companyId,
          actorUserProfileId: ctx.userProfileId,
          actorEmail: ctx.email,
          action: 'identity.user.link_employee',
          module: 'identity',
          entityType: 'employee_user_link',
          entityId: link.id,
          newValues: { employeeId: data.employeeId, userProfileId: data.userProfileId },
        })
        return link
      },
    )
  })

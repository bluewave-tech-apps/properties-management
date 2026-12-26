import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireAuthenticatedContext, requirePermission } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { normalizePageRequest, pageOffset, toPage } from '@/shared'

export const listAuditLogsFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      module: z.string().optional(),
      entityType: z.string().optional(),
      entityId: z.string().optional(),
      action: z.string().optional(),
      q: z.string().optional(),
      page: z.number().int().min(1).optional(),
      pageSize: z.number().int().min(1).max(100).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requirePermission('audit.log.view')
    const req = normalizePageRequest({ page: data.page, pageSize: data.pageSize ?? 20 })

    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const where = {
          ...(ctx.isPlatformAdmin ? {} : ctx.activeCompanyId ? { companyId: ctx.activeCompanyId } : {}),
          ...(data.module ? { module: data.module } : {}),
          ...(data.entityType ? { entityType: data.entityType } : {}),
          ...(data.entityId ? { entityId: data.entityId } : {}),
          ...(data.action ? { action: { contains: data.action, mode: 'insensitive' as const } } : {}),
          ...(data.q
            ? {
                OR: [
                  { action: { contains: data.q, mode: 'insensitive' as const } },
                  { actorEmail: { contains: data.q, mode: 'insensitive' as const } },
                  { entityType: { contains: data.q, mode: 'insensitive' as const } },
                  { reason: { contains: data.q, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        }

        const [rows, total] = await Promise.all([
          tx.auditLog.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: pageOffset(req),
            take: req.pageSize,
          }),
          tx.auditLog.count({ where }),
        ])

        return toPage(
          rows.map((r) => ({
            id: r.id,
            companyId: r.companyId,
            actorEmail: r.actorEmail,
            action: r.action,
            module: r.module,
            entityType: r.entityType,
            entityId: r.entityId,
            previousValues: r.previousValues,
            newValues: r.newValues,
            reason: r.reason,
            correlationId: r.correlationId,
            createdAt: r.createdAt.toISOString(),
          })),
          total,
          req,
        )
      },
    )
  })

export const listMyNotificationsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ unreadOnly: z.boolean().optional() }).optional())
  .handler(async ({ data }) => {
    const ctx = await requireAuthenticatedContext()
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const items = await tx.notification.findMany({
          where: {
            recipientUserProfileId: ctx.userProfileId,
            ...(data?.unreadOnly ? { isRead: false } : {}),
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        })
        const unreadCount = await tx.notification.count({
          where: { recipientUserProfileId: ctx.userProfileId, isRead: false },
        })
        return {
          unreadCount,
          items: items.map((n) => ({
            id: n.id,
            category: n.category,
            titleEn: n.titleEn,
            titleAr: n.titleAr,
            bodyEn: n.bodyEn,
            bodyAr: n.bodyAr,
            actionUrl: n.actionUrl,
            isRead: n.isRead,
            createdAt: n.createdAt.toISOString(),
          })),
        }
      },
    )
  })

export const markNotificationReadFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }))
  .handler(async ({ data }) => {
    const ctx = await requireAuthenticatedContext()
    return withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        if (data.all) {
          await tx.notification.updateMany({
            where: { recipientUserProfileId: ctx.userProfileId, isRead: false },
            data: { isRead: true, readAt: new Date() },
          })
        } else if (data.id) {
          await tx.notification.updateMany({
            where: { id: data.id, recipientUserProfileId: ctx.userProfileId },
            data: { isRead: true, readAt: new Date() },
          })
        }
        return { ok: true as const }
      },
    )
  })

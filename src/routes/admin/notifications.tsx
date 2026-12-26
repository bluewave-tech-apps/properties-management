import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Bell, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { formatDateTime, getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listMyNotificationsFn, markNotificationReadFn } from '@/modules/audit/interface/server-fns'

export const Route = createFileRoute('/admin/notifications')({
  component: NotificationsPage,
})

function NotificationsPage() {
  const { t } = useTranslation(['governance', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('notifications.title')} — ${siteName}`)

  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys.notifications(false),
    queryFn: () => listMyNotificationsFn({ data: {} }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitle')}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={async () => {
              await markNotificationReadFn({ data: { all: true } })
              await queryClient.invalidateQueries({ queryKey: ['notifications'] })
            }}
          >
            <CheckCheck className="h-4 w-4" />
            {t('app.markAllRead', { ns: 'common' })}
          </Button>
        }
      />
      {query.data?.items.length ? (
        <div className="space-y-2">
          {query.data.items.map((n) => (
            <Card
              key={n.id}
              className={n.isRead ? 'opacity-75' : 'border-cobalt/35 bg-surface-subtle/30'}
            >
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {pickLocalized(n.titleEn, n.titleAr, locale)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {pickLocalized(n.bodyEn, n.bodyAr, locale)}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-subtle">
                    {formatDateTime(n.createdAt, locale)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {n.actionUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <Link to={n.actionUrl}>{t('notifications.open')}</Link>
                    </Button>
                  )}
                  {!n.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await markNotificationReadFn({ data: { id: n.id } })
                        await queryClient.invalidateQueries({ queryKey: ['notifications'] })
                      }}
                    >
                      {t('notifications.markRead')}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={t('notifications.emptyTitle')}
          description={t('notifications.emptyDescription')}
        />
      )}
    </div>
  )
}

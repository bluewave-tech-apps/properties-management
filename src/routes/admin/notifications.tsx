import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Bell, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { queryKeys } from '@/core/query/query-keys'
import { listMyNotificationsFn, markNotificationReadFn } from '@/modules/audit/interface/server-fns'

export const Route = createFileRoute('/admin/notifications')({
  component: NotificationsPage,
})

function NotificationsPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language.startsWith('ar')
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: queryKeys.notifications(false), queryFn: () => listMyNotificationsFn({ data: {} }) })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.notifications')}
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
            {t('app.markAllRead')}
          </Button>
        }
      />
      {query.data?.items.length ? (
        <div className="space-y-2">
          {query.data.items.map((n) => (
            <Card key={n.id} className={n.isRead ? 'opacity-75' : 'border-emerald-600/30 bg-emerald-50/30'}>
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="text-sm font-semibold text-emerald-950">{isAr ? n.titleAr : n.titleEn}</p>
                  <p className="mt-0.5 text-xs text-emerald-900/70">{isAr ? n.bodyAr : n.bodyEn}</p>
                  <p className="mt-1 text-[11px] text-emerald-900/50">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  {n.actionUrl && <Button variant="outline" size="sm" asChild><Link to={n.actionUrl}>Open</Link></Button>}
                  {!n.isRead && (
                    <Button size="sm" variant="ghost" onClick={async () => { await markNotificationReadFn({ data: { id: n.id } }); await queryClient.invalidateQueries({ queryKey: ['notifications'] }) }}>
                      Mark read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={<Bell className="h-5 w-5" />} title="All caught up" description="You have no notifications." />
      )}
    </div>
  )
}

import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, getSiteName, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listApprovalsFn, reviewApprovalFn } from '@/modules/employees/interface/server-fns'

export const Route = createFileRoute('/admin/approvals')({
  component: ApprovalsPage,
})

function ApprovalsPage() {
  const { t } = useTranslation(['governance', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('approvals.title')} — ${siteName}`)

  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys.approvals(adminUser.activeCompanyId),
    queryFn: () => listApprovalsFn({ data: {} }),
  })

  const decide = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await reviewApprovalFn({ data: { id, decision } })
      await queryClient.invalidateQueries({ queryKey: ['approvals'] })
      toast.success(
        decision === 'APPROVED' ? t('approvals.approvedToast') : t('approvals.rejectedToast'),
      )
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('approvals.title')} subtitle={t('approvals.subtitle')} />
      {query.data?.length ? (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('approvals.type')}</TableHead>
                <TableHead>{t('approvals.requestedBy')}</TableHead>
                <TableHead>{t('approvals.date')}</TableHead>
                <TableHead>{t('approvals.status')}</TableHead>
                <TableHead>{t('approvals.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs font-semibold" dir="ltr">
                    {r.requestType}
                  </TableCell>
                  <TableCell className="text-xs" dir="ltr">
                    {r.requestedBy.email}
                  </TableCell>
                  <TableCell className="text-xs">{formatDateTime(r.createdAt, locale)}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell>
                    {r.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => decide(r.id, 'APPROVED')}>
                          {t('approvals.approve')}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => decide(r.id, 'REJECTED')}>
                          {t('approvals.reject')}
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title={t('approvals.emptyTitle')}
          description={t('approvals.emptyDescription')}
        />
      )}
    </div>
  )
}

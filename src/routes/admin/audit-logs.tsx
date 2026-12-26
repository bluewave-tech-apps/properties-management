import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatInteger, getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listAuditLogsFn } from '@/modules/audit/interface/server-fns'

export const Route = createFileRoute('/admin/audit-logs')({
  component: AuditLogsPage,
})

function AuditLogsPage() {
  const { t } = useTranslation(['governance', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('auditLogs.title')} — ${siteName}`)

  const { adminUser } = Route.useRouteContext()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: queryKeys.auditLogs(adminUser.activeCompanyId, { q, page }),
    queryFn: () => listAuditLogsFn({ data: { q: q || undefined, page, pageSize: 20 } }),
  })

  return (
    <div className="space-y-6">
      <PageHeader title={t('auditLogs.title')} subtitle={t('auditLogs.subtitle')} />
      <Input
        placeholder={t('auditLogs.searchPlaceholder')}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setPage(1)
        }}
        className="max-w-md"
      />
      <div className="rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('auditLogs.timestamp')}</TableHead>
              <TableHead>{t('auditLogs.action')}</TableHead>
              <TableHead>{t('auditLogs.actor')}</TableHead>
              <TableHead>{t('auditLogs.entity')}</TableHead>
              <TableHead>{t('auditLogs.reason')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data?.items.length ? (
              query.data.items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap text-xs">
                    {formatDateTime(a.createdAt, locale)}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold text-foreground" dir="ltr">
                    {a.action}
                  </TableCell>
                  <TableCell className="text-xs" dir={a.actorEmail ? 'ltr' : undefined}>
                    {a.actorEmail ?? t('auditLogs.system')}
                  </TableCell>
                  <TableCell className="text-xs" dir="ltr">
                    {a.entityType}
                    {a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ''}
                  </TableCell>
                  <TableCell className="text-xs">{a.reason ?? '—'}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                  {t('auditLogs.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {(query.data?.totalPages ?? 1) > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {t('app.previous', { ns: 'common' })}
          </Button>
          <span className="text-xs">
            {t('app.page', {
              ns: 'common',
              page: formatInteger(page, locale),
              total: formatInteger(query.data?.totalPages ?? 1, locale),
            })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= (query.data?.totalPages ?? 1)}
            onClick={() => setPage(page + 1)}
          >
            {t('app.next', { ns: 'common' })}
          </Button>
        </div>
      )}
    </div>
  )
}

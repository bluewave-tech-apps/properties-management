import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatInteger, getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listCompaniesFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/companies/')({
  component: CompaniesListPage,
})

function CompaniesListPage() {
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  useLocalizedDocumentTitle(
    `${t('companies.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const query = useQuery({
    queryKey: queryKeys.companies({ q: search, page }),
    queryFn: () => listCompaniesFn({ data: { q: search || undefined, page, pageSize: 15 } }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('companies.title')}
        subtitle={t('companies.subtitle')}
        actions={
          <Button asChild>
            <Link to="/admin/organization/companies/new" className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t('createCompany')}
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder={t('app.search', { ns: 'common' })}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="max-w-sm"
        />
      </div>

      {query.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-surface-subtle" />
      ) : query.data?.items.length ? (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('companyCode')}</TableHead>
                <TableHead>{t('app.name', { ns: 'common' })}</TableHead>
                <TableHead>{t('companyType')}</TableHead>
                <TableHead>{t('country')}</TableHead>
                <TableHead>{t('currency')}</TableHead>
                <TableHead>{t('companies.branchesEmps')}</TableHead>
                <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                <TableHead>{t('app.actions', { ns: 'common' })}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((c) => {
                const primaryName = pickLocalized(c.legalNameEn, c.legalNameAr, locale)
                const secondaryName = locale === 'AR' ? c.legalNameEn : c.legalNameAr
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs font-semibold" dir="ltr">
                      {c.code}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{primaryName}</div>
                      {secondaryName && secondaryName !== primaryName && (
                        <div className="text-xs text-muted-foreground">{secondaryName}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {t(`companyTypes.${c.companyType}` as never, {
                        defaultValue: c.companyType.replace('_', ' '),
                      })}
                    </TableCell>
                    <TableCell className="text-xs">
                      {pickLocalized(c.country.nameEn, c.country.nameAr, locale)}
                    </TableCell>
                    <TableCell className="text-xs font-medium" dir="ltr">
                      {c.currency.code}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatInteger(c._count.branches, locale)} / {formatInteger(c._count.employees, locale)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={c.status} />
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/admin/organization/companies/$id"
                        params={{ id: c.id }}
                        className="text-xs font-medium text-cobalt hover:underline"
                      >
                        {t('companies.viewEdit')}
                      </Link>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title={t('companies.emptyTitle')}
          description={t('companies.emptyDescription')}
          action={
            <Button asChild>
              <Link to="/admin/organization/companies/new">{t('createCompany')}</Link>
            </Button>
          }
        />
      )}

      {(query.data?.totalPages ?? 1) > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('app.previous', { ns: 'common' })}
          </Button>
          <span className="text-xs text-muted-foreground">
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

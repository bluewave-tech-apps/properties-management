import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatInteger, getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getBranchFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/branches/$id')({
  component: BranchDetailsPage,
})

function BranchDetailsPage() {
  const { id } = Route.useParams()
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const query = useQuery({ queryKey: queryKeys.branch(id), queryFn: () => getBranchFn({ data: { id } }) })
  const b = query.data

  const pageTitle = b
    ? `${pickLocalized(b.nameEn, b.nameAr, locale)} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`
    : `${t('branches.details.pageTitle')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`

  useLocalizedDocumentTitle(pageTitle)

  if (query.isLoading) return <div className="h-48 animate-pulse rounded-xl bg-surface-subtle" />
  if (!b) return <div className="text-sm text-red-700">{t('branches.notFound')}</div>

  const primaryName = pickLocalized(b.nameEn, b.nameAr, locale)
  const secondaryName = locale === 'AR' ? b.nameEn : b.nameAr
  const typeLabel = t(`branchTypes.${b.branchType}` as never, { defaultValue: b.branchType })

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${primaryName} (${b.code})`}
        subtitle={`${secondaryName && secondaryName !== primaryName ? `${secondaryName} · ` : ''}${typeLabel}${b.isHeadOffice ? ` · ${t('branches.details.headOfficeTag')}` : ''}`}
        actions={
          <>
            <StatusBadge status={b.status} />
            <Button variant="outline" size="sm" asChild>
              <Link to="/admin/organization/branches">{t('app.back', { ns: 'common' })}</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('branches.details.branchInfo')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('branches.details.countryCity')}</span>
              <span>
                {pickLocalized(b.country.nameEn, b.country.nameAr, locale)}
                {b.city ? ` / ${pickLocalized(b.city.nameEn, b.city.nameAr, locale)}` : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('app.address', { ns: 'common' })}</span>
              <span>{b.addressLine1 ?? '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('branches.details.emailPhone')}</span>
              <span dir="ltr">
                {b.email ?? '—'} / {b.phone ?? '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('branches.manager')}</span>
              <span>
                {b.manager
                  ? pickLocalized(b.manager.fullNameEn, b.manager.fullNameAr, locale)
                  : t('branches.details.unassigned')}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t('branches.details.departmentsCount', {
                count: formatInteger(b.departments.length, locale),
              })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {b.departments.length ? (
              b.departments.map((d) => (
                <div key={d.id} className="flex items-center justify-between">
                  <span>{pickLocalized(d.nameEn, d.nameAr, locale)}</span>
                  <StatusBadge status={d.status} />
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">{t('branches.details.noDepartments')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t('branches.details.employeeDirectory', {
              count: formatInteger(b.primaryEmployees.length, locale),
            })}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{t('app.name', { ns: 'common' })}</TableHead>
                <TableHead>{t('branches.details.jobTitle')}</TableHead>
                <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {b.primaryEmployees.length ? (
                b.primaryEmployees.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {e.employeeNumber}
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/admin/employees/$id"
                        params={{ id: e.id }}
                        className="font-medium text-cobalt hover:underline"
                      >
                        {pickLocalized(e.fullNameEn, e.fullNameAr, locale)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{pickLocalized(e.jobTitleEn, e.jobTitleAr, locale)}</TableCell>
                    <TableCell>
                      <StatusBadge status={e.status} />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                    {t('branches.details.noEmployees')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

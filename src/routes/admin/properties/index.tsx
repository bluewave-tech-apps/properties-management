import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatInteger, getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listPropertyTypesFn } from '@/modules/properties/interface/pm-catalog-fns'
import { listBranchesFn } from '@/modules/organization/interface/server-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/')({
  component: AdminPropertiesListPage,
})

const LIFECYCLE_STATUSES = [
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'INACTIVE',
  'UNDER_MAINTENANCE',
  'REJECTED',
  'ARCHIVED',
] as const

function AdminPropertiesListPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('list.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const [q, setQ] = useState('')
  const [branchId, setBranchId] = useState('')
  const [propertyTypeId, setPropertyTypeId] = useState('')
  const [managementType, setManagementType] = useState('')
  const [lifecycleStatus, setLifecycleStatus] = useState('')
  const [page, setPage] = useState(1)

  const filters = {
    q: q || undefined,
    branchId: branchId || undefined,
    propertyTypeId: propertyTypeId || undefined,
    managementType: (managementType || undefined) as 'COMPANY_OWNED' | 'MANAGED_ON_BEHALF' | undefined,
    lifecycleStatus: (lifecycleStatus || undefined) as (typeof LIFECYCLE_STATUSES)[number] | undefined,
    page,
    pageSize: 20,
  }

  const listQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, filters),
    queryFn: () => listPmPropertiesFn({ data: filters }),
  })
  const typesQ = useQuery({
    queryKey: queryKeys.pmTypes(adminUser.activeCompanyId),
    queryFn: () => listPropertyTypesFn(),
  })
  const branchesQ = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId),
    queryFn: () => listBranchesFn({ data: {} }),
  })

  const managementLabels = t('enums.managementType', { returnObjects: true }) as Record<string, string>
  const lifecycleLabels = t('enums.lifecycleStatus', { returnObjects: true }) as Record<string, string>
  const approvalLabels = t('enums.approvalStatus', { returnObjects: true }) as Record<string, string>
  const totalPages = listQ.data?.totalPages ?? 1

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('list.title')}
        subtitle={t('list.subtitle', { count: formatInteger(listQ.data?.total ?? 0, locale) })}
        actions={
          hasClientPermission(adminUser, 'properties.property.create') && (
            <Button asChild className="gap-1.5">
              <Link to="/admin/properties/new">
                <Plus className="h-4 w-4" />
                {t('list.registerProperty')}
              </Link>
            </Button>
          )
        }
      />

      <div className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          placeholder={t('list.searchPlaceholder')}
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1) }}
        />
        <select
          className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
          value={branchId}
          onChange={(e) => { setBranchId(e.target.value); setPage(1) }}
        >
          <option value="">{t('list.allBranches')}</option>
          {branchesQ.data?.map((b) => (
            <option key={b.id} value={b.id}>{pickLocalized(b.nameEn, b.nameAr, locale)}</option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
          value={propertyTypeId}
          onChange={(e) => { setPropertyTypeId(e.target.value); setPage(1) }}
        >
          <option value="">{t('list.allTypes')}</option>
          {typesQ.data?.map((item) => (
            <option key={item.id} value={item.id}>{pickLocalized(item.nameEn, item.nameAr, locale)}</option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
          value={managementType}
          onChange={(e) => { setManagementType(e.target.value); setPage(1) }}
        >
          <option value="">{t('list.allManagementTypes')}</option>
          <option value="COMPANY_OWNED">{t('enums.managementType.COMPANY_OWNED')}</option>
          <option value="MANAGED_ON_BEHALF">{t('enums.managementType.MANAGED_ON_BEHALF')}</option>
        </select>
        <select
          className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
          value={lifecycleStatus}
          onChange={(e) => { setLifecycleStatus(e.target.value); setPage(1) }}
        >
          <option value="">{t('list.anyLifecycleStatus')}</option>
          {LIFECYCLE_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`enums.lifecycleStatus.${s}`)}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('list.columns.code')}</TableHead>
              <TableHead>{t('list.columns.property')}</TableHead>
              <TableHead>{t('list.columns.branch')}</TableHead>
              <TableHead>{t('list.columns.type')}</TableHead>
              <TableHead>{t('list.columns.management')}</TableHead>
              <TableHead>{t('list.columns.structure')}</TableHead>
              <TableHead>{t('list.columns.status')}</TableHead>
              <TableHead>{t('list.columns.published')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(listQ.data?.items ?? []).length > 0 ? (
              listQ.data?.items.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs font-semibold text-tint-teal-ink" dir="ltr">{p.code}</TableCell>
                  <TableCell>
                    <p className="font-medium text-foreground">{pickLocalized(p.nameEn, p.nameAr, locale)}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.city ? pickLocalized(p.city.nameEn, p.city.nameAr, locale) : '—'}
                    </p>
                  </TableCell>
                  <TableCell className="text-xs">{pickLocalized(p.branch.nameEn, p.branch.nameAr, locale)}</TableCell>
                  <TableCell className="text-xs">{pickLocalized(p.propertyType.nameEn, p.propertyType.nameAr, locale)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">
                      {managementLabels[p.managementType] ?? p.managementType}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {t('list.structureCount', {
                      buildings: formatInteger(p.counts.buildings, locale),
                      units: formatInteger(p.counts.units, locale),
                    })}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge className="w-fit text-[10px]">
                        {lifecycleLabels[p.lifecycleStatus] ?? p.lifecycleStatus}
                      </Badge>
                      {p.approvalStatus !== 'APPROVED' && (
                        <Badge variant="outline" className="w-fit text-[10px]">
                          {approvalLabels[p.approvalStatus] ?? p.approvalStatus}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {p.isPublished ? t('app.yes', { ns: 'common' }) : t('app.no', { ns: 'common' })}
                  </TableCell>
                  <TableCell>
                    <Link to="/admin/properties/$id" params={{ id: p.id }} className="text-xs font-medium text-cobalt hover:underline">
                      {t('app.open', { ns: 'common' })}
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center text-sm text-muted-foreground">
                  {t('list.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          {t('app.previous', { ns: 'common' })}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t('app.page', {
            ns: 'common',
            page: formatInteger(page, locale),
            total: formatInteger(totalPages, locale),
          })}
        </span>
        <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
          {t('app.next', { ns: 'common' })}
        </Button>
      </div>
    </div>
  )
}

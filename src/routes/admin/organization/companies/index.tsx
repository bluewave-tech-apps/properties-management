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
import { queryKeys } from '@/core/query/query-keys'
import { listCompaniesFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/companies/')({
  component: CompaniesListPage,
})

function CompaniesListPage() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: queryKeys.companies({ q: search, page }),
    queryFn: () => listCompaniesFn({ data: { q: search || undefined, page, pageSize: 15 } }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.companies')}
        subtitle="Multi-company legal entities with isolated organizational structures."
        actions={
          <Button asChild>
            <Link to="/admin/organization/companies/new" className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t('org.createCompany')}
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder={t('app.search')}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="max-w-sm"
        />
      </div>

      {query.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-emerald-900/10" />
      ) : query.data?.items.length ? (
        <div className="rounded-xl border border-emerald-900/10 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('org.companyCode')}</TableHead>
                <TableHead>{t('org.legalNameEn')}</TableHead>
                <TableHead>{t('org.companyType')}</TableHead>
                <TableHead>{t('org.country')}</TableHead>
                <TableHead>{t('org.currency')}</TableHead>
                <TableHead>Branches / Emps</TableHead>
                <TableHead>{t('app.status')}</TableHead>
                <TableHead>{t('app.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs font-semibold">{c.code}</TableCell>
                  <TableCell>
                    <div className="font-medium text-emerald-950">{c.legalNameEn}</div>
                    <div className="text-xs text-emerald-900/60">{c.legalNameAr}</div>
                  </TableCell>
                  <TableCell className="text-xs">{c.companyType.replace('_', ' ')}</TableCell>
                  <TableCell className="text-xs">{c.country.nameEn}</TableCell>
                  <TableCell className="text-xs font-medium">{c.currency.code}</TableCell>
                  <TableCell className="text-xs">
                    {c._count.branches} / {c._count.employees}
                  </TableCell>
                  <TableCell><StatusBadge status={c.status} /></TableCell>
                  <TableCell>
                    <Link
                      to="/admin/organization/companies/$id"
                      params={{ id: c.id }}
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      {t('app.view')} / {t('app.edit')}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No companies yet"
          description="Create your first company to initialize its head office, settings, and role templates."
          action={
            <Button asChild>
              <Link to="/admin/organization/companies/new">{t('org.createCompany')}</Link>
            </Button>
          }
        />
      )}

      {(query.data?.totalPages ?? 1) > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('app.previous')}
          </Button>
          <span className="text-xs text-emerald-900/60">
            {t('app.page', { page, total: query.data?.totalPages ?? 1 })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= (query.data?.totalPages ?? 1)}
            onClick={() => setPage(page + 1)}
          >
            {t('app.next')}
          </Button>
        </div>
      )}
    </div>
  )
}

import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Building2, GitBranch, Layers, UsersRound } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { queryKeys } from '@/core/query/query-keys'
import { getOrgChartFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/org-chart')({
  component: OrgChartPage,
})

function OrgChartPage() {
  const { adminUser } = Route.useRouteContext()
  const query = useQuery({
    queryKey: queryKeys.departmentTree(adminUser.activeCompanyId),
    queryFn: () => getOrgChartFn(),
  })

  const data = query.data
  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-emerald-900/10" />
  if (!data?.company) return <div className="text-sm text-emerald-900/60">Select a company to view its org chart.</div>

  const byParent = new Map<string | null, typeof data.departments>()
  for (const d of data.departments) {
    const key = d.parentDepartmentId ?? null
    byParent.set(key, [...(byParent.get(key) ?? []), d])
  }

  const renderDept = (dept: (typeof data.departments)[number]) => {
    const children = byParent.get(dept.id) ?? []
    return (
      <div key={dept.id} className="space-y-2 border-s-2 border-emerald-200 ps-4">
        <div className="rounded-lg border border-emerald-900/15 bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-950">
              <Layers className="h-4 w-4 text-emerald-700" />
              {dept.nameEn}
            </span>
            <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
              {dept._count.primaryEmployees} staff
            </span>
          </div>
          <p className="mt-0.5 text-xs text-emerald-900/60">{dept.nameAr}</p>
          {dept.manager && (
            <p className="mt-1 text-xs text-emerald-800">Lead: {dept.manager.fullNameEn}</p>
          )}
        </div>
        {children.length > 0 && <div className="space-y-2 pt-1">{children.map(renderDept)}</div>}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Organizational Chart" subtitle="Visual hierarchy of company, branches, departments, and teams." />

      <Card className="border-emerald-700/30 bg-emerald-50/50">
        <CardContent className="flex items-center gap-3 p-5">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-700 text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-emerald-950">{data.company.legalNameEn}</h2>
            <p className="text-xs text-emerald-900/70">{data.company.legalNameAr} · {data.company.code}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><GitBranch className="h-4 w-4 text-emerald-700" />Branches ({data.branches.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {data.branches.map((b) => (
              <div key={b.id} className="rounded-lg border border-emerald-900/10 bg-white p-3">
                <p className="text-sm font-semibold">{b.nameEn} {b.isHeadOffice && <span className="ms-1 text-[10px] font-bold text-emerald-700">[HQ]</span>}</p>
                <p className="text-xs text-emerald-900/60">{b._count.primaryEmployees} employees</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Layers className="h-4 w-4 text-emerald-700" />Department Hierarchy</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(byParent.get(null) ?? []).length ? (
              (byParent.get(null) ?? []).map(renderDept)
            ) : (
              <p className="text-sm text-emerald-900/60">No root departments created yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><UsersRound className="h-4 w-4 text-emerald-700" />Cross-Functional Teams ({data.teams.length})</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.teams.map((t) => (
            <div key={t.id} className="rounded-lg border border-emerald-900/10 p-3">
              <p className="text-sm font-semibold text-emerald-950">{t.nameEn}</p>
              <p className="text-xs text-emerald-900/60">{t._count.members} active members {t.leader ? `· Lead: ${t.leader.fullNameEn}` : ''}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

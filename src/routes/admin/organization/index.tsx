import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Building2, GitBranch, Layers, Users, UsersRound, ClipboardCheck, Mail, ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { queryKeys } from '@/core/query/query-keys'
import { getOrgDashboardFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/')({
  component: OrganizationDashboardPage,
})

function OrganizationDashboardPage() {
  const { t } = useTranslation()
  const { adminUser } = Route.useRouteContext()
  const query = useQuery({
    queryKey: queryKeys.orgDashboard(adminUser.activeCompanyId),
    queryFn: () => getOrgDashboardFn(),
  })

  const d = query.data
  const stats = [
    { label: t('nav.companies'), value: d?.companiesCount ?? 0, icon: Building2, to: '/admin/organization/companies' },
    { label: t('nav.branches'), value: d?.branchesCount ?? 0, icon: GitBranch, to: '/admin/organization/branches' },
    { label: t('nav.departments'), value: d?.departmentsCount ?? 0, icon: Layers, to: '/admin/organization/departments' },
    { label: t('nav.teams'), value: d?.teamsCount ?? 0, icon: UsersRound, to: '/admin/teams' },
    { label: t('nav.employees'), value: d ? `${d.employeesActiveCount} / ${d.employeesTotalCount}` : '0 / 0', icon: Users, to: '/admin/employees' },
    { label: t('nav.approvals'), value: d?.pendingApprovalsCount ?? 0, icon: ClipboardCheck, to: '/admin/approvals' },
    { label: 'Pending Invites', value: d?.pendingInvitesCount ?? 0, icon: Mail, to: '/admin/users' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('org.title')}
        subtitle={t('org.subtitle')}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/admin/organization/org-chart">{t('nav.orgChart')}</Link>
            </Button>
            <Button asChild>
              <Link to="/admin/organization/companies/new">{t('org.createCompany')}</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Link key={s.label} to={s.to} className="group block">
              <Card className="transition hover:border-emerald-600/40 hover:shadow-sm">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-emerald-900/60">{s.label}</p>
                    <p className="mt-1 text-2xl font-bold text-emerald-950">{s.value}</p>
                  </div>
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-50 text-emerald-700 group-hover:bg-emerald-700 group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick Workflows</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {[
              { title: 'Create Company', desc: 'Legal info, HQ branch & roles', to: '/admin/organization/companies/new' },
              { title: 'Add Employee', desc: 'Hire & link user account', to: '/admin/employees/new' },
              { title: 'Manage Roles Matrix', desc: 'Granular module permissions', to: '/admin/rbac' },
              { title: 'Data Scopes', desc: 'Branch, dept & team isolation', to: '/admin/scopes' },
            ].map((w) => (
              <Link
                key={w.to}
                to={w.to}
                className="flex items-center justify-between rounded-lg border border-emerald-900/10 p-3 transition hover:bg-emerald-50/70"
              >
                <div>
                  <p className="text-sm font-semibold text-emerald-950">{w.title}</p>
                  <p className="text-xs text-emerald-900/60">{w.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-emerald-700 rtl:rotate-180" />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Audit Events</CardTitle>
            <Link to="/admin/audit-logs" className="text-xs font-medium text-emerald-700 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {d?.recentAudit.length ? (
              <ul className="divide-y divide-emerald-900/10 text-sm">
                {d.recentAudit.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-emerald-950">{a.action}</p>
                      <p className="truncate text-xs text-emerald-900/60">
                        {a.actorEmail ?? 'system'} · {a.entityType}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-emerald-900/50">
                      {new Date(a.createdAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-emerald-900/60">No audit activity yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Building2, GitBranch, Layers, Users, UsersRound, ClipboardCheck, Mail, ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { formatDate, formatInteger, getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getOrgDashboardFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/')({
  component: OrganizationDashboardPage,
})

function OrganizationDashboardPage() {
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()

  useLocalizedDocumentTitle(
    `${t('dashboard.pageTitle')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const query = useQuery({
    queryKey: queryKeys.orgDashboard(adminUser.activeCompanyId),
    queryFn: () => getOrgDashboardFn(),
  })

  const d = query.data
  const stats = [
    {
      label: t('dashboard.companies'),
      value: formatInteger(d?.companiesCount ?? 0, locale),
      icon: Building2,
      to: '/admin/organization/companies',
    },
    {
      label: t('dashboard.branches'),
      value: formatInteger(d?.branchesCount ?? 0, locale),
      icon: GitBranch,
      to: '/admin/organization/branches',
    },
    {
      label: t('dashboard.departments'),
      value: formatInteger(d?.departmentsCount ?? 0, locale),
      icon: Layers,
      to: '/admin/organization/departments',
    },
    {
      label: t('dashboard.teams'),
      value: formatInteger(d?.teamsCount ?? 0, locale),
      icon: UsersRound,
      to: '/admin/teams',
    },
    {
      label: t('dashboard.employees'),
      value: `${formatInteger(d?.employeesActiveCount ?? 0, locale)} / ${formatInteger(d?.employeesTotalCount ?? 0, locale)}`,
      icon: Users,
      to: '/admin/employees',
    },
    {
      label: t('dashboard.approvals'),
      value: formatInteger(d?.pendingApprovalsCount ?? 0, locale),
      icon: ClipboardCheck,
      to: '/admin/approvals',
    },
    {
      label: t('dashboard.pendingInvites'),
      value: formatInteger(d?.pendingInvitesCount ?? 0, locale),
      icon: Mail,
      to: '/admin/users',
    },
  ]

  const workflows = [
    {
      title: t('dashboard.workflows.createCompanyTitle'),
      desc: t('dashboard.workflows.createCompanyDesc'),
      to: '/admin/organization/companies/new',
    },
    {
      title: t('dashboard.workflows.addEmployeeTitle'),
      desc: t('dashboard.workflows.addEmployeeDesc'),
      to: '/admin/employees/new',
    },
    {
      title: t('dashboard.workflows.rolesMatrixTitle'),
      desc: t('dashboard.workflows.rolesMatrixDesc'),
      to: '/admin/rbac',
    },
    {
      title: t('dashboard.workflows.dataScopesTitle'),
      desc: t('dashboard.workflows.dataScopesDesc'),
      to: '/admin/scopes',
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/admin/organization/org-chart">{t('dashboard.orgChart')}</Link>
            </Button>
            <Button asChild>
              <Link to="/admin/organization/companies/new">{t('createCompany')}</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Link key={s.to} to={s.to} className="group block">
              <Card className="transition hover:border-cobalt/40 hover:shadow-sm">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                    <p className="mt-1 text-2xl font-bold text-foreground">{s.value}</p>
                  </div>
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-surface-subtle text-cobalt group-hover:bg-cobalt group-hover:text-white">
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
            <CardTitle className="text-base">{t('dashboard.quickWorkflows')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {workflows.map((w) => (
              <Link
                key={w.to}
                to={w.to}
                className="flex items-center justify-between rounded-lg border border-border p-3 transition hover:bg-surface-hover"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">{w.title}</p>
                  <p className="text-xs text-muted-foreground">{w.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-cobalt rtl:rotate-180" />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">{t('dashboard.recentAuditEvents')}</CardTitle>
            <Link to="/admin/audit-logs" className="text-xs font-medium text-cobalt hover:underline">
              {t('dashboard.viewAll')}
            </Link>
          </CardHeader>
          <CardContent>
            {d?.recentAudit.length ? (
              <ul className="divide-y divide-border text-sm">
                {d.recentAudit.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-foreground" dir="ltr">
                        {a.action}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        <span dir={a.actorEmail ? 'ltr' : undefined}>
                          {a.actorEmail ?? t('dashboard.systemActor')}
                        </span>{' '}
                        · {a.entityType}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-ink-subtle">
                      {formatDate(a.createdAt, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {t('dashboard.noAuditActivity')}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

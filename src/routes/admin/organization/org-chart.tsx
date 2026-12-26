import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Building2, GitBranch, Layers, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { formatInteger, getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getOrgChartFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/org-chart')({
  component: OrgChartPage,
})

function OrgChartPage() {
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()

  useLocalizedDocumentTitle(
    `${t('orgChart.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const query = useQuery({
    queryKey: queryKeys.departmentTree(adminUser.activeCompanyId),
    queryFn: () => getOrgChartFn(),
  })

  const data = query.data
  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (!data?.company) {
    return <div className="text-sm text-muted-foreground">{t('orgChart.selectCompanyPrompt')}</div>
  }

  const byParent = new Map<string | null, typeof data.departments>()
  for (const d of data.departments) {
    const key = d.parentDepartmentId ?? null
    byParent.set(key, [...(byParent.get(key) ?? []), d])
  }

  const renderDept = (dept: (typeof data.departments)[number]) => {
    const children = byParent.get(dept.id) ?? []
    const primaryName = pickLocalized(dept.nameEn, dept.nameAr, locale)
    const secondaryName = locale === 'AR' ? dept.nameEn : dept.nameAr
    return (
      <div key={dept.id} className="space-y-2 border-s-2 border-tint-teal-ink/25 ps-4">
        <div className="rounded-lg border border-border bg-surface p-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Layers className="h-4 w-4 text-cobalt" />
              {primaryName}
            </span>
            <span className="rounded bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-tint-teal-ink">
              {t('orgChart.staffCount', { count: formatInteger(dept._count.primaryEmployees, locale) })}
            </span>
          </div>
          {secondaryName && secondaryName !== primaryName && (
            <p className="mt-0.5 text-xs text-muted-foreground">{secondaryName}</p>
          )}
          {dept.manager && (
            <p className="mt-1 text-xs text-tint-teal-ink">
              {t('orgChart.lead', {
                name: pickLocalized(dept.manager.fullNameEn, dept.manager.fullNameAr, locale),
              })}
            </p>
          )}
        </div>
        {children.length > 0 && <div className="space-y-2 pt-1">{children.map(renderDept)}</div>}
      </div>
    )
  }

  const companyName = pickLocalized(data.company.legalNameEn, data.company.legalNameAr, locale)
  const companyAltName = locale === 'AR' ? data.company.legalNameEn : data.company.legalNameAr

  return (
    <div className="space-y-6">
      <PageHeader title={t('orgChart.title')} subtitle={t('orgChart.subtitle')} />

      <Card className="border-cobalt/35 bg-surface-subtle/50">
        <CardContent className="flex items-center gap-3 p-5">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-cobalt text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">{companyName}</h2>
            <p className="text-xs text-muted-foreground">
              {companyAltName && companyAltName !== companyName ? `${companyAltName} · ` : ''}
              <span dir="ltr" className="font-mono">{data.company.code}</span>
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GitBranch className="h-4 w-4 text-cobalt" />
              {t('orgChart.branchesTitle', { count: formatInteger(data.branches.length, locale) })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.branches.map((b) => (
              <div key={b.id} className="rounded-lg border border-border bg-surface p-3">
                <p className="text-sm font-semibold">
                  {pickLocalized(b.nameEn, b.nameAr, locale)}{' '}
                  {b.isHeadOffice && (
                    <span className="ms-1 text-[10px] font-bold text-cobalt">
                      [{t('orgChart.hqBadge')}]
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('orgChart.employeesCount', { count: formatInteger(b._count.primaryEmployees, locale) })}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-cobalt" />
              {t('orgChart.departmentHierarchy')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(byParent.get(null) ?? []).length ? (
              (byParent.get(null) ?? []).map(renderDept)
            ) : (
              <p className="text-sm text-muted-foreground">{t('orgChart.noRootDepartments')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UsersRound className="h-4 w-4 text-cobalt" />
            {t('orgChart.teamsTitle', { count: formatInteger(data.teams.length, locale) })}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.teams.map((team) => {
            const countText = formatInteger(team._count.members, locale)
            const leaderName = team.leader
              ? pickLocalized(team.leader.fullNameEn, team.leader.fullNameAr, locale)
              : ''
            return (
              <div key={team.id} className="rounded-lg border border-border p-3">
                <p className="text-sm font-semibold text-foreground">
                  {pickLocalized(team.nameEn, team.nameAr, locale)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {leaderName
                    ? t('orgChart.activeMembersWithLead', { count: countText, name: leaderName })
                    : t('orgChart.activeMembers', { count: countText })}
                </p>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}

import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Check, Minus } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatInteger, getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { compareRolesFn, listRolesFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/compare')({
  component: RoleComparePage,
})

function RoleComparePage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['rbac', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [onlyDiff, setOnlyDiff] = useState(false)

  useLocalizedDocumentTitle(`${t('compare.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const rolesQ = useQuery({
    queryKey: queryKeys.roles(adminUser.activeCompanyId),
    queryFn: () => listRolesFn({ data: {} }),
  })
  const compareQ = useQuery({
    queryKey: ['rbac', 'compare', selectedIds],
    queryFn: () => compareRolesFn({ data: { roleIds: selectedIds } }),
    enabled: selectedIds.length >= 2,
  })

  const toggleRole = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('compare.title')}
        subtitle={t('compare.subtitle')}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/rbac">{t('roles.backToRoles')}</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap gap-2">
            {rolesQ.data?.map((r) => {
              const active = selectedIds.includes(r.id)
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleRole(r.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-cobalt bg-cobalt text-white'
                      : 'border-border bg-surface text-foreground hover:bg-surface-hover'
                  }`}
                >
                  {pickLocalized(r.nameEn, r.nameAr, locale)}
                </button>
              )
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
            {t('compare.onlyDifferences')}
          </label>
        </CardContent>
      </Card>

      {selectedIds.length < 2 && (
        <div className="rounded-xl border border-border bg-surface px-4 py-8 text-center text-sm text-muted-foreground">
          {t('compare.selectHint')}
        </div>
      )}

      {compareQ.data && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('compare.colPermission')}</TableHead>
                {compareQ.data.roles.map((r) => (
                  <TableHead key={r.id} className="text-center">
                    <div className="font-semibold">{pickLocalized(r.nameEn, r.nameAr, locale)}</div>
                    <Badge variant="outline" className="mt-1 text-[10px]">
                      {t('roles.rankLabel', { rank: formatInteger(r.hierarchyRank, locale) })}
                    </Badge>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {compareQ.data.modules.flatMap((mod) =>
                mod.permissions
                  .filter((p) => {
                    if (!onlyDiff) return true
                    const flags = compareQ.data!.roles.map((r) => r.permissionIds.includes(p.id))
                    return flags.some((f) => f !== flags[0])
                  })
                  .map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="text-xs font-medium text-foreground">{pickLocalized(p.nameEn, p.nameAr, locale)}</p>
                        <p dir="ltr" className="font-mono text-[11px] text-cobalt">{p.code}</p>
                      </TableCell>
                      {compareQ.data!.roles.map((r) => (
                        <TableCell key={r.id} className="text-center">
                          {r.permissionIds.includes(p.id) ? (
                            <Check className="mx-auto h-4 w-4 text-cobalt" />
                          ) : (
                            <Minus className="mx-auto h-4 w-4 text-border" />
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  )),
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

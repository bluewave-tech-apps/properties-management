import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, Layers } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { toHtmlLang } from '@/core/i18n/types'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { createDataScopeFn, listDataScopesFn } from '@/modules/data-scopes/interface/server-fns'
import { listBranchesFn, listDepartmentsFn, listTeamsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/scopes/')({
  component: DataScopesPage,
})

const SCOPE_TYPES = [
  'COMPANY',
  'BRANCH',
  'DEPARTMENT',
  'TEAM',
  'OWN_RECORDS',
  'ASSIGNED_RECORDS',
  'SPECIFIC_PROPERTIES',
  'SPECIFIC_UNITS',
] as const

type ScopeTypeOption = (typeof SCOPE_TYPES)[number]

function DataScopesPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['rbac', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const isAr = toHtmlLang(locale) === 'ar'
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<{
    scopeType: ScopeTypeOption
    nameEn: string
    nameAr: string
    branchId: string
    departmentId: string
    teamId: string
    propertyId: string
    unitId: string
    includeChildren: boolean
  }>({
    scopeType: 'BRANCH',
    nameEn: '',
    nameAr: '',
    branchId: '',
    departmentId: '',
    teamId: '',
    propertyId: '',
    unitId: '',
    includeChildren: true,
  })

  useLocalizedDocumentTitle(`${t('scopes.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const scopesQ = useQuery({ queryKey: queryKeys.dataScopes(adminUser.activeCompanyId), queryFn: () => listDataScopesFn() })
  const branchesQ = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const deptsQ = useQuery({ queryKey: queryKeys.departments(adminUser.activeCompanyId), queryFn: () => listDepartmentsFn({ data: {} }) })
  const teamsQ = useQuery({ queryKey: queryKeys.teams(adminUser.activeCompanyId), queryFn: () => listTeamsFn({ data: {} }) })

  const scopeLabel = (scopeType: string) => {
    switch (scopeType) {
      case 'PLATFORM': return t('scopeType.PLATFORM')
      case 'COMPANY': return t('scopeType.COMPANY')
      case 'BRANCH': return t('scopeType.BRANCH')
      case 'DEPARTMENT': return t('scopeType.DEPARTMENT')
      case 'TEAM': return t('scopeType.TEAM')
      case 'OWN_RECORDS': return t('scopeType.OWN_RECORDS')
      case 'ASSIGNED_RECORDS': return t('scopeType.ASSIGNED_RECORDS')
      case 'SPECIFIC_PROPERTIES': return t('scopeType.SPECIFIC_PROPERTIES')
      case 'SPECIFIC_UNITS': return t('scopeType.SPECIFIC_UNITS')
      default: return scopeType
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createDataScopeFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['scopes'] })
      setOpen(false)
      setForm({ scopeType: 'BRANCH', nameEn: '', nameAr: '', branchId: '', departmentId: '', teamId: '', propertyId: '', unitId: '', includeChildren: true })
      toast.success(t('scopes.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('scopes.title')}
        subtitle={t('scopes.subtitle')}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />{t('scopes.createScope')}</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('scopes.createDialogTitle')}</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>{t('scopes.scopeType')}</Label>
                  <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.scopeType} onChange={(e) => setForm({ ...form, scopeType: e.target.value as ScopeTypeOption })}>
                    {SCOPE_TYPES.map((st) => (
                      <option key={st} value={st}>{scopeLabel(st)}</option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>{t('roles.nameEn')} *</Label>
                    <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t('roles.nameAr')} *</Label>
                    <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
                  </div>
                </div>
                {form.scopeType === 'BRANCH' && (
                  <div className="space-y-1.5">
                    <Label>{t('scopes.branch')} *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                      <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                      {branchesQ.data?.map((b) => <option key={b.id} value={b.id}>{pickLocalized(b.nameEn, b.nameAr, locale)}</option>)}
                    </select>
                  </div>
                )}
                {form.scopeType === 'DEPARTMENT' && (
                  <div className="space-y-1.5">
                    <Label>{t('scopes.department')} *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                      <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                      {deptsQ.data?.map((d) => <option key={d.id} value={d.id}>{pickLocalized(d.nameEn, d.nameAr, locale)}</option>)}
                    </select>
                  </div>
                )}
                {form.scopeType === 'TEAM' && (
                  <div className="space-y-1.5">
                    <Label>{t('scopes.team')} *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}>
                      <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                      {teamsQ.data?.map((team) => <option key={team.id} value={team.id}>{pickLocalized(team.nameEn, team.nameAr, locale)}</option>)}
                    </select>
                  </div>
                )}
                {['SPECIFIC_PROPERTIES', 'SPECIFIC_UNITS'].includes(form.scopeType) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>{t('scopes.propertyId')} *</Label>
                      <Input dir="ltr" required value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} />
                    </div>
                    {form.scopeType === 'SPECIFIC_UNITS' && (
                      <div className="space-y-1.5">
                        <Label>{t('scopes.unitId')} *</Label>
                        <Input dir="ltr" required value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })} />
                      </div>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <Label>{t('scopes.includeChildren')}</Label>
                  <Switch checked={form.includeChildren} onCheckedChange={(v) => setForm({ ...form, includeChildren: v })} />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('app.cancel', { ns: 'common' })}</Button>
                  <Button type="submit">{t('scopes.createScope')}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {scopesQ.data?.length ? (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('app.name', { ns: 'common' })}</TableHead>
                <TableHead>{t('app.type', { ns: 'common' })}</TableHead>
                <TableHead>{t('scopes.colTarget')}</TableHead>
                <TableHead>{t('scopes.colInheritChildren')}</TableHead>
                <TableHead>{t('scopes.colBindings')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scopesQ.data.map((s) => {
                const secondaryName = isAr ? s.nameEn : s.nameAr
                return (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="font-medium">{pickLocalized(s.nameEn, s.nameAr, locale)}</div>
                      {secondaryName && (
                        <div dir={isAr ? 'ltr' : 'rtl'} className="text-xs text-muted-foreground">{secondaryName}</div>
                      )}
                    </TableCell>
                    <TableCell><Badge variant="outline">{scopeLabel(s.scopeType)}</Badge></TableCell>
                    <TableCell className="text-xs">
                      {s.branch ? pickLocalized(s.branch.nameEn, s.branch.nameAr, locale)
                        : s.department ? pickLocalized(s.department.nameEn, s.department.nameAr, locale)
                        : s.team ? pickLocalized(s.team.nameEn, s.team.nameAr, locale)
                        : s.propertyId ? <span dir="ltr" className="font-mono">{s.propertyId}</span>
                        : '—'}
                    </TableCell>
                    <TableCell className="text-xs">{s.includeChildren ? t('app.yes', { ns: 'common' }) : t('app.no', { ns: 'common' })}</TableCell>
                    <TableCell className="text-xs">{formatInteger(s._count.roleAssignments, locale)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState icon={<Layers className="h-5 w-5" />} title={t('scopes.emptyTitle')} />
      )}
    </div>
  )
}

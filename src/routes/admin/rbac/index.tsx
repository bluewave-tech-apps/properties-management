import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { createRoleFn, listRolesFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/')({
  component: RbacRolesPage,
})

function RbacRolesPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['rbac', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '', scopeType: 'COMPANY' as 'COMPANY' | 'PLATFORM', hierarchyRank: 60 })

  useLocalizedDocumentTitle(`${t('roles.pageTitle')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const rolesQ = useQuery({ queryKey: queryKeys.roles(adminUser.activeCompanyId), queryFn: () => listRolesFn({ data: {} }) })

  const scopeLabel = (scopeType: string) =>
    scopeType === 'PLATFORM' ? t('scopeType.PLATFORM') : scopeType === 'COMPANY' ? t('scopeType.COMPANY') : scopeType

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createRoleFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      setOpen(false)
      setForm({ code: '', nameEn: '', nameAr: '', scopeType: 'COMPANY', hierarchyRank: 60 })
      toast.success(t('roles.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('roles.pageTitle')}
        subtitle={t('roles.pageSubtitle')}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />{t('createRole')}</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('roles.createDialogTitle')}</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>{t('roles.roleCode')} *</Label>
                  <Input
                    dir="ltr"
                    required
                    placeholder={t('roles.roleCodePlaceholder')}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
                  />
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>{t('roles.scope')}</Label>
                    <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.scopeType} onChange={(e) => setForm({ ...form, scopeType: e.target.value as 'COMPANY' | 'PLATFORM' })}>
                      <option value="COMPANY">{t('scopeType.COMPANY')}</option>
                      {adminUser.isPlatformSuperAdmin && <option value="PLATFORM">{t('scopeType.PLATFORM')}</option>}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t('roles.hierarchyRank')}</Label>
                    <Input type="number" min={0} max={100} value={form.hierarchyRank} onChange={(e) => setForm({ ...form, hierarchyRank: Number(e.target.value) })} />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('app.cancel', { ns: 'common' })}</Button>
                  <Button type="submit">{t('createRole')}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('roles.colRole')}</TableHead>
              <TableHead>{t('roles.colScope')}</TableHead>
              <TableHead>{t('roles.colRank')}</TableHead>
              <TableHead>{t('roles.colPermissions')}</TableHead>
              <TableHead>{t('roles.colAssignedUsers')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rolesQ.data?.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-cobalt" />
                    <div>
                      <p className="font-medium text-foreground">
                        {pickLocalized(r.nameEn, r.nameAr, locale)}{' '}
                        {r.isSystemTemplate && <Badge variant="outline" className="ms-1 text-[10px]">{t('roles.systemBadge')}</Badge>}
                      </p>
                      <p dir="ltr" className="font-mono text-[11px] text-muted-foreground">{r.code}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell><Badge variant={r.scopeType === 'PLATFORM' ? 'default' : 'outline'}>{scopeLabel(r.scopeType)}</Badge></TableCell>
                <TableCell className="text-xs">{formatInteger(r.hierarchyRank, locale)}</TableCell>
                <TableCell className="text-xs font-medium">{formatInteger(r._count.rolePermissions, locale)}</TableCell>
                <TableCell className="text-xs">{formatInteger(r._count.roleAssignments, locale)}</TableCell>
                <TableCell>
                  <Link to="/admin/rbac/roles/$id" params={{ id: r.id }} className="text-xs font-medium text-cobalt hover:underline">
                    {t('roles.openMatrix')}
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

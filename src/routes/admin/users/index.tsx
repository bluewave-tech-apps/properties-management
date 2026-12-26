import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Mail, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  formatDateTime,
  formatInteger,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { inviteUserFn, listInvitationsFn, listUsersFn, revokeInvitationFn } from '@/modules/identity/interface/server-fns'
import { listRolesFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/users/')({
  component: UsersListPage,
})

function UsersListPage() {
  const { t } = useTranslation(['employees', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([])
  const [inviteLink, setInviteLink] = useState<string | null>(null)

  useLocalizedDocumentTitle(
    `${t('users.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const usersQ = useQuery({
    queryKey: queryKeys.users(adminUser.activeCompanyId),
    queryFn: () => listUsersFn({ data: {} }),
  })
  const invitesQ = useQuery({
    queryKey: queryKeys.invitations(adminUser.activeCompanyId),
    queryFn: () => listInvitationsFn(),
  })
  const rolesQ = useQuery({
    queryKey: queryKeys.roles(adminUser.activeCompanyId),
    queryFn: () => listRolesFn({ data: {} }),
  })

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await inviteUserFn({ data: { email, roleIds: selectedRoleIds, expiresInHours: 72 } })
      await queryClient.invalidateQueries({ queryKey: ['identity'] })
      setInviteLink(res.acceptUrl)
      toast.success(res.reused ? t('users.inviteReused') : t('users.inviteCreated'))
      setEmail('')
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('users.title')}
        subtitle={t('users.subtitle')}
        actions={
          <Dialog
            open={inviteOpen}
            onOpenChange={(v) => {
              setInviteOpen(v)
              if (!v) setInviteLink(null)
            }}
          >
            <DialogTrigger asChild>
              <Button className="gap-1.5">
                <Mail className="h-4 w-4" />
                {t('users.inviteUser')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('users.inviteDialogTitle')}</DialogTitle>
              </DialogHeader>
              {inviteLink ? (
                <div className="space-y-3">
                  <p className="text-sm text-foreground">{t('users.inviteLinkReady')}</p>
                  <div className="flex gap-2">
                    <Input readOnly dir="ltr" value={inviteLink} className="font-mono text-xs" />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void navigator.clipboard.writeText(inviteLink)
                        toast.success(t('app.copied', { ns: 'common' }))
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <DialogFooter>
                    <Button onClick={() => setInviteOpen(false)}>{t('users.done')}</Button>
                  </DialogFooter>
                </div>
              ) : (
                <form onSubmit={handleInvite} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>{t('app.email', { ns: 'common' })} *</Label>
                    <Input
                      type="email"
                      dir="ltr"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t('users.initialRoles')}</Label>
                    <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-md border p-2">
                      {rolesQ.data?.map((r) => (
                        <label key={r.id} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={selectedRoleIds.includes(r.id)}
                            onChange={(e) =>
                              setSelectedRoleIds((prev) =>
                                e.target.checked
                                  ? [...prev, r.id]
                                  : prev.filter((id) => id !== r.id),
                              )
                            }
                          />
                          <span>
                            {pickLocalized(r.nameEn, r.nameAr, locale)}{' '}
                            <span className="text-ink-subtle" dir="ltr">({r.scopeType})</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('users.createInvitation')}</Button>
                  </DialogFooter>
                </form>
              )}
            </DialogContent>
          </Dialog>
        }
      />

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">
            {t('users.tabAccounts', { count: formatInteger(usersQ.data?.length ?? 0, locale) })}
          </TabsTrigger>
          <TabsTrigger value="invitations">
            {t('users.tabInvitations', { count: formatInteger(invitesQ.data?.length ?? 0, locale) })}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('users.colUser')}</TableHead>
                  <TableHead>{t('users.colRoles')}</TableHead>
                  <TableHead>{t('users.colLinkedEmployee')}</TableHead>
                  <TableHead>{t('users.colLastLogin')}</TableHead>
                  <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersQ.data?.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium">{u.displayName}</div>
                      <div className="text-xs text-muted-foreground" dir="ltr">{u.email}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {u.roleAssignments
                        .map((ra) => pickLocalized(ra.role.nameEn, ra.role.nameAr, locale))
                        .join(', ') || '—'}
                    </TableCell>
                    <TableCell className="text-xs">
                      {u.employeeLinks[0] ? pickLocalized(u.employeeLinks[0].employee.fullNameEn, u.employeeLinks[0].employee.fullNameAr, locale) : t('users.unlinked')}
                    </TableCell>
                    <TableCell className="text-xs">
                      {u.lastLoginAt ? formatDateTime(u.lastLoginAt, locale) : t('users.never')}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={u.accountStatus} />
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/admin/users/$id"
                        params={{ id: u.id }}
                        className="text-xs font-medium text-cobalt hover:underline"
                      >
                        {t('users.manage')}
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="invitations">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('app.email', { ns: 'common' })}</TableHead>
                  <TableHead>{t('users.colInvitedBy')}</TableHead>
                  <TableHead>{t('users.colExpires')}</TableHead>
                  <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitesQ.data?.length ? (
                  invitesQ.data.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="text-sm font-medium" dir="ltr">{inv.email}</TableCell>
                      <TableCell className="text-xs" dir="ltr">{inv.invitedBy.email}</TableCell>
                      <TableCell className="text-xs">{formatDateTime(inv.expiresAt, locale)}</TableCell>
                      <TableCell>
                        <StatusBadge status={inv.status} />
                      </TableCell>
                      <TableCell>
                        {inv.status === 'PENDING' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              try {
                                await revokeInvitationFn({ data: { id: inv.id } })
                                await queryClient.invalidateQueries({ queryKey: ['identity'] })
                                toast.success(t('users.inviteRevoked'))
                              } catch (err) {
                                toast.error(translateError(err, t))
                              }
                            }}
                          >
                            {t('users.revoke')}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                      {t('users.noInvitations')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

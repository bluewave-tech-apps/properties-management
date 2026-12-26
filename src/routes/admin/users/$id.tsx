import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { changeUserStatusFn, getUserProfileFn } from '@/modules/identity/interface/server-fns'

export const Route = createFileRoute('/admin/users/$id')({
  component: UserDetailsPage,
})

function UserDetailsPage() {
  const { id } = Route.useParams()
  const { t } = useTranslation(['employees', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: queryKeys.user(id), queryFn: () => getUserProfileFn({ data: { id } }) })

  const loadedUser = query.data?.user
  const pageTitle = loadedUser
    ? `${loadedUser.displayName} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`
    : `${t('users.details.pageTitle')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`

  useLocalizedDocumentTitle(pageTitle)

  if (query.isLoading) return <div className="h-48 animate-pulse rounded-xl bg-surface-subtle" />
  if (!query.data) return <div className="text-sm text-red-700">{t('users.details.notFound')}</div>

  const { user, accessHistory } = query.data

  const setStatus = async (accountStatus: 'ACTIVE' | 'SUSPENDED' | 'LOCKED') => {
    const localizedStatus = t(`status.${accountStatus}`, { ns: 'common' })
    const reason = window.prompt(t('users.details.statusReasonPrompt', { status: localizedStatus })) ?? undefined
    try {
      await changeUserStatusFn({ data: { userProfileId: user.id, accountStatus, reason } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.user(id) })
      toast.success(t('users.details.statusUpdated', { status: localizedStatus }))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.displayName}
        subtitle={`${user.email} · ${t('users.details.mfaLabel', {
          state: user.mfaEnabled
            ? t('app.enabled', { ns: 'common' })
            : t('app.disabled', { ns: 'common' }),
        })} · ${t('users.details.verifiedLabel', {
          state: user.isVerified ? t('app.yes', { ns: 'common' }) : t('app.no', { ns: 'common' }),
        })}`}
        actions={
          <>
            <StatusBadge status={user.accountStatus} />
            {user.accountStatus === 'ACTIVE' ? (
              <Button size="sm" variant="destructive" onClick={() => setStatus('SUSPENDED')}>
                {t('users.details.suspend')}
              </Button>
            ) : (
              <Button size="sm" onClick={() => setStatus('ACTIVE')}>
                {t('users.details.activate')}
              </Button>
            )}
            <Button size="sm" variant="outline" asChild>
              <Link to="/admin/users">{t('app.back', { ns: 'common' })}</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('users.details.roleAssignments')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {user.roleAssignments.length ? (
              user.roleAssignments.map((ra) => (
                <div key={ra.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div>
                    <p className="font-medium">{pickLocalized(ra.role.nameEn, ra.role.nameAr, locale)}</p>
                    <p className="text-xs text-muted-foreground">
                      {ra.company ? pickLocalized(ra.company.legalNameEn, ra.company.legalNameAr, locale) : t('users.details.platform')}
                    </p>
                  </div>
                  <StatusBadge status={ra.status} />
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">{t('users.details.noRoles')}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('users.details.linkedEmployeeProfiles')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {user.employeeLinks.length ? (
              user.employeeLinks.map((l) => (
                <div key={l.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div>
                    <Link
                      to="/admin/employees/$id"
                      params={{ id: l.employee.id }}
                      className="font-medium text-cobalt hover:underline"
                    >
                      {pickLocalized(l.employee.fullNameEn, l.employee.fullNameAr, locale)}{' '}
                      <span dir="ltr">({l.employee.employeeNumber})</span>
                    </Link>
                    <p className="text-xs text-muted-foreground">{pickLocalized(l.company.legalNameEn, l.company.legalNameAr, locale)}</p>
                  </div>
                  <StatusBadge status={l.isActive ? 'ACTIVE' : 'ENDED'} />
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">{t('users.details.notLinked')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('users.details.accessHistory')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('users.details.colAction')}</TableHead>
                <TableHead>{t('users.details.colEntity')}</TableHead>
                <TableHead>{t('users.details.colWhen')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accessHistory.length ? (
                accessHistory.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">{h.action}</TableCell>
                    <TableCell className="text-xs">{h.entityType}</TableCell>
                    <TableCell className="text-xs">{formatDateTime(h.createdAt, locale)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className="py-6 text-center text-xs text-muted-foreground">
                    {t('users.details.noActivity')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Card, CardContent } from '@/components/ui/card'
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { createTeamFn, listTeamsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/teams/')({
  component: TeamsListPage,
})

function TeamsListPage() {
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '', description: '' })

  useLocalizedDocumentTitle(
    `${t('teams.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const query = useQuery({
    queryKey: queryKeys.teams(adminUser.activeCompanyId),
    queryFn: () => listTeamsFn({ data: {} }),
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createTeamFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['org', 'teams'] })
      setOpen(false)
      setForm({ code: '', nameEn: '', nameAr: '', description: '' })
      toast.success(t('teams.createdSuccess'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('teams.title')}
        subtitle={t('teams.subtitle')}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-1.5">
                <Plus className="h-4 w-4" />
                {t('createTeam')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('createTeam')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>{t('app.code', { ns: 'common' })} *</Label>
                  <Input
                    dir="ltr"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('teams.nameEn')} *</Label>
                  <Input
                    dir="ltr"
                    required
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('teams.nameAr')} *</Label>
                  <Input
                    dir="rtl"
                    required
                    value={form.nameAr}
                    onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('app.description', { ns: 'common' })}</Label>
                  <Input
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    {t('app.cancel', { ns: 'common' })}
                  </Button>
                  <Button type="submit">{t('app.create', { ns: 'common' })}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {query.data?.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {query.data.map((team) => {
            const primaryName = pickLocalized(team.nameEn, team.nameAr, locale)
            const secondaryName = locale === 'AR' ? team.nameEn : team.nameAr
            const countText = formatInteger(team._count.members, locale)
            const leaderName = team.leader
              ? pickLocalized(team.leader.fullNameEn, team.leader.fullNameAr, locale)
              : ''
            return (
              <Card key={team.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-cobalt" dir="ltr">
                        {team.code}
                      </span>
                      <h3 className="text-base font-semibold text-foreground">{primaryName}</h3>
                      {secondaryName && secondaryName !== primaryName && (
                        <p className="text-xs text-muted-foreground">{secondaryName}</p>
                      )}
                    </div>
                    <StatusBadge status={team.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {leaderName
                      ? t('teams.activeMembersWithLeader', { count: countText, name: leaderName })
                      : t('teams.activeMembers', { count: countText })}
                  </p>
                  <Button variant="outline" size="sm" className="w-full" asChild>
                    <Link to="/admin/teams/$id" params={{ id: team.id }}>
                      {t('teams.manageTeam')}
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <EmptyState icon={<UsersRound className="h-5 w-5" />} title={t('teams.emptyTitle')} />
      )}
    </div>
  )
}

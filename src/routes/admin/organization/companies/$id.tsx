import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import {
  changeCompanyStatusFn,
  getCompanyFn,
  updateCompanySettingsFn,
} from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/companies/$id')({
  component: CompanyDetailsPage,
})

function CompanyDetailsPage() {
  const { id } = Route.useParams()
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const queryClient = useQueryClient()
  const [suspendOpen, setSuspendOpen] = useState(false)
  const [reason, setReason] = useState('')

  const query = useQuery({
    queryKey: queryKeys.company(id),
    queryFn: () => getCompanyFn({ data: { id } }),
  })

  const company = query.data
  const pageTitle = company
    ? `${pickLocalized(company.legalNameEn, company.legalNameAr, locale)} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`
    : `${t('companies.details.pageTitle')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`

  useLocalizedDocumentTitle(pageTitle)

  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (!company) return <div className="text-sm text-red-700">{t('companies.notFound')}</div>

  const s = company.settings

  const handleToggleSetting = async (field: string, value: boolean | number | string) => {
    if (!s) return
    try {
      await updateCompanySettingsFn({
        data: {
          companyId: company.id,
          allowMultipleHeadOffices: s.allowMultipleHeadOffices,
          requireEmployeeApproval: s.requireEmployeeApproval,
          requireTransferApproval: s.requireTransferApproval,
          autoRevokeAccessOnTermination: s.autoRevokeAccessOnTermination,
          defaultInvitationExpiryHours: s.defaultInvitationExpiryHours,
          defaultLocale: s.defaultLocale,
          fiscalYearStartMonth: s.fiscalYearStartMonth,
          [field]: value,
        },
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.company(id) })
      toast.success(t('companies.settingsUpdated'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleStatusChange = async (status: 'ACTIVE' | 'SUSPENDED') => {
    try {
      await changeCompanyStatusFn({ data: { id: company.id, status, reason } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.company(id) })
      toast.success(
        t('companies.statusUpdated', {
          status: t(`status.${status}`, { ns: 'common' }),
        }),
      )
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const primaryName = pickLocalized(company.legalNameEn, company.legalNameAr, locale)
  const secondaryName = locale === 'AR' ? company.legalNameEn : company.legalNameAr
  const typeLabel = t(`companyTypes.${company.companyType}` as never, {
    defaultValue: company.companyType.replace('_', ' '),
  })

  const settingItems = [
    {
      key: 'allowMultipleHeadOffices',
      title: t('companies.details.allowMultipleHeadOfficesTitle'),
      desc: t('companies.details.allowMultipleHeadOfficesDesc'),
    },
    {
      key: 'requireEmployeeApproval',
      title: t('companies.details.requireEmployeeApprovalTitle'),
      desc: t('companies.details.requireEmployeeApprovalDesc'),
    },
    {
      key: 'requireTransferApproval',
      title: t('companies.details.requireTransferApprovalTitle'),
      desc: t('companies.details.requireTransferApprovalDesc'),
    },
    {
      key: 'autoRevokeAccessOnTermination',
      title: t('companies.details.autoRevokeAccessOnTerminationTitle'),
      desc: t('companies.details.autoRevokeAccessOnTerminationDesc'),
    },
  ] as const

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${primaryName} (${company.code})`}
        subtitle={`${secondaryName && secondaryName !== primaryName ? `${secondaryName} · ` : ''}${typeLabel}`}
        actions={
          <>
            <StatusBadge status={company.status} />
            {company.status === 'ACTIVE' ? (
              <Button variant="destructive" size="sm" onClick={() => setSuspendOpen(true)}>
                {t('companies.suspendCompany')}
              </Button>
            ) : (
              <Button size="sm" onClick={() => handleStatusChange('ACTIVE')}>
                {t('companies.activateCompany')}
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <Link to="/admin/organization/companies">{t('app.back', { ns: 'common' })}</Link>
            </Button>
          </>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t('companies.details.tabOverview')}</TabsTrigger>
          <TabsTrigger value="branches">
            {t('companies.details.tabBranches', {
              count: formatInteger(company._count.branches, locale),
            })}
          </TabsTrigger>
          <TabsTrigger value="settings">{t('companies.details.tabSettings')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('companies.details.legalRegistration')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('companies.details.codeImmutable')}</span>
                  <span className="font-mono font-semibold" dir="ltr">{company.code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('taxNo')}</span>
                  <span dir="ltr">{company.taxRegistrationNo ?? '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('crNo')}</span>
                  <span dir="ltr">{company.commercialRegistrationNo ?? '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('companies.details.subscriptionRef')}</span>
                  <span dir="ltr">{company.subscriptionRef ?? '—'}</span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('companies.details.localizationContact')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('companies.details.countryCity')}</span>
                  <span>
                    {pickLocalized(company.country.nameEn, company.country.nameAr, locale)}
                    {company.city ? ` / ${pickLocalized(company.city.nameEn, company.city.nameAr, locale)}` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('currency')}</span>
                  <span className="font-medium" dir="ltr">
                    {company.currency.code} ({company.currency.symbol})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('timezone')}</span>
                  <span dir="ltr">{company.timezone.ianaName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('companies.details.emailPhone')}</span>
                  <span dir="ltr">
                    {company.email ?? '—'} / {company.phone ?? '—'}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="branches">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('app.code', { ns: 'common' })}</TableHead>
                    <TableHead>{t('companies.details.branchName')}</TableHead>
                    <TableHead>{t('app.type', { ns: 'common' })}</TableHead>
                    <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                    <TableHead>{t('app.actions', { ns: 'common' })}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {company.branches.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono text-xs" dir="ltr">{b.code}</TableCell>
                      <TableCell className="font-medium">
                        {pickLocalized(b.nameEn, b.nameAr, locale)}
                        {b.isHeadOffice && (
                          <span className="ms-2 rounded bg-cobalt-soft px-1.5 py-0.5 text-[10px] font-bold text-tint-teal-ink">
                            {t('orgChart.hqBadge')}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {t(`branchTypes.${b.branchType}` as never, {
                          defaultValue: b.branchType,
                        })}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={b.status} />
                      </TableCell>
                      <TableCell>
                        <Link
                          to="/admin/organization/branches/$id"
                          params={{ id: b.id }}
                          className="text-xs text-cobalt hover:underline"
                        >
                          {t('app.view', { ns: 'common' })}
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          {s && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('companies.details.settingsTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {settingItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between rounded-lg border border-border p-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <Switch
                      checked={Boolean(s[item.key])}
                      onCheckedChange={(v) => handleToggleSetting(item.key, v)}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={suspendOpen}
        onOpenChange={setSuspendOpen}
        title={t('companies.suspendTitle')}
        description={t('companies.suspendDescription')}
        destructive
        confirmLabel={t('companies.suspendConfirm')}
        onConfirm={() => handleStatusChange('SUSPENDED')}
      >
        <div className="space-y-1.5">
          <Label htmlFor="suspendReason">{t('companies.suspendReasonLabel')}</Label>
          <Input
            id="suspendReason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('companies.suspendReasonPlaceholder')}
          />
        </div>
      </ConfirmDialog>
    </div>
  )
}

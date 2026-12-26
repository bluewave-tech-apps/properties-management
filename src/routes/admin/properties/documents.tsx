import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import {
  formatDate,
  formatInteger,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import {
  listDocumentTypesFn,
  listPropertyDocumentsFn,
  reviewPropertyDocumentFn,
  verifyPropertyDocumentFn,
} from '@/modules/properties/interface/pm-docs-media-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/documents')({
  component: DocumentsPage,
})

function DocumentsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('documents.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [tab, setTab] = useState('all')

  const docsQ = useQuery({
    queryKey: queryKeys.pmDocuments(adminUser.activeCompanyId, { tab }),
    queryFn: () =>
      listPropertyDocumentsFn({
        data:
          tab === 'expiring'
            ? { expiringWithinDays: 30 }
            : tab === 'verify'
              ? { verificationStatus: 'PENDING' }
              : tab === 'approve'
                ? { approvalStatus: 'PENDING_APPROVAL' }
                : {},
      }),
  })
  const typesQ = useQuery({
    queryKey: queryKeys.pmDocumentTypes(adminUser.activeCompanyId),
    queryFn: () => listDocumentTypesFn(),
  })

  const targetLabels = t('enums.targetType', { returnObjects: true }) as Record<string, string>
  const verificationLabels = t('enums.verificationStatus', { returnObjects: true }) as Record<string, string>
  const approvalLabels = t('enums.approvalStatus', { returnObjects: true }) as Record<string, string>
  const yes = t('app.yes', { ns: 'common' })
  const no = t('app.no', { ns: 'common' })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['pm', 'documents'] })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('documents.title')}
        subtitle={t('documents.subtitle')}
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">{t('documents.tabs.all')}</TabsTrigger>
          <TabsTrigger value="verify">{t('documents.tabs.verify')}</TabsTrigger>
          <TabsTrigger value="approve">{t('documents.tabs.approve')}</TabsTrigger>
          <TabsTrigger value="expiring">{t('documents.tabs.expiring')}</TabsTrigger>
          <TabsTrigger value="types">{t('documents.tabs.types')}</TabsTrigger>
        </TabsList>

        <TabsContent value="types" className="pt-4">
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('documents.typeColumns.type')}</TableHead>
                  <TableHead>{t('documents.typeColumns.category')}</TableHead>
                  <TableHead>{t('documents.typeColumns.expiryReq')}</TableHead>
                  <TableHead>{t('documents.typeColumns.verifyReq')}</TableHead>
                  <TableHead>{t('documents.typeColumns.approvalReq')}</TableHead>
                  <TableHead>{t('documents.typeColumns.mandatory')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typesQ.data?.map((dt) => (
                  <TableRow key={dt.id}>
                    <TableCell>
                      <p className="font-medium">{pickLocalized(dt.nameEn, dt.nameAr, locale)}</p>
                      <p className="font-mono text-[11px] text-cobalt" dir="ltr">{dt.code}</p>
                    </TableCell>
                    <TableCell className="text-xs">{pickLocalized(dt.categoryEn, dt.categoryAr, locale)}</TableCell>
                    <TableCell className="text-xs">{dt.requiresExpiryDate ? yes : no}</TableCell>
                    <TableCell className="text-xs">{dt.requiresVerification ? yes : no}</TableCell>
                    <TableCell className="text-xs">{dt.requiresApproval ? yes : no}</TableCell>
                    <TableCell className="text-xs">{dt.isMandatory ? yes : no}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {tab !== 'types' && (
          <TabsContent value={tab} className="pt-4">
            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('documents.columns.title')}</TableHead>
                    <TableHead>{t('documents.columns.target')}</TableHead>
                    <TableHead>{t('documents.columns.type')}</TableHead>
                    <TableHead>{t('documents.columns.version')}</TableHead>
                    <TableHead>{t('documents.columns.expiry')}</TableHead>
                    <TableHead>{t('documents.columns.verify')}</TableHead>
                    <TableHead>{t('documents.columns.approval')}</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(docsQ.data ?? []).length > 0 ? docsQ.data?.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>
                        <p className="font-medium">{pickLocalized(d.titleEn, d.titleAr, locale)}</p>
                        <p className="text-xs text-muted-foreground" dir="ltr">{d.referenceNumber ?? '—'}</p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {targetLabels[d.targetType] ?? d.targetType}:{' '}
                        <span dir="ltr">{d.property?.code ?? d.building?.code ?? d.unit?.code ?? d.agreement?.agreementNumber ?? '—'}</span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {pickLocalized(d.documentType.nameEn, d.documentType.nameAr, locale)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {t('units.version', { version: formatInteger(d.currentVersionNo, locale) })}
                      </TableCell>
                      <TableCell className="text-xs">{d.expiryDate ? formatDate(d.expiryDate, locale) : '—'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {verificationLabels[d.verificationStatus] ?? d.verificationStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {approvalLabels[d.approvalStatus] ?? d.approvalStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="flex gap-1">
                        {d.verificationStatus === 'PENDING' && hasClientPermission(adminUser, 'properties.document.verify') && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              try {
                                await verifyPropertyDocumentFn({ data: { id: d.id, decision: 'VERIFY' } })
                                await refresh()
                                toast.success(t('documents.verifiedToast'))
                              } catch (err) {
                                toast.error(translateError(err, t))
                              }
                            }}
                          >
                            {t('documents.verify')}
                          </Button>
                        )}
                        {d.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.document.approve') && (
                          <Button
                            size="sm"
                            onClick={async () => {
                              try {
                                await reviewPropertyDocumentFn({ data: { id: d.id, decision: 'APPROVE' } })
                                await refresh()
                                toast.success(t('documents.approvedToast'))
                              } catch (err) {
                                toast.error(translateError(err, t))
                              }
                            }}
                          >
                            {t('documents.approve')}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )) : (
                    <TableRow>
                      <TableCell colSpan={8} className="h-24 text-center text-sm text-muted-foreground">
                        {t('documents.empty')}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}

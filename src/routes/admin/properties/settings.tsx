import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { getSiteName, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { getPmSettingsFn, updatePmSettingsFn } from '@/modules/properties/interface/pm-properties-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/settings')({
  component: PropertySettingsPage,
})

function PropertySettingsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('settings.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const settingsQ = useQuery({
    queryKey: queryKeys.pmSettings(adminUser.activeCompanyId),
    queryFn: () => getPmSettingsFn(),
  })
  const [form, setForm] = useState({
    requirePropertyApproval: false,
    requireDocumentApproval: false,
    requireMediaApproval: false,
    requireTransformationApproval: true,
    requireValuationApproval: true,
    requireAgreementApproval: true,
    unitAreaTolerancePercent: 2,
    propertyCodePrefix: 'PRP',
    buildingCodePrefix: 'BLD',
    unitCodePrefix: 'UNT',
    agreementCodePrefix: 'MGA',
    documentExpiryWarningDays: 30,
    agreementExpiryWarningDays: 30,
  })

  useEffect(() => {
    if (settingsQ.data) setForm(settingsQ.data)
  }, [settingsQ.data])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await updatePmSettingsFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'settings'] })
      toast.success(t('settings.savedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />
      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">{t('settings.approvalToggles')}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ['requirePropertyApproval', t('settings.toggles.requirePropertyApproval')],
                ['requireDocumentApproval', t('settings.toggles.requireDocumentApproval')],
                ['requireMediaApproval', t('settings.toggles.requireMediaApproval')],
                ['requireTransformationApproval', t('settings.toggles.requireTransformationApproval')],
                ['requireValuationApproval', t('settings.toggles.requireValuationApproval')],
                ['requireAgreementApproval', t('settings.toggles.requireAgreementApproval')],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between rounded-lg border border-border p-3">
                <Label>{label}</Label>
                <Switch checked={form[key]} onCheckedChange={(v) => setForm({ ...form, [key]: v })} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t('settings.tolerancePrefixes')}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t('settings.fields.unitAreaTolerancePercent')}</Label>
              <Input
                dir="ltr"
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={form.unitAreaTolerancePercent}
                onChange={(e) => setForm({ ...form, unitAreaTolerancePercent: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('settings.fields.documentExpiryWarningDays')}</Label>
              <Input
                dir="ltr"
                type="number"
                min={1}
                max={365}
                value={form.documentExpiryWarningDays}
                onChange={(e) => setForm({ ...form, documentExpiryWarningDays: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('settings.fields.agreementExpiryWarningDays')}</Label>
              <Input
                dir="ltr"
                type="number"
                min={1}
                max={365}
                value={form.agreementExpiryWarningDays}
                onChange={(e) => setForm({ ...form, agreementExpiryWarningDays: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('settings.fields.propertyCodePrefix')}</Label>
              <Input
                dir="ltr"
                value={form.propertyCodePrefix}
                onChange={(e) => setForm({ ...form, propertyCodePrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('settings.fields.buildingCodePrefix')}</Label>
              <Input
                dir="ltr"
                value={form.buildingCodePrefix}
                onChange={(e) => setForm({ ...form, buildingCodePrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('settings.fields.unitCodePrefix')}</Label>
              <Input
                dir="ltr"
                value={form.unitCodePrefix}
                onChange={(e) => setForm({ ...form, unitCodePrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('settings.fields.agreementCodePrefix')}</Label>
              <Input
                dir="ltr"
                value={form.agreementCodePrefix}
                onChange={(e) => setForm({ ...form, agreementCodePrefix: e.target.value.toUpperCase() })}
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit">{t('settings.save')}</Button>
      </form>
    </div>
  )
}

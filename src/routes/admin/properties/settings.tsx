import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { queryKeys } from '@/core/query/query-keys'
import { getPmSettingsFn, updatePmSettingsFn } from '@/modules/properties/interface/pm-properties-fns'

export const Route = createFileRoute('/admin/properties/settings')({
  component: PropertySettingsPage,
})

function PropertySettingsPage() {
  const { adminUser } = Route.useRouteContext()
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
      toast.success('Property Management settings saved.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save settings')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Property Management Settings" subtitle="Approval toggles, transformation area tolerance, code prefixes, and expiry alert windows." />
      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Approval Workflow Toggles</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ['requirePropertyApproval', 'Require Property Registration Approval'],
                ['requireDocumentApproval', 'Require Document Approval'],
                ['requireMediaApproval', 'Require Media Approval Before Publish'],
                ['requireTransformationApproval', 'Require Unit Split/Merge Approval'],
                ['requireValuationApproval', 'Require Valuation Approval'],
                ['requireAgreementApproval', 'Require Management Agreement Approval'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between rounded-lg border border-emerald-900/10 p-3">
                <Label>{label}</Label>
                <Switch checked={form[key]} onCheckedChange={(v) => setForm({ ...form, [key]: v })} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Tolerance, Prefixes & Expiry Alerts</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5"><Label>Unit Area Tolerance (%)</Label><Input type="number" step="0.1" min={0} max={100} value={form.unitAreaTolerancePercent} onChange={(e) => setForm({ ...form, unitAreaTolerancePercent: Number(e.target.value) })} /></div>
            <div className="space-y-1.5"><Label>Document Expiry Warning (days)</Label><Input type="number" min={1} max={365} value={form.documentExpiryWarningDays} onChange={(e) => setForm({ ...form, documentExpiryWarningDays: Number(e.target.value) })} /></div>
            <div className="space-y-1.5"><Label>Agreement Expiry Warning (days)</Label><Input type="number" min={1} max={365} value={form.agreementExpiryWarningDays} onChange={(e) => setForm({ ...form, agreementExpiryWarningDays: Number(e.target.value) })} /></div>
            <div className="space-y-1.5"><Label>Property Code Prefix</Label><Input value={form.propertyCodePrefix} onChange={(e) => setForm({ ...form, propertyCodePrefix: e.target.value.toUpperCase() })} /></div>
            <div className="space-y-1.5"><Label>Building Code Prefix</Label><Input value={form.buildingCodePrefix} onChange={(e) => setForm({ ...form, buildingCodePrefix: e.target.value.toUpperCase() })} /></div>
            <div className="space-y-1.5"><Label>Unit Code Prefix</Label><Input value={form.unitCodePrefix} onChange={(e) => setForm({ ...form, unitCodePrefix: e.target.value.toUpperCase() })} /></div>
            <div className="space-y-1.5"><Label>Agreement Code Prefix</Label><Input value={form.agreementCodePrefix} onChange={(e) => setForm({ ...form, agreementCodePrefix: e.target.value.toUpperCase() })} /></div>
          </CardContent>
        </Card>

        <Button type="submit">Save Settings</Button>
      </form>
    </div>
  )
}

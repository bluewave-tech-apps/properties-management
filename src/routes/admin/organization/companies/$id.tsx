import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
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
import { queryKeys } from '@/core/query/query-keys'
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
  const queryClient = useQueryClient()
  const [suspendOpen, setSuspendOpen] = useState(false)
  const [reason, setReason] = useState('')

  const query = useQuery({
    queryKey: queryKeys.company(id),
    queryFn: () => getCompanyFn({ data: { id } }),
  })

  const company = query.data
  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (!company) return <div className="text-sm text-red-700">Company not found.</div>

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
      toast.success('Settings updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update settings')
    }
  }

  const handleStatusChange = async (status: 'ACTIVE' | 'SUSPENDED') => {
    try {
      await changeCompanyStatusFn({ data: { id: company.id, status, reason } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.company(id) })
      toast.success(`Company status set to ${status}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${company.legalNameEn} (${company.code})`}
        subtitle={`${company.legalNameAr} · ${company.companyType.replace('_', ' ')}`}
        actions={
          <>
            <StatusBadge status={company.status} />
            {company.status === 'ACTIVE' ? (
              <Button variant="destructive" size="sm" onClick={() => setSuspendOpen(true)}>
                Suspend Company
              </Button>
            ) : (
              <Button size="sm" onClick={() => handleStatusChange('ACTIVE')}>
                Activate Company
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <Link to="/admin/organization/companies">Back</Link>
            </Button>
          </>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="branches">Branches ({company._count.branches})</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Legal & Registration</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Code (Immutable)</span><span className="font-mono font-semibold">{company.code}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax Reg. No</span><span>{company.taxRegistrationNo ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Commercial Reg.</span><span>{company.commercialRegistrationNo ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Subscription Ref</span><span>{company.subscriptionRef ?? '—'}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Localization & Contact</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Country / City</span><span>{company.country.nameEn} {company.city ? `/ ${company.city.nameEn}` : ''}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Currency</span><span className="font-medium">{company.currency.code} ({company.currency.symbol})</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Timezone</span><span>{company.timezone.ianaName}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Email / Phone</span><span>{company.email ?? '—'} / {company.phone ?? '—'}</span></div>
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
                    <TableHead>Code</TableHead>
                    <TableHead>Branch Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {company.branches.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono text-xs">{b.code}</TableCell>
                      <TableCell className="font-medium">{b.nameEn} {b.isHeadOffice && <span className="ms-2 rounded bg-cobalt-soft px-1.5 py-0.5 text-[10px] font-bold text-tint-teal-ink">HQ</span>}</TableCell>
                      <TableCell className="text-xs">{b.branchType}</TableCell>
                      <TableCell><StatusBadge status={b.status} /></TableCell>
                      <TableCell>
                        <Link to="/admin/organization/branches/$id" params={{ id: b.id }} className="text-xs text-cobalt hover:underline">
                          View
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
              <CardHeader><CardTitle className="text-base">Company Governance & Security Settings</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {[
                  { key: 'allowMultipleHeadOffices', title: 'Allow Multiple Active Head Offices', desc: 'Disable to enforce a strict single active head office via DB trigger.' },
                  { key: 'requireEmployeeApproval', title: 'Require Approval on Employee Creation', desc: 'New employees enter PENDING_APPROVAL until reviewed.' },
                  { key: 'requireTransferApproval', title: 'Require Approval on Employee Transfers', desc: 'Transfers route through the Approvals queue.' },
                  { key: 'autoRevokeAccessOnTermination', title: 'Auto-Revoke Access on Termination', desc: 'Immediately deny permissions for terminated/suspended employees.' },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between rounded-lg border border-border p-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <Switch
                      checked={Boolean((s as unknown as Record<string, unknown>)[item.key])}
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
        title="Suspend Company"
        description="Suspending preserves all historical records while blocking operational access."
        destructive
        confirmLabel="Suspend"
        onConfirm={() => handleStatusChange('SUSPENDED')}
      >
        <div className="space-y-1.5">
          <Label htmlFor="suspendReason">Reason</Label>
          <Input id="suspendReason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Compliance hold, restructuring..." />
        </div>
      </ConfirmDialog>
    </div>
  )
}

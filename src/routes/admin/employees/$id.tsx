import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRight } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { changeEmployeeStatusFn, getEmployeeFn, transferEmployeeFn } from '@/modules/employees/interface/server-fns'
import { listBranchesFn, listDepartmentsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/employees/$id')({
  component: EmployeeProfilePage,
})

function EmployeeProfilePage() {
  const { id } = Route.useParams()
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const query = useQuery({ queryKey: queryKeys.employee(id), queryFn: () => getEmployeeFn({ data: { id } }) })
  const branches = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const depts = useQuery({ queryKey: queryKeys.departments(adminUser.activeCompanyId), queryFn: () => listDepartmentsFn({ data: {} }) })

  const [transferOpen, setTransferOpen] = useState(false)
  const [transferForm, setTransferForm] = useState({
    newBranchId: '',
    newDepartmentId: '',
    newJobTitleEn: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    eventType: 'TRANSFERRED' as 'TRANSFERRED' | 'PROMOTED',
    reason: '',
  })

  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (!query.data) return <div className="text-sm text-red-700">Employee not found.</div>

  const { employee: emp, auditLogs } = query.data
  const activeLink = emp.userLinks.find((l) => l.isActive)

  const handleOpenTransfer = () => {
    setTransferForm({
      newBranchId: emp.primaryBranchId,
      newDepartmentId: emp.primaryDepartmentId,
      newJobTitleEn: emp.jobTitleEn,
      effectiveDate: new Date().toISOString().slice(0, 10),
      eventType: 'TRANSFERRED',
      reason: '',
    })
    setTransferOpen(true)
  }

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await transferEmployeeFn({ data: { employeeId: emp.id, ...transferForm } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.employee(id) })
      setTransferOpen(false)
      toast.success(res.pendingApproval ? 'Transfer submitted for approval' : 'Transfer completed & logged')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transfer failed')
    }
  }

  const handleStatusChange = async (status: 'ACTIVE' | 'SUSPENDED' | 'TERMINATED') => {
    const reason = window.prompt(`Reason for setting status to ${status}:`)
    if (!reason || reason.trim().length < 2) return
    try {
      await changeEmployeeStatusFn({ data: { employeeId: emp.id, status, reason } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.employee(id) })
      toast.success(`Employee status updated to ${status}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change status')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${emp.fullNameEn} (${emp.employeeNumber})`}
        subtitle={`${emp.jobTitleEn} · ${emp.primaryBranch.nameEn} / ${emp.primaryDepartment.nameEn}`}
        actions={
          <>
            <StatusBadge status={emp.status} />
            <Button variant="outline" size="sm" onClick={handleOpenTransfer} className="gap-1.5">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {t('employees.transferEmployee')}
            </Button>
            {emp.status === 'ACTIVE' && (
              <Button variant="destructive" size="sm" onClick={() => handleStatusChange('SUSPENDED')}>
                Suspend
              </Button>
            )}
            {emp.status === 'SUSPENDED' && (
              <Button size="sm" onClick={() => handleStatusChange('ACTIVE')}>Reinstate</Button>
            )}
            <Button variant="outline" size="sm" asChild><Link to="/admin/employees">Back</Link></Button>
          </>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t('employees.tabs.overview')}</TabsTrigger>
          <TabsTrigger value="personal">{t('employees.tabs.personal')}</TabsTrigger>
          <TabsTrigger value="employment">{t('employees.tabs.employment')}</TabsTrigger>
          <TabsTrigger value="org">{t('employees.tabs.org')}</TabsTrigger>
          <TabsTrigger value="teams">{t('employees.tabs.teams')}</TabsTrigger>
          <TabsTrigger value="account">{t('employees.tabs.account')}</TabsTrigger>
          <TabsTrigger value="roles">{t('employees.tabs.roles')}</TabsTrigger>
          <TabsTrigger value="scopes">{t('employees.tabs.scopes')}</TabsTrigger>
          <TabsTrigger value="properties">{t('employees.tabs.properties')}</TabsTrigger>
          <TabsTrigger value="audit">{t('employees.tabs.audit')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 md:grid-cols-3">
            <Card><CardHeader><CardTitle className="text-sm">Employment</CardTitle></CardHeader><CardContent className="text-sm space-y-1"><p>Type: <b>{emp.employmentType.replace('_', ' ')}</b></p><p>Hired: <b>{new Date(emp.hireDate).toLocaleDateString()}</b></p><p>Manager: <b>{emp.reportingManager?.fullNameEn ?? '—'}</b></p></CardContent></Card>
            <Card><CardHeader><CardTitle className="text-sm">Placement</CardTitle></CardHeader><CardContent className="text-sm space-y-1"><p>Branch: <b>{emp.primaryBranch.nameEn}</b></p><p>Dept: <b>{emp.primaryDepartment.nameEn}</b></p><p>Direct Reports: <b>{emp.directReports.length}</b></p></CardContent></Card>
            <Card><CardHeader><CardTitle className="text-sm">Identity & Access</CardTitle></CardHeader><CardContent className="text-sm space-y-1"><p>Account: <b>{activeLink?.userProfile.email ?? 'Unlinked'}</b></p><p>Roles: <b>{activeLink?.userProfile.roleAssignments.length ?? 0}</b></p><p>Teams: <b>{emp.teamMemberships.filter((m) => m.status === 'ACTIVE').length}</b></p></CardContent></Card>
          </div>
        </TabsContent>

        <TabsContent value="personal">
          <Card><CardContent className="grid gap-3 p-6 text-sm sm:grid-cols-2">
            <div><span className="text-muted-foreground">English Name</span><p className="font-medium">{emp.fullNameEn}</p></div>
            <div><span className="text-muted-foreground">Arabic Name</span><p className="font-medium">{emp.fullNameAr ?? '—'}</p></div>
            <div><span className="text-muted-foreground">Work Email</span><p className="font-medium">{emp.workEmail ?? '—'}</p></div>
            <div><span className="text-muted-foreground">Phone / Mobile</span><p className="font-medium">{emp.phone ?? '—'} / {emp.mobile ?? '—'}</p></div>
            <div className="sm:col-span-2"><span className="text-muted-foreground">Address</span><p className="font-medium">{emp.addressLine ?? '—'}</p></div>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="employment">
          <Card>
            <CardHeader><CardTitle className="text-base">Employment History</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Event</TableHead><TableHead>Effective Date</TableHead><TableHead>Status Change</TableHead><TableHead>Reason</TableHead><TableHead>Recorded By</TableHead></TableRow></TableHeader>
                <TableBody>
                  {emp.employmentHistory.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="font-semibold text-xs">{h.eventType}</TableCell>
                      <TableCell className="text-xs">{new Date(h.effectiveDate).toLocaleDateString()}</TableCell>
                      <TableCell className="text-xs">{h.previousStatus ?? '—'} → {h.newStatus ?? '—'}</TableCell>
                      <TableCell className="text-xs">{h.reason ?? '—'}</TableCell>
                      <TableCell className="text-xs">{h.recordedBy?.email ?? 'system'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="org">
          <div className="grid gap-4 md:grid-cols-2">
            <Card><CardHeader><CardTitle className="text-base">Branch Assignments</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
              {emp.branchAssignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div><p className="font-medium">{a.branch.nameEn} {a.isPrimary && <span className="text-[10px] font-bold text-cobalt">[PRIMARY]</span>}</p><p className="text-xs text-muted-foreground">{new Date(a.effectiveFrom).toLocaleDateString()} → {a.effectiveTo ? new Date(a.effectiveTo).toLocaleDateString() : 'Present'}</p></div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </CardContent></Card>
            <Card><CardHeader><CardTitle className="text-base">Department Assignments</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
              {emp.departmentAssignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div><p className="font-medium">{a.department.nameEn} {a.isPrimary && <span className="text-[10px] font-bold text-cobalt">[PRIMARY]</span>}</p><p className="text-xs text-muted-foreground">{new Date(a.effectiveFrom).toLocaleDateString()} → {a.effectiveTo ? new Date(a.effectiveTo).toLocaleDateString() : 'Present'}</p></div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </CardContent></Card>
          </div>
        </TabsContent>

        <TabsContent value="teams">
          <Card><CardContent className="p-4 space-y-2 text-sm">
            {emp.teamMemberships.length ? emp.teamMemberships.map((m) => (
              <div key={m.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <div><Link to="/admin/teams/$id" params={{ id: m.team.id }} className="font-medium text-cobalt hover:underline">{m.team.nameEn}</Link><p className="text-xs text-muted-foreground">{m.roleLabel ?? 'Member'}</p></div>
                <StatusBadge status={m.status} />
              </div>
            )) : <p className="text-xs text-muted-foreground">Not assigned to any team.</p>}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="account">
          <Card><CardContent className="p-6 text-sm space-y-2">
            {activeLink ? (
              <>
                <p>Email: <Link to="/admin/users/$id" params={{ id: activeLink.userProfile.id }} className="font-medium text-cobalt hover:underline">{activeLink.userProfile.email}</Link></p>
                <p>Status: <StatusBadge status={activeLink.userProfile.accountStatus} /></p>
                <p>Linked At: {new Date(activeLink.linkedAt).toLocaleString()}</p>
              </>
            ) : <p className="text-muted-foreground">No user account linked. Link or invite a user from <Link to="/admin/users" className="text-cobalt underline">User Accounts</Link>.</p>}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="roles">
          <Card><CardContent className="p-4 space-y-2 text-sm">
            {activeLink?.userProfile.roleAssignments.length ? activeLink.userProfile.roleAssignments.map((ra) => (
              <div key={ra.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <div><p className="font-medium">{ra.role.nameEn}</p><p className="font-mono text-xs text-muted-foreground">{ra.role.code}</p></div>
                <StatusBadge status={ra.status} />
              </div>
            )) : <p className="text-xs text-muted-foreground">No active company roles assigned.</p>}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="scopes">
          <Card><CardContent className="p-4 space-y-2 text-sm">
            {activeLink?.userProfile.roleAssignments.flatMap((ra) => ra.scopes).length ? (
              activeLink.userProfile.roleAssignments.flatMap((ra) => ra.scopes).map((s) => (
                <div key={s.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div><p className="font-medium">{s.dataScope.nameEn}</p><p className="text-xs text-muted-foreground">{s.dataScope.scopeType}</p></div>
                </div>
              ))
            ) : <p className="text-xs text-muted-foreground">No explicit data scopes attached.</p>}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="properties">
          <Card><CardContent className="p-4 space-y-2 text-sm">
            {emp.propertyAssignments.length || emp.portfolioAssignments.length ? (
              <>
                {emp.propertyAssignments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between border-b pb-2">
                    <div><p className="font-mono text-xs font-semibold">Property: {p.propertyId} {p.unitId ? `/ Unit: ${p.unitId}` : ''}</p><p className="text-xs text-muted-foreground">{p.responsibility}</p></div>
                    <StatusBadge status={p.status} />
                  </div>
                ))}
                {emp.portfolioAssignments.map((pf) => (
                  <div key={pf.id} className="flex items-center justify-between border-b pb-2">
                    <div><p className="font-medium">Portfolio: {pf.portfolio.nameEn}</p><p className="text-xs text-muted-foreground">{pf.responsibility}</p></div>
                    <StatusBadge status={pf.status} />
                  </div>
                ))}
              </>
            ) : <p className="text-xs text-muted-foreground">No property or portfolio assignments yet.</p>}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Action</TableHead><TableHead>Actor</TableHead><TableHead>Reason</TableHead><TableHead>When</TableHead></TableRow></TableHeader>
              <TableBody>
                {auditLogs.length ? auditLogs.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-mono text-xs">{a.action}</TableCell>
                    <TableCell className="text-xs">{a.actorEmail ?? 'system'}</TableCell>
                    <TableCell className="text-xs">{a.reason ?? '—'}</TableCell>
                    <TableCell className="text-xs">{new Date(a.createdAt).toLocaleString()}</TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">No audit history.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Transfer / Promote Employee (Workflow C)</DialogTitle></DialogHeader>
          <form onSubmit={handleTransfer} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Event Type</Label>
                <select className="h-10 w-full rounded-md border px-3 text-sm" value={transferForm.eventType} onChange={(e) => setTransferForm({ ...transferForm, eventType: e.target.value as 'TRANSFERRED' | 'PROMOTED' })}>
                  <option value="TRANSFERRED">Transfer</option>
                  <option value="PROMOTED">Promotion</option>
                </select>
              </div>
              <div className="space-y-1"><Label>Effective Date *</Label><Input type="date" required value={transferForm.effectiveDate} onChange={(e) => setTransferForm({ ...transferForm, effectiveDate: e.target.value })} /></div>
              <div className="space-y-1">
                <Label>New Branch *</Label>
                <select required className="h-10 w-full rounded-md border px-3 text-sm" value={transferForm.newBranchId} onChange={(e) => setTransferForm({ ...transferForm, newBranchId: e.target.value })}>
                  {branches.data?.map((b) => <option key={b.id} value={b.id}>{b.nameEn}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label>New Department *</Label>
                <select required className="h-10 w-full rounded-md border px-3 text-sm" value={transferForm.newDepartmentId} onChange={(e) => setTransferForm({ ...transferForm, newDepartmentId: e.target.value })}>
                  {depts.data?.map((d) => <option key={d.id} value={d.id}>{d.nameEn}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1"><Label>New Job Title</Label><Input value={transferForm.newJobTitleEn} onChange={(e) => setTransferForm({ ...transferForm, newJobTitleEn: e.target.value })} /></div>
            <div className="space-y-1"><Label>Reason *</Label><Input required value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} placeholder="Regional expansion, promotion..." /></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTransferOpen(false)}>Cancel</Button>
              <Button type="submit">Submit Transfer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

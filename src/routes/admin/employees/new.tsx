import { useState } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { queryKeys } from '@/core/query/query-keys'
import { createEmployeeFn, listEmployeesFn } from '@/modules/employees/interface/server-fns'
import { listBranchesFn, listDepartmentsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/employees/new')({
  component: CreateEmployeePage,
})

function CreateEmployeePage() {
  const { adminUser } = Route.useRouteContext()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const branches = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const depts = useQuery({ queryKey: queryKeys.departments(adminUser.activeCompanyId), queryFn: () => listDepartmentsFn({ data: {} }) })
  const managers = useQuery({ queryKey: queryKeys.employees(adminUser.activeCompanyId, { status: 'ACTIVE' }), queryFn: () => listEmployeesFn({ data: { status: 'ACTIVE', pageSize: 100 } }) })

  const [form, setForm] = useState({
    employeeNumber: '',
    firstNameEn: '',
    lastNameEn: '',
    firstNameAr: '',
    lastNameAr: '',
    workEmail: '',
    phone: '',
    mobile: '',
    primaryBranchId: '',
    primaryDepartmentId: '',
    jobTitleEn: '',
    jobTitleAr: '',
    employmentType: 'FULL_TIME' as const,
    hireDate: new Date().toISOString().slice(0, 10),
    reportingManagerId: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const emp = await createEmployeeFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['employees'] })
      toast.success(`Employee ${emp.employeeNumber} created (${emp.status})`)
      await navigate({ to: '/admin/employees/$id', params: { id: emp.id } })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create employee')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Add Employee"
        subtitle="Workflow B: Personal details, employment placement, branch/department assignments, and audit history."
        actions={<Button variant="outline" asChild><Link to="/admin/employees">Cancel</Link></Button>}
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">1. Personal Information</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Employee Number *</Label><Input required placeholder="EMP-001" value={form.employeeNumber} onChange={(e) => setForm({ ...form, employeeNumber: e.target.value.toUpperCase() })} /></div>
            <div className="space-y-1.5"><Label>Work Email</Label><Input type="email" value={form.workEmail} onChange={(e) => setForm({ ...form, workEmail: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>First Name (EN) *</Label><Input required value={form.firstNameEn} onChange={(e) => setForm({ ...form, firstNameEn: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Last Name (EN) *</Label><Input required value={form.lastNameEn} onChange={(e) => setForm({ ...form, lastNameEn: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>First Name (AR)</Label><Input dir="rtl" value={form.firstNameAr} onChange={(e) => setForm({ ...form, firstNameAr: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Last Name (AR)</Label><Input dir="rtl" value={form.lastNameAr} onChange={(e) => setForm({ ...form, lastNameAr: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Mobile</Label><Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">2. Employment & Organizational Placement</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Primary Branch *</Label>
              <select required className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm" value={form.primaryBranchId} onChange={(e) => setForm({ ...form, primaryBranchId: e.target.value })}>
                <option value="">Select branch…</option>
                {branches.data?.map((b) => <option key={b.id} value={b.id}>{b.nameEn} ({b.code})</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Primary Department *</Label>
              <select required className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm" value={form.primaryDepartmentId} onChange={(e) => setForm({ ...form, primaryDepartmentId: e.target.value })}>
                <option value="">Select department…</option>
                {depts.data?.map((d) => <option key={d.id} value={d.id}>{'— '.repeat(d.depth)}{d.nameEn}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label>Job Title (EN) *</Label><Input required value={form.jobTitleEn} onChange={(e) => setForm({ ...form, jobTitleEn: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Job Title (AR)</Label><Input dir="rtl" value={form.jobTitleAr} onChange={(e) => setForm({ ...form, jobTitleAr: e.target.value })} /></div>
            <div className="space-y-1.5">
              <Label>Employment Type</Label>
              <select className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm" value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value as typeof form.employmentType })}>
                {['FULL_TIME', 'PART_TIME', 'CONTRACT', 'TEMPORARY', 'CONSULTANT', 'COMMISSION_BASED'].map((et) => (
                  <option key={et} value={et}>{et.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5"><Label>Hire Date *</Label><Input type="date" required value={form.hireDate} onChange={(e) => setForm({ ...form, hireDate: e.target.value })} /></div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Reporting Manager</Label>
              <select className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm" value={form.reportingManagerId} onChange={(e) => setForm({ ...form, reportingManagerId: e.target.value })}>
                <option value="">None</option>
                {managers.data?.items.map((m) => <option key={m.id} value={m.id}>{m.fullNameEn} — {m.jobTitleEn}</option>)}
              </select>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate({ to: '/admin/employees' })}>Cancel</Button>
          <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save Employee'}</Button>
        </div>
      </form>
    </div>
  )
}

import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { addTeamMemberFn, endTeamMemberFn, getTeamFn } from '@/modules/organization/interface/server-fns'
import { listEmployeesFn } from '@/modules/employees/interface/server-fns'

export const Route = createFileRoute('/admin/teams/$id')({
  component: TeamDetailsPage,
})

function TeamDetailsPage() {
  const { id } = Route.useParams()
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [employeeId, setEmployeeId] = useState('')
  const [roleLabel, setRoleLabel] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))

  const teamQ = useQuery({ queryKey: queryKeys.team(id), queryFn: () => getTeamFn({ data: { id } }) })
  const empsQ = useQuery({
    queryKey: queryKeys.employees(adminUser.activeCompanyId, { status: 'ACTIVE' }),
    queryFn: () => listEmployeesFn({ data: { status: 'ACTIVE', pageSize: 100 } }),
  })

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!employeeId) return
    try {
      await addTeamMemberFn({ data: { teamId: id, employeeId, roleLabel, effectiveFrom } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.team(id) })
      setEmployeeId('')
      setRoleLabel('')
      toast.success('Member added to team')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add member')
    }
  }

  const handleEnd = async (memberId: string) => {
    try {
      await endTeamMemberFn({ data: { id: memberId } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.team(id) })
      toast.success('Membership ended')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    }
  }

  const t = teamQ.data
  if (teamQ.isLoading) return <div className="h-48 animate-pulse rounded-xl bg-emerald-900/10" />
  if (!t) return <div className="text-sm text-red-700">Team not found.</div>

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.nameEn} (${t.code})`}
        subtitle={t.description ?? t.nameAr}
        actions={<Button variant="outline" size="sm" asChild><Link to="/admin/teams">Back</Link></Button>}
      />

      <Card>
        <CardHeader><CardTitle className="text-base">Assign Team Member</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Employee</Label>
              <select required className="h-10 w-full rounded-md border border-emerald-900/20 px-3 text-sm" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">Select…</option>
                {empsQ.data?.items.map((emp) => <option key={emp.id} value={emp.id}>{emp.fullNameEn} ({emp.employeeNumber})</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Role Label</Label><Input value={roleLabel} onChange={(e) => setRoleLabel(e.target.value)} placeholder="Lead / Senior Agent" /></div>
            <div className="space-y-1"><Label>Effective From</Label><Input type="date" required value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} /></div>
            <div className="flex items-end"><Button type="submit" className="w-full">Add Member</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Membership & History ({t.members.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Employee</TableHead><TableHead>Dept / Branch</TableHead><TableHead>Role</TableHead><TableHead>Effective</TableHead><TableHead>Status</TableHead><TableHead /></TableRow>
            </TableHeader>
            <TableBody>
              {t.members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <Link to="/admin/employees/$id" params={{ id: m.employee.id }} className="font-medium text-emerald-700 hover:underline">
                      {m.employee.fullNameEn}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs">{m.employee.primaryDepartment.nameEn} / {m.employee.primaryBranch.nameEn}</TableCell>
                  <TableCell className="text-xs">{m.roleLabel ?? 'Member'}</TableCell>
                  <TableCell className="text-xs">{new Date(m.effectiveFrom).toLocaleDateString()} → {m.effectiveTo ? new Date(m.effectiveTo).toLocaleDateString() : 'Present'}</TableCell>
                  <TableCell><StatusBadge status={m.status} /></TableCell>
                  <TableCell>
                    {m.status === 'ACTIVE' && (
                      <Button variant="ghost" size="sm" onClick={() => handleEnd(m.id)}>End</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

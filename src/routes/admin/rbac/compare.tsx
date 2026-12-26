import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Check, Minus } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { compareRolesFn, listRolesFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/compare')({
  component: RoleComparePage,
})

function RoleComparePage() {
  const { adminUser } = Route.useRouteContext()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [onlyDiff, setOnlyDiff] = useState(false)

  const rolesQ = useQuery({
    queryKey: queryKeys.roles(adminUser.activeCompanyId),
    queryFn: () => listRolesFn({ data: {} }),
  })
  const compareQ = useQuery({
    queryKey: ['rbac', 'compare', selectedIds],
    queryFn: () => compareRolesFn({ data: { roleIds: selectedIds } }),
    enabled: selectedIds.length >= 2,
  })

  const toggleRole = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compare Roles"
        subtitle="Select 2 to 4 roles to compare permissions side-by-side."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/rbac">Back to Roles</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap gap-2">
            {rolesQ.data?.map((r) => {
              const active = selectedIds.includes(r.id)
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleRole(r.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  {r.nameEn}
                </button>
              )
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-emerald-900/70">
            <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
            Show only differences
          </label>
        </CardContent>
      </Card>

      {compareQ.data && (
        <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Permission</TableHead>
                {compareQ.data.roles.map((r) => (
                  <TableHead key={r.id} className="text-center">
                    <div className="font-semibold">{r.nameEn}</div>
                    <Badge variant="outline" className="mt-1 text-[10px]">Rank {r.hierarchyRank}</Badge>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {compareQ.data.modules.flatMap((mod) =>
                mod.permissions
                  .filter((p) => {
                    if (!onlyDiff) return true
                    const flags = compareQ.data!.roles.map((r) => r.permissionIds.includes(p.id))
                    return flags.some((f) => f !== flags[0])
                  })
                  .map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="text-xs font-medium text-emerald-950">{p.nameEn}</p>
                        <p className="font-mono text-[11px] text-emerald-700">{p.code}</p>
                      </TableCell>
                      {compareQ.data!.roles.map((r) => (
                        <TableCell key={r.id} className="text-center">
                          {r.permissionIds.includes(p.id) ? (
                            <Check className="mx-auto h-4 w-4 text-emerald-700" />
                          ) : (
                            <Minus className="mx-auto h-4 w-4 text-emerald-900/20" />
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  )),
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

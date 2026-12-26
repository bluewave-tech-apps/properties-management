import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/ui/page-header'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { queryKeys } from '@/core/query/query-keys'
import { listPermissionCatalogFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/permissions')({
  component: PermissionsCatalogPage,
})

function PermissionsCatalogPage() {
  const query = useQuery({ queryKey: queryKeys.permissions(), queryFn: () => listPermissionCatalogFn() })
  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-emerald-900/10" />

  return (
    <div className="space-y-6">
      <PageHeader title="Permissions Catalog" subtitle="Centralized granular permissions following module.resource.action naming." />
      <div className="space-y-4">
        {query.data?.map((mod) => (
          <Card key={mod.id}>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span>{mod.nameEn} <span className="text-xs font-normal text-emerald-900/55">({mod.nameAr})</span></span>
                <Badge variant="outline">{mod.permissions.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {mod.permissions.map((p) => (
                <div key={p.id} className="rounded-lg border border-emerald-900/10 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-950">{p.nameEn}</span>
                    <Badge variant="outline" className="text-[10px]">{p.accessKind}</Badge>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-emerald-700">{p.code}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

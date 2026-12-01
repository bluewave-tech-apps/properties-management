import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { queryKeys } from '@/core/query/query-keys'
import { listCustomersFn } from '@/modules/customers/interface/server-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/customers')({ component: AdminCustomersPage })

function AdminCustomersPage() {
  const { customerPage, customerSearch, setCustomerPage, setCustomerSearch } = useAdminUiStore()
  const result = useQuery({
    queryKey: queryKeys.customers({ q: customerSearch }, { page: customerPage, pageSize: 12 }),
    queryFn: () =>
      listCustomersFn({ data: { q: customerSearch, page: customerPage, pageSize: 12 } }),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-emerald-950">Customers</h1>
        <p className="mt-1 text-sm text-emerald-900/60">{result.data?.total ?? 0} customers</p>
      </div>
      <Input
        placeholder="Search customers…"
        value={customerSearch}
        onChange={(e) => setCustomerSearch(e.target.value)}
        className="max-w-sm"
        aria-label="Search customers"
      />
      <div className="rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Joined</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.data?.items.length ? (
              result.data.items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.email}</TableCell>
                  <TableCell>{c.phone ?? '—'}</TableCell>
                  <TableCell><Badge variant="outline">{c.type}</Badge></TableCell>
                  <TableCell>{c.city ?? '—'}</TableCell>
                  <TableCell>{new Date(c.createdAt).toLocaleDateString()}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow><TableCell colSpan={6} className="h-32 text-center text-emerald-900/60">No customers found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" disabled={customerPage <= 1} onClick={() => setCustomerPage(customerPage - 1)}>Previous</Button>
        <span className="text-sm text-emerald-900/60">Page {customerPage} of {result.data?.totalPages ?? 1}</span>
        <Button variant="outline" disabled={customerPage >= (result.data?.totalPages ?? 1)} onClick={() => setCustomerPage(customerPage + 1)}>Next</Button>
      </div>
    </div>
  )
}

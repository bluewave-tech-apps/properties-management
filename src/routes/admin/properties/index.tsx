import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable
  
} from '@tanstack/react-table'
import type {SortingState} from '@tanstack/react-table';
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { queryKeys } from '@/core/query/query-keys'
import { listAdminPropertiesFn } from '@/modules/properties/interface/server-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import type { PropertyDTO } from '@/modules/properties/application'

const columnHelper = createColumnHelper<PropertyDTO>()

export const Route = createFileRoute('/admin/properties/')({ component: AdminPropertiesPage })

function AdminPropertiesPage() {
  const { propertyPage, propertyPageSize, propertySearch, setPropertyPage, setPropertyPageSize, setPropertySearch } =
    useAdminUiStore()
  const [sorting, setSorting] = useState<SortingState>([])
  const result = useQuery({
    queryKey: queryKeys.properties({ q: propertySearch }, { page: propertyPage, pageSize: propertyPageSize }),
    queryFn: () =>
      listAdminPropertiesFn({
        data: { filters: { q: propertySearch }, page: { page: propertyPage, pageSize: propertyPageSize } },
      }),
  })

  const columns = [
    columnHelper.accessor('title', { header: 'Title', cell: (info) => <span className="font-medium">{info.getValue()}</span> }),
    columnHelper.accessor('type', { header: 'Type' }),
    columnHelper.accessor('listingType', { header: 'Listing', cell: (info) => <Badge variant="outline">{info.getValue()}</Badge> }),
    columnHelper.accessor('status', { header: 'Status', cell: (info) => <Badge>{info.getValue()}</Badge> }),
    columnHelper.accessor('priceCents', {
      header: 'Price',
      cell: (info) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(info.getValue() / 100),
    }),
    columnHelper.accessor('city', { header: 'City', cell: (info) => info.getValue() ?? '—' }),
    columnHelper.display({
      id: 'actions',
      header: '',
      cell: (info) => (
        <Link to="/admin/properties/$id" params={{ id: info.row.original.id }} className="text-sm font-medium text-emerald-700 hover:underline">
          Edit
        </Link>
      ),
    }),
  ]

  const table = useReactTable({
    data: [...(result.data?.items ?? [])],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: true,
    pageCount: result.data?.totalPages ?? 1,
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-emerald-950">Properties</h1>
          <p className="mt-1 text-sm text-emerald-900/60">{result.data?.total ?? 0} total listings</p>
        </div>
        <Button><Link to="/admin/properties/new">Add property</Link></Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search properties…"
          value={propertySearch}
          onChange={(e) => setPropertySearch(e.target.value)}
          className="max-w-sm"
          aria-label="Search properties"
        />
        <select
          className="h-10 rounded-md border border-emerald-900/20 bg-white px-3 text-sm"
          value={propertyPageSize}
          onChange={(e) => setPropertyPageSize(Number(e.target.value))}
          aria-label="Page size"
        >
          {[5, 10, 20].map((n) => <option key={n} value={n}>{n} / page</option>)}
        </select>
      </div>

      <div className="rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead key={h.id} onClick={h.column.getToggleSortingHandler()} className={h.column.getCanSort() ? 'cursor-pointer select-none' : ''}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    {{ asc: ' ↑', desc: ' ↓' }[h.column.getIsSorted() as string] ?? ''}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow><TableCell colSpan={columns.length} className="h-32 text-center text-emerald-900/60">No properties found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" disabled={propertyPage <= 1} onClick={() => setPropertyPage(propertyPage - 1)}>Previous</Button>
        <span className="text-sm text-emerald-900/60">Page {propertyPage} of {result.data?.totalPages ?? 1}</span>
        <Button variant="outline" disabled={propertyPage >= (result.data?.totalPages ?? 1)} onClick={() => setPropertyPage(propertyPage + 1)}>Next</Button>
      </div>
    </div>
  )
}

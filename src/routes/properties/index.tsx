import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { queryKeys } from '@/core/query/query-keys'
import { listPropertiesFn } from '@/modules/properties/interface/server-fns'
import { PropertyCard } from '@/modules/landing/presentation/property-card'
import { usePropertyFiltersStore } from '@/modules/landing/presentation/stores'

const PAGE_SIZE = 12

export const Route = createFileRoute('/properties/')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData({
      queryKey: queryKeys.properties({}, { page: 1, pageSize: PAGE_SIZE }),
      queryFn: () => listPropertiesFn({ data: { filters: {}, page: { page: 1, pageSize: PAGE_SIZE } } }),
    })
  },
  component: PropertiesPage,
})

function PropertiesPage() {
  const { listingType, status, type, city, q, page, setListingType, setStatus, setType, setCity, setQ, setPage, reset } =
    usePropertyFiltersStore()
  const filters = { listingType, status, type, city: city || undefined, q: q || undefined }
  const result = useQuery({
    queryKey: queryKeys.properties(filters, { page, pageSize: PAGE_SIZE }),
    queryFn: () => listPropertiesFn({ data: { filters, page: { page, pageSize: PAGE_SIZE } } }),
    placeholderData: (prev) => prev,
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Properties</h1>
        <p className="mt-1 text-sm text-muted-foreground">Browse available homes and investment opportunities.</p>
      </div>

      <div className="mb-8 grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select className="h-10 rounded-md border border-hairline-strong bg-surface px-3 text-sm" value={listingType ?? ''} onChange={(e) => setListingType((e.target.value || undefined) as 'RENT' | 'SALE' | undefined)}>
          <option value="">All listings</option>
          <option value="RENT">For rent</option>
          <option value="SALE">For sale</option>
        </select>
        <select className="h-10 rounded-md border border-hairline-strong bg-surface px-3 text-sm" value={status ?? ''} onChange={(e) => setStatus((e.target.value || undefined) as 'AVAILABLE' | 'RENTED' | 'SOLD' | 'RESERVED' | undefined)}>
          <option value="">Any status</option>
          <option value="AVAILABLE">Available</option>
          <option value="RENTED">Rented</option>
          <option value="SOLD">Sold</option>
          <option value="RESERVED">Reserved</option>
        </select>
        <select className="h-10 rounded-md border border-hairline-strong bg-surface px-3 text-sm" value={type ?? ''} onChange={(e) => setType((e.target.value || undefined) as 'APARTMENT' | 'HOUSE' | 'VILLA' | 'LAND' | 'COMMERCIAL' | 'OTHER' | undefined)}>
          <option value="">All types</option>
          {['APARTMENT', 'HOUSE', 'VILLA', 'LAND', 'COMMERCIAL', 'OTHER'].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City" />
        <div className="flex gap-2">
          <Input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          <Button variant="outline" onClick={reset} type="button">Reset</Button>
        </div>
      </div>

      {result.data && result.data.items.length > 0 ? (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.items.map((p) => <PropertyCard key={p.id} property={p} />)}
          </div>
          <div className="mt-10 flex items-center justify-center gap-3">
            <Button variant="outline" disabled={!result.data.hasPrev} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className="text-sm text-muted-foreground">Page {result.data.page} of {result.data.totalPages}</span>
            <Button variant="outline" disabled={!result.data.hasNext} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-hairline-strong p-12 text-center text-muted-foreground">
          No properties match your filters.
        </p>
      )}
    </div>
  )
}

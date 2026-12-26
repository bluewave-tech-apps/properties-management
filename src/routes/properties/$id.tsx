import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { queryKeys } from '@/core/query/query-keys'
import { getPropertyFn } from '@/modules/properties/interface/server-fns'

export const Route = createFileRoute('/properties/$id')({
  loader: async ({ params, context }) => {
    const property = await context.queryClient.ensureQueryData({
      queryKey: queryKeys.property(params.id),
      queryFn: () => getPropertyFn({ data: { id: params.id } }),
    })
    if (!property) throw notFound()
  },
  component: PropertyDetail,
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Property not found</h1>
      <Link to="/properties" className="mt-4 inline-block text-cobalt underline">Back to properties</Link>
    </div>
  ),
})

function PropertyDetail() {
  const { id } = Route.useParams()
  const { data: property } = useQuery({
    queryKey: queryKeys.property(id),
    queryFn: () => getPropertyFn({ data: { id } }),
  })

  if (!property) return null

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" className="mb-6">
        <Link to="/properties" className="flex items-center gap-2"><ArrowLeft className="h-4 w-4" /> Back to properties</Link>
      </Button>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-cobalt-soft">
            {property.coverImageUrl ? (
              <img src={property.coverImageUrl} alt={property.title} className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-ink-subtle">No image available</div>
            )}
          </div>
          {property.imageUrls.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {property.imageUrls.slice(1, 5).map((url, i) => (
                <img key={`${url}-${i}`} src={url} alt="" className="h-20 w-full rounded-md object-cover" />
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="mb-3 flex gap-2">
            <Badge>{property.listingType}</Badge>
            <Badge variant="outline">{property.status}</Badge>
            {property.featured && <Badge variant="secondary">Featured</Badge>}
          </div>
          <h1 className="text-3xl font-bold text-foreground">{property.title}</h1>
          {property.city && (
            <p className="mt-2 flex items-center gap-1 text-muted-foreground"><MapPin className="h-4 w-4" />{property.city}</p>
          )}
          <p className="mt-6 text-3xl font-semibold text-foreground">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: property.currency }).format(property.priceCents / 100)}
          </p>
          <Card className="mt-6">
            <CardContent className="grid grid-cols-2 gap-4 p-6 text-sm">
              <div><span className="text-muted-foreground">Bedrooms</span><div className="font-medium">{property.bedrooms ?? '—'}</div></div>
              <div><span className="text-muted-foreground">Bathrooms</span><div className="font-medium">{property.bathrooms ?? '—'}</div></div>
              <div><span className="text-muted-foreground">Area</span><div className="font-medium">{property.areaSqm == null ? '—' : `${property.areaSqm} m²`}</div></div>
              <div><span className="text-muted-foreground">Type</span><div className="font-medium">{property.type}</div></div>
            </CardContent>
          </Card>
          {property.description && <p className="mt-6 leading-relaxed text-muted-foreground">{property.description}</p>}
          {property.address && <p className="mt-3 text-sm text-muted-foreground">{property.address}</p>}
          <Button className="mt-8"><Link to="/contact">Enquire about this property</Link></Button>
        </div>
      </div>
    </div>
  )
}

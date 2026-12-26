import { Link } from '@tanstack/react-router'
import { MapPin } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PropertyDTO } from '@/modules/properties/application'

function displayOptional(label: string, value: number | null, suffix = '') {
  return value == null ? `${label}: —` : `${label}: ${value}${suffix}`
}

export function PropertyCard({ property }: { property: PropertyDTO }) {
  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-cobalt/35 hover:shadow-mistral-md">
      <Link to="/properties/$id" params={{ id: property.id }} className="block">
        <div className="aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
          {property.coverImageUrl ? (
            <img
              src={property.coverImageUrl}
              alt={property.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="canvas-dot-grid grid h-full w-full place-items-center text-sm text-muted-foreground">
              No image available
            </div>
          )}
        </div>
      </Link>
      <CardHeader className="pb-2">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Badge variant={property.listingType === 'RENT' ? 'cobalt' : 'canary'}>
            {property.listingType}
          </Badge>
          <Badge variant="outline">{property.status}</Badge>
        </div>
        <CardTitle className="text-base">
          <Link
            to="/properties/$id"
            params={{ id: property.id }}
            className="transition-colors hover:text-cobalt"
          >
            {property.title}
          </Link>
        </CardTitle>
        {property.city && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-ember" /> {property.city}
          </p>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>{displayOptional('Beds', property.bedrooms)}</span>
          <span>{displayOptional('Baths', property.bathrooms)}</span>
          <span>{displayOptional('Area', property.areaSqm, ' m²')}</span>
        </div>
        <div className="font-display text-lg font-semibold text-foreground">
          {new Intl.NumberFormat('en-US', { style: 'currency', currency: property.currency }).format(
            property.priceCents / 100,
          )}
          {property.listingType === 'RENT' && (
            <span className="font-sans text-xs font-normal text-muted-foreground"> / month</span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

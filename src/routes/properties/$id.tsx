import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, MapPin } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatInteger, formatMoneyCents, getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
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
  notFoundComponent: PropertyNotFound,
})

function PropertyNotFound() {
  const { t } = useTranslation('public')
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">{t('properties.notFoundTitle')}</h1>
      <Link to="/properties" className="mt-4 inline-block text-cobalt underline">
        {t('properties.backToList')}
      </Link>
    </div>
  )
}

function PropertyDetail() {
  const { id } = Route.useParams()
  const { t } = useTranslation(['public', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))

  const { data: property } = useQuery({
    queryKey: queryKeys.property(id),
    queryFn: () => getPropertyFn({ data: { id } }),
  })

  useLocalizedDocumentTitle(
    property
      ? t('meta.propertyDetailTitle', { title: property.title, siteName })
      : t('meta.propertiesTitle', { siteName }),
  )

  if (!property) return null

  const listingLabel = t(`properties.listingTypes.${property.listingType}` as never, {
    defaultValue: property.listingType,
  })
  const statusLabel = t(`status.${property.status}` as never, {
    ns: 'common',
    defaultValue: property.status,
  })
  const typeLabel = t(`properties.propertyTypes.${property.type}` as never, {
    defaultValue: property.type,
  })

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" className="mb-6">
        <Link to="/properties" className="flex items-center gap-2">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t('properties.backToList')}
        </Link>
      </Button>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-cobalt-soft">
            {property.coverImageUrl ? (
              <img
                src={property.coverImageUrl}
                alt={property.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center text-ink-subtle">
                {t('properties.noImage')}
              </div>
            )}
          </div>
          {property.imageUrls.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {property.imageUrls.slice(1, 5).map((url, i) => (
                <img
                  key={`${url}-${i}`}
                  src={url}
                  alt=""
                  className="h-20 w-full rounded-md object-cover"
                />
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="mb-3 flex gap-2">
            <Badge>{listingLabel}</Badge>
            <Badge variant="outline">{statusLabel}</Badge>
            {property.featured && <Badge variant="secondary">{t('properties.featured')}</Badge>}
          </div>
          <h1 className="text-3xl font-bold text-foreground">{property.title}</h1>
          {property.city && (
            <p className="mt-2 flex items-center gap-1 text-muted-foreground">
              <MapPin className="h-4 w-4" />
              {property.city}
            </p>
          )}
          <p className="mt-6 text-3xl font-semibold text-foreground">
            {formatMoneyCents(property.priceCents, property.currency, locale)}
            {property.listingType === 'RENT' && (
              <span className="ms-1 text-sm font-normal text-muted-foreground">
                {t('properties.perMonth')}
              </span>
            )}
          </p>
          <Card className="mt-6">
            <CardContent className="grid grid-cols-2 gap-4 p-6 text-sm">
              <div>
                <span className="text-muted-foreground">{t('properties.bedrooms')}</span>
                <div className="font-medium">
                  {property.bedrooms == null ? '—' : formatInteger(property.bedrooms, locale)}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">{t('properties.bathrooms')}</span>
                <div className="font-medium">
                  {property.bathrooms == null ? '—' : formatInteger(property.bathrooms, locale)}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">{t('properties.area')}</span>
                <div className="font-medium">
                  {property.areaSqm == null
                    ? '—'
                    : t('properties.areaSqm', { area: formatInteger(property.areaSqm, locale) })}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">{t('app.type', { ns: 'common' })}</span>
                <div className="font-medium">{typeLabel}</div>
              </div>
            </CardContent>
          </Card>
          {property.description && (
            <p className="mt-6 leading-relaxed text-muted-foreground">{property.description}</p>
          )}
          {property.address && (
            <p className="mt-3 text-sm text-muted-foreground">{property.address}</p>
          )}
          <Button className="mt-8" asChild>
            <Link to="/contact">{t('properties.inquireCta')}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

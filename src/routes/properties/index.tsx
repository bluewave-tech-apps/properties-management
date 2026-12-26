import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { formatInteger, getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listPropertiesFn } from '@/modules/properties/interface/server-fns'
import { PropertyCard } from '@/modules/landing/presentation/property-card'
import { usePropertyFiltersStore } from '@/modules/landing/presentation/stores'

const PAGE_SIZE = 12
const PROPERTY_TYPE_OPTIONS = ['APARTMENT', 'HOUSE', 'VILLA', 'LAND', 'COMMERCIAL', 'OTHER'] as const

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
  const { t } = useTranslation(['public', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(t('meta.propertiesTitle', { siteName }))

  const {
    listingType,
    status,
    type,
    city,
    q,
    page,
    setListingType,
    setStatus,
    setType,
    setCity,
    setQ,
    setPage,
    reset,
  } = usePropertyFiltersStore()
  const filters = { listingType, status, type, city: city || undefined, q: q || undefined }
  const result = useQuery({
    queryKey: queryKeys.properties(filters, { page, pageSize: PAGE_SIZE }),
    queryFn: () => listPropertiesFn({ data: { filters, page: { page, pageSize: PAGE_SIZE } } }),
    placeholderData: (prev) => prev,
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">{t('properties.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('properties.subtitle')}</p>
      </div>

      <div className="mb-8 grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select
          className="h-10 rounded-md border border-hairline-strong bg-surface px-3 text-sm"
          value={listingType ?? ''}
          onChange={(e) => setListingType((e.target.value || undefined) as 'RENT' | 'SALE' | undefined)}
        >
          <option value="">{t('properties.allListingTypes')}</option>
          <option value="RENT">{t('properties.listingTypes.RENT')}</option>
          <option value="SALE">{t('properties.listingTypes.SALE')}</option>
        </select>
        <select
          className="h-10 rounded-md border border-hairline-strong bg-surface px-3 text-sm"
          value={status ?? ''}
          onChange={(e) =>
            setStatus(
              (e.target.value || undefined) as 'AVAILABLE' | 'RENTED' | 'SOLD' | 'RESERVED' | undefined,
            )
          }
        >
          <option value="">{t('properties.anyStatus')}</option>
          <option value="AVAILABLE">{t('status.AVAILABLE', { ns: 'common' })}</option>
          <option value="RENTED">{t('status.RENTED', { ns: 'common' })}</option>
          <option value="SOLD">{t('status.SOLD', { ns: 'common' })}</option>
          <option value="RESERVED">{t('status.RESERVED', { ns: 'common' })}</option>
        </select>
        <select
          className="h-10 rounded-md border border-hairline-strong bg-surface px-3 text-sm"
          value={type ?? ''}
          onChange={(e) =>
            setType(
              (e.target.value || undefined) as
                | 'APARTMENT'
                | 'HOUSE'
                | 'VILLA'
                | 'LAND'
                | 'COMMERCIAL'
                | 'OTHER'
                | undefined,
            )
          }
        >
          <option value="">{t('properties.allPropertyTypes')}</option>
          {PROPERTY_TYPE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {t(`properties.propertyTypes.${opt}`)}
            </option>
          ))}
        </select>
        <Input
          placeholder={t('properties.cityPlaceholder')}
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label={t('properties.cityPlaceholder')}
        />
        <div className="flex gap-2">
          <Input
            placeholder={t('properties.searchPlaceholder')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label={t('properties.searchPlaceholder')}
          />
          <Button variant="outline" onClick={reset} type="button">
            {t('properties.clear')}
          </Button>
        </div>
      </div>

      {result.data && result.data.items.length > 0 ? (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.items.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
          <div className="mt-10 flex items-center justify-center gap-3">
            <Button
              variant="outline"
              disabled={!result.data.hasPrev}
              onClick={() => setPage(page - 1)}
            >
              {t('app.previous', { ns: 'common' })}
            </Button>
            <span className="text-sm text-muted-foreground">
              {t('app.page', {
                ns: 'common',
                page: formatInteger(result.data.page, locale),
                total: formatInteger(result.data.totalPages, locale),
              })}
            </span>
            <Button
              variant="outline"
              disabled={!result.data.hasNext}
              onClick={() => setPage(page + 1)}
            >
              {t('app.next', { ns: 'common' })}
            </Button>
          </div>
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-hairline-strong p-12 text-center text-muted-foreground">
          {t('properties.emptyTitle')}
        </p>
      )}
    </div>
  )
}

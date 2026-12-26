import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { getLookupsFn, listBranchesFn } from '@/modules/organization/interface/server-fns'
import { listPropertyTypesFn } from '@/modules/properties/interface/pm-catalog-fns'
import { createPmPropertyFn } from '@/modules/properties/interface/pm-properties-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/new')({
  component: NewPropertyPage,
})

function NewPropertyPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('new.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    branchId: '',
    propertyTypeId: '',
    nameEn: '',
    nameAr: '',
    descriptionEn: '',
    descriptionAr: '',
    managementType: 'COMPANY_OWNED' as 'COMPANY_OWNED' | 'MANAGED_ON_BEHALF',
    countryId: '',
    cityId: '',
    district: '',
    addressLine1: '',
    landAreaSqm: '',
    builtUpAreaSqm: '',
    deedNumber: '',
    parcelNumber: '',
    yearBuilt: '',
    listingType: '' as '' | 'RENT' | 'SALE',
    askingPrice: '',
    currencyId: '',
    bedrooms: '',
    bathrooms: '',
  })

  const lookupsQ = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })
  const branchesQ = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const typesQ = useQuery({ queryKey: queryKeys.pmTypes(adminUser.activeCompanyId), queryFn: () => listPropertyTypesFn() })

  const cities = (lookupsQ.data?.cities ?? []).filter((c) => !form.countryId || c.countryId === form.countryId)
  const lifecycleLabels = t('enums.lifecycleStatus', { returnObjects: true }) as Record<string, string>

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await createPmPropertyFn({
        data: {
          branchId: form.branchId,
          propertyTypeId: form.propertyTypeId,
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          descriptionEn: form.descriptionEn || null,
          descriptionAr: form.descriptionAr || null,
          managementType: form.managementType,
          countryId: form.countryId,
          cityId: form.cityId || null,
          district: form.district || null,
          addressLine1: form.addressLine1 || null,
          landAreaSqm: form.landAreaSqm ? Number(form.landAreaSqm) : null,
          builtUpAreaSqm: form.builtUpAreaSqm ? Number(form.builtUpAreaSqm) : null,
          deedNumber: form.deedNumber || null,
          parcelNumber: form.parcelNumber || null,
          yearBuilt: form.yearBuilt ? Number(form.yearBuilt) : null,
          listingType: form.listingType || null,
          askingPrice: form.askingPrice ? Number(form.askingPrice) : null,
          currencyId: form.currencyId || null,
          bedrooms: form.bedrooms ? Number(form.bedrooms) : null,
          bathrooms: form.bathrooms ? Number(form.bathrooms) : null,
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      toast.success(
        t('new.createdToast', {
          code: res.code,
          status: lifecycleLabels[res.lifecycleStatus] ?? res.lifecycleStatus,
        }),
      )
      await navigate({ to: '/admin/properties/$id', params: { id: res.id } })
    } catch (err) {
      toast.error(translateError(err, t))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('new.title')}
        subtitle={t('new.subtitle')}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/properties">{t('app.back', { ns: 'common' })}</Link>
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">{t('new.coreInfo')}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t('new.fields.branch')} *</Label>
              <select
                required
                className="h-10 w-full rounded-md border px-3 text-sm"
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              >
                <option value="">{t('new.placeholders.selectBranch')}</option>
                {branchesQ.data?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {pickLocalized(b.nameEn, b.nameAr, locale)} ({b.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.propertyType')} *</Label>
              <select
                required
                className="h-10 w-full rounded-md border px-3 text-sm"
                value={form.propertyTypeId}
                onChange={(e) => setForm({ ...form, propertyTypeId: e.target.value })}
              >
                <option value="">{t('new.placeholders.selectType')}</option>
                {typesQ.data?.map((item) => (
                  <option key={item.id} value={item.id}>
                    {pickLocalized(item.nameEn, item.nameAr, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.managementType')} *</Label>
              <select
                className="h-10 w-full rounded-md border px-3 text-sm"
                value={form.managementType}
                onChange={(e) => setForm({ ...form, managementType: e.target.value as 'COMPANY_OWNED' | 'MANAGED_ON_BEHALF' })}
              >
                <option value="COMPANY_OWNED">{t('enums.managementType.COMPANY_OWNED')}</option>
                <option value="MANAGED_ON_BEHALF">{t('new.managementOnBehalfFull')}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.nameEn')} *</Label>
              <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.nameAr')} *</Label>
              <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.yearBuilt')}</Label>
              <Input dir="ltr" type="number" min={1800} max={2200} value={form.yearBuilt} onChange={(e) => setForm({ ...form, yearBuilt: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label>{t('new.fields.descriptionEn')}</Label>
              <Textarea dir="ltr" value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label>{t('new.fields.descriptionAr')}</Label>
              <Textarea dir="rtl" value={form.descriptionAr} onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t('new.locationLegal')}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t('new.fields.country')} *</Label>
              <select
                required
                className="h-10 w-full rounded-md border px-3 text-sm"
                value={form.countryId}
                onChange={(e) => setForm({ ...form, countryId: e.target.value, cityId: '' })}
              >
                <option value="">{t('new.placeholders.selectCountry')}</option>
                {lookupsQ.data?.countries.map((c) => (
                  <option key={c.id} value={c.id}>{pickLocalized(c.nameEn, c.nameAr, locale)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.city')}</Label>
              <select
                className="h-10 w-full rounded-md border px-3 text-sm"
                value={form.cityId}
                onChange={(e) => setForm({ ...form, cityId: e.target.value })}
              >
                <option value="">{t('new.placeholders.selectCity')}</option>
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>{pickLocalized(c.nameEn, c.nameAr, locale)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.district')}</Label>
              <Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('new.fields.addressLine1')}</Label>
              <Input value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.deedNumber')}</Label>
              <Input dir="ltr" value={form.deedNumber} onChange={(e) => setForm({ ...form, deedNumber: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.landAreaSqm')}</Label>
              <Input dir="ltr" type="number" step="0.01" min="0.01" value={form.landAreaSqm} onChange={(e) => setForm({ ...form, landAreaSqm: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.builtUpAreaSqm')}</Label>
              <Input dir="ltr" type="number" step="0.01" min="0.01" value={form.builtUpAreaSqm} onChange={(e) => setForm({ ...form, builtUpAreaSqm: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.parcelNumber')}</Label>
              <Input dir="ltr" value={form.parcelNumber} onChange={(e) => setForm({ ...form, parcelNumber: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t('new.publicListing')}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label>{t('new.fields.listingType')}</Label>
              <select
                className="h-10 w-full rounded-md border px-3 text-sm"
                value={form.listingType}
                onChange={(e) => setForm({ ...form, listingType: e.target.value as '' | 'RENT' | 'SALE' })}
              >
                <option value="">{t('new.placeholders.notListed')}</option>
                <option value="SALE">{t('enums.listingType.SALE')}</option>
                <option value="RENT">{t('enums.listingType.RENT')}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.askingPrice')}</Label>
              <Input dir="ltr" type="number" step="0.01" min="0.01" value={form.askingPrice} onChange={(e) => setForm({ ...form, askingPrice: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.currency')}</Label>
              <select
                dir="ltr"
                className="h-10 w-full rounded-md border px-3 text-sm"
                value={form.currencyId}
                onChange={(e) => setForm({ ...form, currencyId: e.target.value })}
              >
                <option value="">{t('new.placeholders.select')}</option>
                {lookupsQ.data?.currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.bedrooms')}</Label>
              <Input dir="ltr" type="number" min={0} value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.fields.bathrooms')}</Label>
              <Input dir="ltr" type="number" min={0} value={form.bathrooms} onChange={(e) => setForm({ ...form, bathrooms: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" asChild>
            <Link to="/admin/properties">{t('app.cancel', { ns: 'common' })}</Link>
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? t('app.saving', { ns: 'common' }) : t('new.submit')}
          </Button>
        </div>
      </form>
    </div>
  )
}

import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { queryKeys } from '@/core/query/query-keys'
import { getLookupsFn, listBranchesFn } from '@/modules/organization/interface/server-fns'
import { listPropertyTypesFn } from '@/modules/properties/interface/pm-catalog-fns'
import { createPmPropertyFn } from '@/modules/properties/interface/pm-properties-fns'

export const Route = createFileRoute('/admin/properties/new')({
  component: NewPropertyPage,
})

function NewPropertyPage() {
  const { adminUser } = Route.useRouteContext()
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
      toast.success(`Property ${res.code} created (${res.lifecycleStatus}).`)
      await navigate({ to: '/admin/properties/$id', params: { id: res.id } })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to register property')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Register Property"
        subtitle="Property code is auto-generated from your company prefix settings."
        actions={<Button variant="outline" size="sm" asChild><Link to="/admin/properties">Back</Link></Button>}
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Core Information</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Branch *</Label>
              <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                <option value="">Select branch…</option>
                {branchesQ.data?.map((b) => <option key={b.id} value={b.id}>{b.nameEn} ({b.code})</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Property Type *</Label>
              <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.propertyTypeId} onChange={(e) => setForm({ ...form, propertyTypeId: e.target.value })}>
                <option value="">Select type…</option>
                {typesQ.data?.map((t) => <option key={t.id} value={t.id}>{t.nameEn} ({t.nameAr})</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Management Type *</Label>
              <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.managementType} onChange={(e) => setForm({ ...form, managementType: e.target.value as 'COMPANY_OWNED' | 'MANAGED_ON_BEHALF' })}>
                <option value="COMPANY_OWNED">Company Owned</option>
                <option value="MANAGED_ON_BEHALF">Managed on Behalf of Others</option>
              </select>
            </div>
            <div className="space-y-1.5"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Year Built</Label><Input type="number" min={1800} max={2200} value={form.yearBuilt} onChange={(e) => setForm({ ...form, yearBuilt: e.target.value })} /></div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3"><Label>Description (EN)</Label><Textarea value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Location, Areas & Legal Identifiers</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Country *</Label>
              <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.countryId} onChange={(e) => setForm({ ...form, countryId: e.target.value, cityId: '' })}>
                <option value="">Select country…</option>
                {lookupsQ.data?.countries.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.cityId} onChange={(e) => setForm({ ...form, cityId: e.target.value })}>
                <option value="">Select city…</option>
                {cities.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label>District</Label><Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Address Line 1</Label><Input value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Deed Number</Label><Input value={form.deedNumber} onChange={(e) => setForm({ ...form, deedNumber: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Land Area (m²)</Label><Input type="number" step="0.01" min="0.01" value={form.landAreaSqm} onChange={(e) => setForm({ ...form, landAreaSqm: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Built-Up Area (m²)</Label><Input type="number" step="0.01" min="0.01" value={form.builtUpAreaSqm} onChange={(e) => setForm({ ...form, builtUpAreaSqm: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Parcel Number</Label><Input value={form.parcelNumber} onChange={(e) => setForm({ ...form, parcelNumber: e.target.value })} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Optional Public Listing Fields</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label>Listing Type</Label>
              <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.listingType} onChange={(e) => setForm({ ...form, listingType: e.target.value as '' | 'RENT' | 'SALE' })}>
                <option value="">Not Listed</option>
                <option value="SALE">Sale</option>
                <option value="RENT">Rent</option>
              </select>
            </div>
            <div className="space-y-1.5"><Label>Asking Price</Label><Input type="number" step="0.01" min="0.01" value={form.askingPrice} onChange={(e) => setForm({ ...form, askingPrice: e.target.value })} /></div>
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.currencyId} onChange={(e) => setForm({ ...form, currencyId: e.target.value })}>
                <option value="">Select…</option>
                {lookupsQ.data?.currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label>Bedrooms</Label><Input type="number" min={0} value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Bathrooms</Label><Input type="number" min={0} value={form.bathrooms} onChange={(e) => setForm({ ...form, bathrooms: e.target.value })} /></div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" asChild><Link to="/admin/properties">Cancel</Link></Button>
          <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Register Property'}</Button>
        </div>
      </form>
    </div>
  )
}

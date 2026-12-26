import { useState } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { PageHeader } from '@/components/ui/page-header'
import { queryKeys } from '@/core/query/query-keys'
import { createCompanyFn, getLookupsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/companies/new')({
  component: CreateCompanyPage,
})

function CreateCompanyPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const lookups = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })

  const [form, setForm] = useState({
    code: '',
    legalNameEn: '',
    legalNameAr: '',
    companyType: 'PROPERTY_MANAGEMENT' as const,
    taxRegistrationNo: '',
    commercialRegistrationNo: '',
    countryId: '',
    cityId: '',
    addressLine1: '',
    email: '',
    phone: '',
    currencyId: '',
    timezoneId: '',
    subscriptionRef: '',
    createHeadOffice: true,
    headOfficeCode: 'HQ',
    headOfficeNameEn: '',
    headOfficeNameAr: '',
    activateImmediately: true,
  })
  const [submitting, setSubmitting] = useState(false)

  const filteredCities =
    lookups.data?.cities.filter((c) => !form.countryId || c.countryId === form.countryId) ?? []

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const created = await createCompanyFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['org'] })
      toast.success(`Company ${created.code} created with default roles and head office.`)
      await navigate({ to: '/admin/organization/companies/$id', params: { id: created.id } })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create company.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Create Company"
        subtitle="Workflow A: Legal entity, currency/timezone, head office branch, and 16 default RBAC role templates."
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/organization/companies">Cancel</Link>
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Legal & Commercial Identity</CardTitle>
            <CardDescription>Company code is immutable after creation.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="code">Company Code *</Label>
              <Input
                id="code"
                placeholder="ACME_RE"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="companyType">Company Type *</Label>
              <select
                id="companyType"
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.companyType}
                onChange={(e) => setForm({ ...form, companyType: e.target.value as typeof form.companyType })}
              >
                <option value="PROPERTY_MANAGEMENT">Property Management</option>
                <option value="BROKERAGE">Brokerage</option>
                <option value="DEVELOPMENT">Development</option>
                <option value="HOLDING">Holding</option>
                <option value="INVESTMENT">Investment</option>
                <option value="MIXED">Mixed</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="legalNameEn">Legal Name (English) *</Label>
              <Input
                id="legalNameEn"
                required
                value={form.legalNameEn}
                onChange={(e) => setForm({ ...form, legalNameEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="legalNameAr">Legal Name (Arabic) *</Label>
              <Input
                id="legalNameAr"
                dir="rtl"
                required
                value={form.legalNameAr}
                onChange={(e) => setForm({ ...form, legalNameAr: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="taxNo">Tax Registration No.</Label>
              <Input id="taxNo" value={form.taxRegistrationNo} onChange={(e) => setForm({ ...form, taxRegistrationNo: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="crNo">Commercial Registration No.</Label>
              <Input id="crNo" value={form.commercialRegistrationNo} onChange={(e) => setForm({ ...form, commercialRegistrationNo: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Official Email</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Location, Currency & Timezone</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="countryId">Country *</Label>
              <select
                id="countryId"
                required
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.countryId}
                onChange={(e) => setForm({ ...form, countryId: e.target.value, cityId: '' })}
              >
                <option value="">Select country…</option>
                {lookups.data?.countries.map((c) => (
                  <option key={c.id} value={c.id}>{c.nameEn} — {c.nameAr}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cityId">City</Label>
              <select
                id="cityId"
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.cityId}
                onChange={(e) => setForm({ ...form, cityId: e.target.value })}
              >
                <option value="">Select city…</option>
                {filteredCities.map((c) => (
                  <option key={c.id} value={c.id}>{c.nameEn} — {c.nameAr}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="currencyId">Default Currency *</Label>
              <select
                id="currencyId"
                required
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.currencyId}
                onChange={(e) => setForm({ ...form, currencyId: e.target.value })}
              >
                <option value="">Select currency…</option>
                {lookups.data?.currencies.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} — {c.nameEn}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="timezoneId">Timezone *</Label>
              <select
                id="timezoneId"
                required
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.timezoneId}
                onChange={(e) => setForm({ ...form, timezoneId: e.target.value })}
              >
                <option value="">Select timezone…</option>
                {lookups.data?.timezones.map((t) => (
                  <option key={t.id} value={t.id}>{t.labelEn}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="address">Address Line</Label>
              <Input id="address" value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="subRef">SaaS Subscription Reference (optional, decoupled from legal identity)</Label>
              <Input id="subRef" value={form.subscriptionRef} onChange={(e) => setForm({ ...form, subscriptionRef: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Head Office & Activation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Create Head Office Branch</p>
                <p className="text-xs text-muted-foreground">Automatically provision the primary HQ branch.</p>
              </div>
              <Switch
                checked={form.createHeadOffice}
                onCheckedChange={(v) => setForm({ ...form, createHeadOffice: v })}
              />
            </div>

            {form.createHeadOffice && (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="hqCode">HQ Code</Label>
                  <Input id="hqCode" value={form.headOfficeCode} onChange={(e) => setForm({ ...form, headOfficeCode: e.target.value.toUpperCase() })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hqEn">HQ Name (EN)</Label>
                  <Input id="hqEn" placeholder="Head Office" value={form.headOfficeNameEn} onChange={(e) => setForm({ ...form, headOfficeNameEn: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hqAr">HQ Name (AR)</Label>
                  <Input id="hqAr" dir="rtl" placeholder="المقر الرئيسي" value={form.headOfficeNameAr} onChange={(e) => setForm({ ...form, headOfficeNameAr: e.target.value })} />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Activate Immediately</p>
                <p className="text-xs text-muted-foreground">Turn off to create in DRAFT status.</p>
              </div>
              <Switch
                checked={form.activateImmediately}
                onCheckedChange={(v) => setForm({ ...form, activateImmediately: v })}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" type="button" onClick={() => navigate({ to: '/admin/organization/companies' })}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Creating company…' : 'Create Company'}
          </Button>
        </div>
      </form>
    </div>
  )
}

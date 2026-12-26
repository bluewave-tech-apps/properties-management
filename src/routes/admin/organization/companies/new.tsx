import { useState } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { PageHeader } from '@/components/ui/page-header'
import { getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { createCompanyFn, getLookupsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/companies/new')({
  component: CreateCompanyPage,
})

const COMPANY_TYPES = [
  'PROPERTY_MANAGEMENT',
  'BROKERAGE',
  'DEVELOPMENT',
  'HOLDING',
  'INVESTMENT',
  'MIXED',
] as const

function CreateCompanyPage() {
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useLocalizedDocumentTitle(
    `${t('companies.new.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const lookups = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })

  const [form, setForm] = useState({
    code: '',
    legalNameEn: '',
    legalNameAr: '',
    companyType: 'PROPERTY_MANAGEMENT' as (typeof COMPANY_TYPES)[number],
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
      toast.success(t('companies.createdSuccess', { code: created.code }))
      await navigate({ to: '/admin/organization/companies/$id', params: { id: created.id } })
    } catch (err) {
      toast.error(translateError(err, t))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={t('companies.new.title')}
        subtitle={t('companies.new.subtitle')}
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/organization/companies">{t('app.cancel', { ns: 'common' })}</Link>
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('companies.new.section1Title')}</CardTitle>
            <CardDescription>{t('companies.new.section1Desc')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="code">{t('companyCode')} *</Label>
              <Input
                id="code"
                dir="ltr"
                placeholder={t('companies.new.companyCodePlaceholder')}
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="companyType">{t('companyType')} *</Label>
              <select
                id="companyType"
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.companyType}
                onChange={(e) => setForm({ ...form, companyType: e.target.value as typeof form.companyType })}
              >
                {COMPANY_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {t(`companyTypes.${ct}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="legalNameEn">{t('legalNameEn')} *</Label>
              <Input
                id="legalNameEn"
                dir="ltr"
                required
                value={form.legalNameEn}
                onChange={(e) => setForm({ ...form, legalNameEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="legalNameAr">{t('legalNameAr')} *</Label>
              <Input
                id="legalNameAr"
                dir="rtl"
                required
                value={form.legalNameAr}
                onChange={(e) => setForm({ ...form, legalNameAr: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="taxNo">{t('taxNo')}</Label>
              <Input
                id="taxNo"
                dir="ltr"
                value={form.taxRegistrationNo}
                onChange={(e) => setForm({ ...form, taxRegistrationNo: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="crNo">{t('crNo')}</Label>
              <Input
                id="crNo"
                dir="ltr"
                value={form.commercialRegistrationNo}
                onChange={(e) => setForm({ ...form, commercialRegistrationNo: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">{t('companies.new.officialEmail')}</Label>
              <Input
                id="email"
                type="email"
                dir="ltr"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">{t('app.phone', { ns: 'common' })}</Label>
              <Input
                id="phone"
                dir="ltr"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('companies.new.section2Title')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="countryId">{t('country')} *</Label>
              <select
                id="countryId"
                required
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.countryId}
                onChange={(e) => setForm({ ...form, countryId: e.target.value, cityId: '' })}
              >
                <option value="">{t('companies.new.selectCountry')}</option>
                {lookups.data?.countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pickLocalized(c.nameEn, c.nameAr, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cityId">{t('city')}</Label>
              <select
                id="cityId"
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.cityId}
                onChange={(e) => setForm({ ...form, cityId: e.target.value })}
              >
                <option value="">{t('companies.new.selectCity')}</option>
                {filteredCities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pickLocalized(c.nameEn, c.nameAr, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="currencyId">{t('companies.new.defaultCurrency')} *</Label>
              <select
                id="currencyId"
                required
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.currencyId}
                onChange={(e) => setForm({ ...form, currencyId: e.target.value })}
              >
                <option value="">{t('companies.new.selectCurrency')}</option>
                {lookups.data?.currencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {pickLocalized(c.nameEn, c.nameAr, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="timezoneId">{t('timezone')} *</Label>
              <select
                id="timezoneId"
                required
                className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
                value={form.timezoneId}
                onChange={(e) => setForm({ ...form, timezoneId: e.target.value })}
              >
                <option value="">{t('companies.new.selectTimezone')}</option>
                {lookups.data?.timezones.map((tz) => (
                  <option key={tz.id} value={tz.id}>
                    {pickLocalized(tz.labelEn, tz.labelAr, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="address">{t('companies.new.addressLine')}</Label>
              <Input
                id="address"
                value={form.addressLine1}
                onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="subRef">{t('companies.new.subscriptionRef')}</Label>
              <Input
                id="subRef"
                dir="ltr"
                value={form.subscriptionRef}
                onChange={(e) => setForm({ ...form, subscriptionRef: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('companies.new.section3Title')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">{t('companies.new.createHqTitle')}</p>
                <p className="text-xs text-muted-foreground">{t('companies.new.createHqDesc')}</p>
              </div>
              <Switch
                checked={form.createHeadOffice}
                onCheckedChange={(v) => setForm({ ...form, createHeadOffice: v })}
              />
            </div>

            {form.createHeadOffice && (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="hqCode">{t('companies.new.hqCode')}</Label>
                  <Input
                    id="hqCode"
                    dir="ltr"
                    value={form.headOfficeCode}
                    onChange={(e) => setForm({ ...form, headOfficeCode: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hqEn">{t('companies.new.hqNameEn')}</Label>
                  <Input
                    id="hqEn"
                    dir="ltr"
                    placeholder={t('companies.new.hqNameEnPlaceholder')}
                    value={form.headOfficeNameEn}
                    onChange={(e) => setForm({ ...form, headOfficeNameEn: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hqAr">{t('companies.new.hqNameAr')}</Label>
                  <Input
                    id="hqAr"
                    dir="rtl"
                    placeholder={t('companies.new.hqNameArPlaceholder')}
                    value={form.headOfficeNameAr}
                    onChange={(e) => setForm({ ...form, headOfficeNameAr: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">{t('companies.new.activateTitle')}</p>
                <p className="text-xs text-muted-foreground">{t('companies.new.activateDesc')}</p>
              </div>
              <Switch
                checked={form.activateImmediately}
                onCheckedChange={(v) => setForm({ ...form, activateImmediately: v })}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            type="button"
            onClick={() => navigate({ to: '/admin/organization/companies' })}
          >
            {t('app.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? t('companies.new.creating') : t('createCompany')}
          </Button>
        </div>
      </form>
    </div>
  )
}

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { translateValidationMessage } from '@/core/i18n/zod-i18n'
import {
  PROPERTY_TYPES,
  LISTING_TYPES,
  PROPERTY_STATUSES,
} from '@/modules/properties/domain'
import { CreatePropertySchema } from '@/modules/properties/interface/property-schemas'
import type { CreatePropertyInput } from '@/modules/properties/interface/property-schemas'
import type { PropertyDTO } from '@/modules/properties/application'

/** Form-shaped schema: native inputs give strings, so parse numbers on submit. */
const PropertyFormSchema = z.object({
  title: z.string().trim().min(1, 'validation:titleRequired').max(200),
  description: z.string().trim().max(5000).optional(),
  type: z.enum(PROPERTY_TYPES),
  listingType: z.enum(LISTING_TYPES),
  status: z.enum(PROPERTY_STATUSES),
  priceCents: z.string().trim().regex(/^\d+$/, 'validation:priceNonNegative'),
  currency: z.string().trim().min(3, 'validation:currencyLength').max(3, 'validation:currencyLength').toUpperCase(),
  bedrooms: z.string().trim().optional(),
  bathrooms: z.string().trim().optional(),
  areaSqm: z.string().trim().optional(),
  city: z.string().trim().optional(),
  address: z.string().trim().optional(),
  imageUrls: z.array(z.string().url('validation:invalidUrl')),
  featured: z.boolean(),
  published: z.boolean(),
})
type PropertyFormValues = z.infer<typeof PropertyFormSchema>

interface Props {
  initial?: PropertyDTO
  onSubmit: (values: CreatePropertyInput) => Promise<void>
}

const asOptionalNumber = (v: string | undefined): number | null => {
  if (!v || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function PropertyForm({ initial, onSubmit }: Props) {
  const { t } = useTranslation(['properties', 'common', 'validation', 'errors'])
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<PropertyFormValues>({
    resolver: zodResolver(PropertyFormSchema),
    defaultValues: {
      title: initial?.title ?? '',
      description: initial?.description ?? '',
      type: initial ? (initial.type as PropertyFormValues['type']) : 'OTHER',
      listingType: initial ? (initial.listingType as PropertyFormValues['listingType']) : 'SALE',
      status: initial ? (initial.status as PropertyFormValues['status']) : 'AVAILABLE',
      priceCents: String(initial?.priceCents ?? 0),
      currency: initial?.currency ?? 'USD',
      bedrooms: initial?.bedrooms == null ? '' : String(initial.bedrooms),
      bathrooms: initial?.bathrooms == null ? '' : String(initial.bathrooms),
      areaSqm: initial?.areaSqm == null ? '' : String(initial.areaSqm),
      city: initial?.city ?? '',
      address: initial?.address ?? '',
      imageUrls: [...(initial?.imageUrls ?? [])],
      featured: initial?.featured ?? false,
      published: initial?.published ?? true,
    },
  })
  const imageText = watch('imageUrls').join('\n')

  const submit = handleSubmit(async (values) => {
    const parsed = CreatePropertySchema.safeParse({
      ...values,
      priceCents: Number(values.priceCents),
      bedrooms: asOptionalNumber(values.bedrooms),
      bathrooms: asOptionalNumber(values.bathrooms),
      areaSqm: asOptionalNumber(values.areaSqm),
    })
    if (!parsed.success) throw new Error(t('invalidForm', { ns: 'validation' }))
    await onSubmit(parsed.data)
  })

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="title">{t('form.title')}</Label>
        <Input id="title" {...register('title')} aria-invalid={!!errors.title} />
        {errors.title && (
          <p className="text-xs text-red-600">{translateValidationMessage(errors.title.message, t)}</p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="description">{t('form.description')}</Label>
        <Textarea id="description" {...register('description')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('form.type')} htmlFor="type" error={translateValidationMessage(errors.type?.message, t)}>
          <select id="type" className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm" {...register('type')}>
            {PROPERTY_TYPES.map((v) => (
              <option key={v} value={v}>{t(`enums.propertyType.${v}`)}</option>
            ))}
          </select>
        </Field>
        <Field label={t('form.listingType')} htmlFor="listingType" error={translateValidationMessage(errors.listingType?.message, t)}>
          <select id="listingType" className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm" {...register('listingType')}>
            <option value="SALE">{t('form.forSale')}</option>
            <option value="RENT">{t('form.forRent')}</option>
          </select>
        </Field>
        <Field label={t('form.status')} htmlFor="status" error={translateValidationMessage(errors.status?.message, t)}>
          <select id="status" className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm" {...register('status')}>
            {PROPERTY_STATUSES.map((v) => (
              <option key={v} value={v}>{t(`enums.propertyStatus.${v}`)}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('form.priceCents')} htmlFor="priceCents" error={translateValidationMessage(errors.priceCents?.message, t)}>
          <Input id="priceCents" type="number" min={0} step={1} dir="ltr" {...register('priceCents')} />
        </Field>
        <Field label={t('form.currency')} htmlFor="currency" error={translateValidationMessage(errors.currency?.message, t)}>
          <Input id="currency" maxLength={3} dir="ltr" {...register('currency')} />
        </Field>
        <Field label={t('form.city')} htmlFor="city" error={translateValidationMessage(errors.city?.message, t)}>
          <Input id="city" {...register('city')} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('form.bedrooms')} htmlFor="bedrooms" error={translateValidationMessage(errors.bedrooms?.message, t)}>
          <Input id="bedrooms" type="number" min={0} dir="ltr" {...register('bedrooms')} />
        </Field>
        <Field label={t('form.bathrooms')} htmlFor="bathrooms" error={translateValidationMessage(errors.bathrooms?.message, t)}>
          <Input id="bathrooms" type="number" min={0} dir="ltr" {...register('bathrooms')} />
        </Field>
        <Field label={t('form.areaSqm')} htmlFor="areaSqm" error={translateValidationMessage(errors.areaSqm?.message, t)}>
          <Input id="areaSqm" type="number" min={0} dir="ltr" {...register('areaSqm')} />
        </Field>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="address">{t('form.address')}</Label>
        <Input id="address" {...register('address')} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="imageUrls">{t('form.images')}</Label>
        <Textarea
          id="imageUrls"
          dir="ltr"
          value={imageText}
          onChange={(e) => setValue('imageUrls', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
        />
        {errors.imageUrls && (
          <p className="text-xs text-red-600">
            {translateValidationMessage(errors.imageUrls.message ?? 'validation:invalidUrl', t)}
          </p>
        )}
      </div>
      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('featured')} /> {t('form.featured')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('published')} /> {t('form.published')}
        </label>
      </div>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? t('form.saving') : t('form.saveProperty')}
      </Button>
    </form>
  )
}

function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}

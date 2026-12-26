import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  PROPERTY_TYPES,
  LISTING_TYPES,
  PROPERTY_STATUSES,
} from '@/modules/properties/domain'
import { CreatePropertySchema  } from '@/modules/properties/interface/property-schemas'
import type {CreatePropertyInput} from '@/modules/properties/interface/property-schemas';
import type { PropertyDTO } from '@/modules/properties/application'

/** Form-shaped schema: native inputs give strings, so parse numbers on submit. */
const PropertyFormSchema = z.object({
  title: z.string().trim().min(1, 'title is required').max(200),
  description: z.string().trim().max(5000).optional(),
  type: z.enum(PROPERTY_TYPES),
  listingType: z.enum(LISTING_TYPES),
  status: z.enum(PROPERTY_STATUSES),
  priceCents: z.string().trim().regex(/^\d+$/, 'price must be a whole non-negative number'),
  currency: z.string().trim().min(3).max(3).toUpperCase(),
  bedrooms: z.string().trim().optional(),
  bathrooms: z.string().trim().optional(),
  areaSqm: z.string().trim().optional(),
  city: z.string().trim().optional(),
  address: z.string().trim().optional(),
  imageUrls: z.array(z.string().url()),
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
    if (!parsed.success) throw new Error('Invalid property form values')
    await onSubmit(parsed.data)
  })

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" {...register('title')} aria-invalid={!!errors.title} />
        {errors.title && <p className="text-xs text-red-600">{errors.title.message}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" {...register('description')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Type" htmlFor="type" error={errors.type?.message}>
          <select id="type" className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm" {...register('type')}>
            {PROPERTY_TYPES.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Listing" htmlFor="listingType" error={errors.listingType?.message}>
          <select id="listingType" className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm" {...register('listingType')}>
            <option value="SALE">For sale</option><option value="RENT">For rent</option>
          </select>
        </Field>
        <Field label="Status" htmlFor="status" error={errors.status?.message}>
          <select id="status" className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm" {...register('status')}>
            {PROPERTY_STATUSES.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Price (in cents)" htmlFor="priceCents" error={errors.priceCents?.message}>
          <Input id="priceCents" type="number" min={0} step={1} {...register('priceCents')} />
        </Field>
        <Field label="Currency" htmlFor="currency" error={errors.currency?.message}>
          <Input id="currency" maxLength={3} {...register('currency')} />
        </Field>
        <Field label="City" htmlFor="city" error={errors.city?.message}>
          <Input id="city" {...register('city')} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Bedrooms" htmlFor="bedrooms" error={errors.bedrooms?.message}>
          <Input id="bedrooms" type="number" min={0} {...register('bedrooms')} />
        </Field>
        <Field label="Bathrooms" htmlFor="bathrooms" error={errors.bathrooms?.message}>
          <Input id="bathrooms" type="number" min={0} {...register('bathrooms')} />
        </Field>
        <Field label="Area (m²)" htmlFor="areaSqm" error={errors.areaSqm?.message}>
          <Input id="areaSqm" type="number" min={0} {...register('areaSqm')} />
        </Field>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="address">Address</Label>
        <Input id="address" {...register('address')} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="imageUrls">Image URLs (one per line)</Label>
        <Textarea
          id="imageUrls"
          value={imageText}
          onChange={(e) => setValue('imageUrls', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
        />
        {errors.imageUrls && <p className="text-xs text-red-600">Enter valid URLs only.</p>}
      </div>
      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('featured')} /> Featured</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('published')} /> Published</label>
      </div>
      <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save property'}</Button>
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

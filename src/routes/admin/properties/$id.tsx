import { createFileRoute, useNavigate, notFound } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PropertyForm } from '@/modules/admin/presentation/property-form'
import { queryKeys } from '@/core/query/query-keys'
import {
  deletePropertyFn,
  getPropertyFn,
  updatePropertyFn,
} from '@/modules/properties/interface/server-fns'
import { PropertyId } from '@/shared'
import type { CreatePropertyInput } from '@/modules/properties/interface/property-schemas'

export const Route = createFileRoute('/admin/properties/$id')({
  loader: async ({ params, context }) => {
    const property = await context.queryClient.ensureQueryData({
      queryKey: queryKeys.property(params.id),
      queryFn: () => getPropertyFn({ data: { id: params.id } }),
    })
    if (!property) throw notFound()
  },
  component: EditPropertyPage,
})

function EditPropertyPage() {
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: property } = useQuery({
    queryKey: queryKeys.property(id),
    queryFn: () => getPropertyFn({ data: { id } }),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['properties'] })
    void queryClient.invalidateQueries({ queryKey: queryKeys.landingStats })
  }

  const update = useMutation({
    mutationFn: (values: CreatePropertyInput) =>
      updatePropertyFn({ data: { id, data: values } }),
    onSuccess: () => invalidate(),
  })

  const remove = useMutation({
    mutationFn: () => deletePropertyFn({ data: { id: PropertyId(id) } }),
    onSuccess: async () => {
      invalidate()
      await navigate({ to: '/admin/properties' })
    },
  })

  if (!property) return null

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-emerald-950">Edit property</h1>
          <p className="mt-1 text-sm text-emerald-900/60">{property.title}</p>
        </div>
        <Button
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm('Delete this property? This cannot be undone.')) remove.mutate()
          }}
        >
          Delete
        </Button>
      </div>
      <Card>
        <CardHeader><CardTitle>Property details</CardTitle></CardHeader>
        <CardContent>
          {update.isError && <p role="alert" className="mb-4 text-sm text-red-600">Could not save changes.</p>}
          <PropertyForm
            initial={property}
            onSubmit={async (values) => {
              const result = await update.mutateAsync(values)
              if (!result.ok) throw new Error(result.error.message)
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}

import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PropertyForm } from '@/modules/admin/presentation/property-form'
import { createPropertyFn } from '@/modules/properties/interface/server-fns'
import type { CreatePropertyInput } from '@/modules/properties/interface/property-schemas'

export const Route = createFileRoute('/admin/properties/new')({ component: NewPropertyPage })

function NewPropertyPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (values: CreatePropertyInput) => createPropertyFn({ data: values }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['properties'] })
      void navigate({ to: '/admin/properties' })
    },
  })

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold text-emerald-950">Add property</h1>
      <Card>
        <CardHeader><CardTitle>Property details</CardTitle></CardHeader>
        <CardContent>
          {mutation.isError && <p role="alert" className="mb-4 text-sm text-red-600">Could not save the property. Please check the fields.</p>}
          <PropertyForm
            onSubmit={async (values) => {
              const result = await mutation.mutateAsync(values)
              if (!result.ok) throw new Error(result.error.message)
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}

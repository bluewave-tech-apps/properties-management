import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/admin/properties/owners')({
  beforeLoad: () => {
    throw redirect({ to: '/admin/owners' })
  },
  component: () => null,
})

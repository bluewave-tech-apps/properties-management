import { createFileRoute } from '@tanstack/react-router'
import { ServiceCards } from '@/modules/landing/presentation/service-cards'

export const Route = createFileRoute('/services')({ component: ServicesPage })

function ServicesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold text-foreground">Our services</h1>
      <p className="mb-10 mt-3 text-muted-foreground">Whether you are renting, buying, or selling, we are here to help.</p>
      <ServiceCards />
    </div>
  )
}

import { KeyRound, ShoppingBag, Home } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SERVICES } from '../domain/services'

const icons = { rent: KeyRound, sell: ShoppingBag, buy: Home } as const

export function ServiceCards() {
  return (
    <section className="grid gap-4 md:grid-cols-3">
      {SERVICES.map((service) => {
        const Icon = icons[service.slug as keyof typeof icons]
        return (
          <Card key={service.slug}>
            <CardHeader>
              <span className="mb-2 grid h-10 w-10 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
                <Icon className="h-5 w-5" />
              </span>
              <CardTitle>{service.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-emerald-900/70">{service.description}</CardContent>
          </Card>
        )
      })}
    </section>
  )
}

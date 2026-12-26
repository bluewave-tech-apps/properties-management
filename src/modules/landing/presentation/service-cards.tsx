import { KeyRound, ShoppingBag, Home } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SERVICES } from '../domain/services'

const ICONS = { rent: KeyRound, sell: ShoppingBag, buy: Home } as const
const TINTS = {
  rent: 'bg-cobalt-soft text-cobalt',
  sell: 'bg-canary-soft text-tint-butter-ink dark:text-canary',
  buy: 'bg-tint-teal text-tint-teal-ink',
} as const

export function ServiceCards() {
  return (
    <section className="grid gap-5 md:grid-cols-3">
      {SERVICES.map((service) => {
        const Icon = ICONS[service.slug as keyof typeof ICONS]
        const tint = TINTS[service.slug as keyof typeof TINTS] ?? 'bg-cobalt-soft text-cobalt'
        return (
          <Card
            key={service.slug}
            className="transition-all duration-200 hover:-translate-y-0.5 hover:border-cobalt/30 hover:shadow-mistral-md"
          >
            <CardHeader>
              <span className={`mb-2 grid h-11 w-11 place-items-center rounded-xl ${tint}`}>
                <Icon className="h-5 w-5" />
              </span>
              <CardTitle>{service.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-muted-foreground">
              {service.description}
            </CardContent>
          </Card>
        )
      })}
    </section>
  )
}

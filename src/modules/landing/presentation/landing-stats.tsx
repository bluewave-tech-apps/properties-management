import { Building, KeyRound, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import type { LandingStatsDTO } from '@/modules/properties/application'

interface Props {
  stats: LandingStatsDTO
}

export function LandingStats({ stats }: Props) {
  const items = [
    {
      label: 'Available properties',
      value: stats.availableCount,
      Icon: Building,
      iconBg: 'bg-cobalt-soft text-cobalt',
    },
    {
      label: 'For rent',
      value: stats.forRentCount,
      Icon: KeyRound,
      iconBg: 'bg-canary-soft text-tint-butter-ink dark:text-canary',
    },
    {
      label: 'Happy customers',
      value: stats.customerCount,
      Icon: Users,
      iconBg: 'bg-tint-teal text-tint-teal-ink',
    },
  ]
  return (
    <section aria-label="Company statistics" className="grid gap-4 sm:grid-cols-3">
      {items.map(({ label, value, Icon, iconBg }) => (
        <Card
          key={label}
          className="flex items-center gap-4 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-mistral-md"
        >
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${iconBg}`}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {Number.isFinite(value) ? value : 0}
            </div>
            <div className="text-sm text-muted-foreground">{label}</div>
          </div>
        </Card>
      ))}
    </section>
  )
}

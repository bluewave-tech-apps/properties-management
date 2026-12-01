import { Building, KeyRound, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import type { LandingStatsDTO } from '@/modules/properties/application'

interface Props {
  stats: LandingStatsDTO
}

export function LandingStats({ stats }: Props) {
  const items = [
    { label: 'Available properties', value: stats.availableCount, Icon: Building },
    { label: 'For rent', value: stats.forRentCount, Icon: KeyRound },
    { label: 'Happy customers', value: stats.customerCount, Icon: Users },
  ]
  return (
    <section aria-label="Company statistics" className="grid gap-4 sm:grid-cols-3">
      {items.map(({ label, value, Icon }) => (
        <Card key={label} className="flex items-center gap-4 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-bold text-emerald-950">{Number.isFinite(value) ? value : 0}</div>
            <div className="text-sm text-emerald-900/60">{label}</div>
          </div>
        </Card>
      ))}
    </section>
  )
}

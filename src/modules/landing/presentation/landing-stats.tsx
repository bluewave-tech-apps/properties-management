import { Building, KeyRound, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { formatInteger } from '@/core/i18n/format'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import type { LandingStatsDTO } from '@/modules/properties/application'

interface Props {
  stats: LandingStatsDTO
}

export function LandingStats({ stats }: Props) {
  const { t } = useTranslation('public')
  const locale = useAdminUiStore((s) => s.locale)

  const items = [
    {
      key: 'available',
      label: t('stats.available'),
      value: stats.availableCount,
      Icon: Building,
      iconBg: 'bg-cobalt-soft text-cobalt',
    },
    {
      key: 'forRent',
      label: t('stats.forRent'),
      value: stats.forRentCount,
      Icon: KeyRound,
      iconBg: 'bg-canary-soft text-tint-butter-ink dark:text-canary',
    },
    {
      key: 'happyCustomers',
      label: t('stats.happyCustomers'),
      value: stats.customerCount,
      Icon: Users,
      iconBg: 'bg-tint-teal text-tint-teal-ink',
    },
  ] as const

  return (
    <section aria-label={t('stats.sectionLabel')} className="grid gap-4 sm:grid-cols-3">
      {items.map(({ key, label, value, Icon, iconBg }) => (
        <Card
          key={key}
          className="flex items-center gap-4 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-mistral-md"
        >
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${iconBg}`}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {formatInteger(Number.isFinite(value) ? value : 0, locale)}
            </div>
            <div className="text-sm text-muted-foreground">{label}</div>
          </div>
        </Card>
      ))}
    </section>
  )
}

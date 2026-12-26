import { useTranslation } from 'react-i18next'
import { formatPercent } from '@/core/i18n/format'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export function OwnershipBar({
  segments,
  totalPct,
  isCompleteWithRounding,
}: {
  segments: readonly { label: string; pct: number; verified: boolean }[]
  totalPct: number
  isCompleteWithRounding?: boolean
}) {
  const { t } = useTranslation(['owners', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const palette = [
    'bg-cobalt',
    'bg-teal-500',
    'bg-cyan-600',
    'bg-sky-600',
    'bg-indigo-500',
    'bg-amber-500',
  ]
  const remaining = Math.max(0, Number((100 - totalPct).toFixed(2)))
  const totalLabel = formatPercent(totalPct, locale, 2)
  const remainingLabel = formatPercent(remaining, locale, 2)

  return (
    <div className="space-y-2">
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-ink-deep/10"
        role="img"
        aria-label={t('bar.ariaTotal', { percent: totalLabel })}
      >
        {segments.map((s, idx) => {
          const pctLabel = formatPercent(s.pct, locale, 2)
          return (
            <div
              key={`${s.label}-${idx}`}
              style={{ width: `${Math.min(100, s.pct)}%` }}
              className={`${palette[idx % palette.length]} ${s.verified ? '' : 'opacity-60'} transition-all`}
              title={
                s.verified
                  ? t('bar.segmentVerified', { label: s.label, percent: pctLabel })
                  : t('bar.segmentPending', { label: s.label, percent: pctLabel })
              }
            />
          )
        })}
        {remaining > 0 && (
          <div
            style={{ width: `${remaining}%` }}
            className="bg-amber-200/60"
            title={t('bar.unallocated', { percent: remainingLabel })}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-foreground/80">
        {segments.map((s, idx) => (
          <span key={`${s.label}-legend-${idx}`} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${palette[idx % palette.length]}`} />
            {s.label}:{' '}
            <strong className="font-mono" dir="ltr">
              {formatPercent(s.pct, locale, 2)}
            </strong>
          </span>
        ))}
        {isCompleteWithRounding ? (
          <span className="font-medium text-cobalt">{t('bar.completeRounding')}</span>
        ) : remaining > 0 ? (
          <span className="font-medium text-amber-700">
            {t('bar.incomplete', { percent: remainingLabel })}
          </span>
        ) : (
          <span className="font-medium text-cobalt">{t('bar.complete')}</span>
        )}
      </div>
    </div>
  )
}

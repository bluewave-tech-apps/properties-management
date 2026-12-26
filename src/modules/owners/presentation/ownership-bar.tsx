export function OwnershipBar({
  segments,
  totalPct,
  isCompleteWithRounding,
}: {
  segments: readonly { label: string; pct: number; verified: boolean }[]
  totalPct: number
  isCompleteWithRounding?: boolean
}) {
  const palette = [
    'bg-emerald-600',
    'bg-teal-500',
    'bg-cyan-600',
    'bg-sky-600',
    'bg-indigo-500',
    'bg-amber-500',
  ]
  const remaining = Math.max(0, Number((100 - totalPct).toFixed(2)))
  return (
    <div className="space-y-2">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-emerald-950/10" role="img" aria-label={`Ownership total ${totalPct}%`}>
        {segments.map((s, idx) => (
          <div
            key={`${s.label}-${idx}`}
            style={{ width: `${Math.min(100, s.pct)}%` }}
            className={`${palette[idx % palette.length]} ${s.verified ? '' : 'opacity-60'} transition-all`}
            title={`${s.label}: ${s.pct}% ${s.verified ? '(Verified)' : '(Pending)'}`}
          />
        ))}
        {remaining > 0 && (
          <div
            style={{ width: `${remaining}%` }}
            className="bg-amber-200/60"
            title={`Unallocated: ${remaining}%`}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-900/75">
        {segments.map((s, idx) => (
          <span key={`${s.label}-legend-${idx}`} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${palette[idx % palette.length]}`} />
            {s.label}: <strong className="font-mono">{s.pct}%</strong>
          </span>
        ))}
        {isCompleteWithRounding ? (
          <span className="font-medium text-emerald-700">Complete (0.01% rounding remainder)</span>
        ) : remaining > 0 ? (
          <span className="font-medium text-amber-700">Incomplete ({remaining}% remaining)</span>
        ) : (
          <span className="font-medium text-emerald-700">100.00% Complete</span>
        )}
      </div>
    </div>
  )
}

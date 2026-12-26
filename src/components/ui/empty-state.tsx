import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-900/20 bg-white/70 px-6 py-12 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-emerald-50 text-emerald-700">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="text-sm font-semibold text-emerald-950">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs text-emerald-900/65">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

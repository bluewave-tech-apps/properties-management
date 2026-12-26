import { useTranslation } from 'react-i18next'
import { Badge } from './badge'
import { cn } from '@/lib/utils'

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  GRANT: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  DRAFT: 'border-slate-200 bg-slate-50 text-slate-700',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
  PENDING_APPROVAL: 'border-amber-200 bg-amber-50 text-amber-800',
  INVITED: 'border-sky-200 bg-sky-50 text-sky-800',
  ON_LEAVE: 'border-sky-200 bg-sky-50 text-sky-800',
  SUSPENDED: 'border-orange-200 bg-orange-50 text-orange-800',
  INACTIVE: 'border-slate-200 bg-slate-100 text-slate-600',
  CLOSED: 'border-slate-200 bg-slate-100 text-slate-600',
  ENDED: 'border-slate-200 bg-slate-100 text-slate-600',
  EXPIRED: 'border-slate-200 bg-slate-100 text-slate-600',
  ARCHIVED: 'border-slate-300 bg-slate-100 text-slate-600',
  TERMINATED: 'border-red-200 bg-red-50 text-red-700',
  LOCKED: 'border-red-200 bg-red-50 text-red-700',
  REJECTED: 'border-red-200 bg-red-50 text-red-700',
  REVOKED: 'border-red-200 bg-red-50 text-red-700',
  CANCELLED: 'border-red-200 bg-red-50 text-red-700',
  DENY: 'border-red-200 bg-red-50 text-red-700',
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const { t } = useTranslation()
  const style = STATUS_STYLES[status] ?? 'border-emerald-900/15 bg-white text-emerald-900'
  return (
    <Badge variant="outline" className={cn('font-medium', style, className)}>
      {t(`status.${status}`, status)}
    </Badge>
  )
}

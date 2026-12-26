import { useTranslation } from 'react-i18next'
import { Badge } from './badge'
import { cn } from '@/lib/utils'

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  ACTIVE: { badge: 'border-tint-teal-ink/20 bg-tint-teal text-tint-teal-ink', dot: 'bg-teal-500' },
  APPROVED: { badge: 'border-tint-teal-ink/20 bg-tint-teal text-tint-teal-ink', dot: 'bg-teal-500' },
  ACCEPTED: { badge: 'border-tint-teal-ink/20 bg-tint-teal text-tint-teal-ink', dot: 'bg-teal-500' },
  VERIFIED: { badge: 'border-tint-teal-ink/20 bg-tint-teal text-tint-teal-ink', dot: 'bg-teal-500' },
  COMPLETED: { badge: 'border-tint-teal-ink/20 bg-tint-teal text-tint-teal-ink', dot: 'bg-teal-500' },
  PAID: { badge: 'border-tint-teal-ink/20 bg-tint-teal text-tint-teal-ink', dot: 'bg-teal-500' },
  GRANT: { badge: 'border-tint-teal-ink/20 bg-tint-teal text-tint-teal-ink', dot: 'bg-teal-500' },
  EXECUTED: { badge: 'border-cobalt/25 bg-cobalt-soft text-cobalt-ink', dot: 'bg-cobalt' },
  FINALIZED: { badge: 'border-cobalt/25 bg-cobalt-soft text-cobalt-ink', dot: 'bg-cobalt' },
  INVITED: { badge: 'border-cobalt/25 bg-cobalt-soft text-cobalt-ink', dot: 'bg-cobalt' },
  ON_LEAVE: { badge: 'border-cobalt/25 bg-cobalt-soft text-cobalt-ink', dot: 'bg-cobalt' },
  PROCESSING: { badge: 'border-cobalt/25 bg-cobalt-soft text-cobalt-ink', dot: 'bg-cobalt' },
  PENDING: { badge: 'border-canary/60 bg-canary-soft text-tint-butter-ink', dot: 'bg-canary-deep' },
  PENDING_APPROVAL: { badge: 'border-canary/60 bg-canary-soft text-tint-butter-ink', dot: 'bg-canary-deep' },
  PENDING_VERIFICATION: { badge: 'border-canary/60 bg-canary-soft text-tint-butter-ink', dot: 'bg-canary-deep' },
  OWNERSHIP_VERIFICATION: { badge: 'border-canary/60 bg-canary-soft text-tint-butter-ink', dot: 'bg-canary-deep' },
  DOCUMENT_REVIEW: { badge: 'border-canary/60 bg-canary-soft text-tint-butter-ink', dot: 'bg-canary-deep' },
  FINANCIAL_RECONCILIATION: { badge: 'border-canary/60 bg-canary-soft text-tint-butter-ink', dot: 'bg-canary-deep' },
  PARTIALLY_PAID: { badge: 'border-canary/60 bg-canary-soft text-tint-butter-ink', dot: 'bg-canary-deep' },
  SUSPENDED: { badge: 'border-ember/25 bg-ember-soft text-ember-ink', dot: 'bg-ember' },
  REVERSED: { badge: 'border-ember/25 bg-ember-soft text-ember-ink', dot: 'bg-ember' },
  DRAFT: { badge: 'border-border bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/60' },
  INACTIVE: { badge: 'border-border bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/50' },
  CLOSED: { badge: 'border-border bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/50' },
  ENDED: { badge: 'border-border bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/50' },
  EXPIRED: { badge: 'border-border bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/50' },
  ARCHIVED: { badge: 'border-border bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/50' },
  SUPERSEDED: { badge: 'border-border bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/50' },
  TERMINATED: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
  LOCKED: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
  DEACTIVATED: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
  REJECTED: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
  REVOKED: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
  CANCELLED: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
  FAILED: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
  DENY: { badge: 'border-tint-coral-ink/25 bg-tint-coral text-tint-coral-ink', dot: 'bg-red-500' },
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const { t } = useTranslation('common')
  const style = STATUS_STYLES[status] ?? {
    badge: 'border-border bg-surface text-foreground',
    dot: 'bg-muted-foreground',
  }
  const label = t(`status.${status}` as never, { defaultValue: status })
  return (
    <Badge variant="outline" className={cn('font-medium', style.badge, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} aria-hidden="true" />
      {label}
    </Badge>
  )
}

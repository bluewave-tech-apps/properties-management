import type * as React from 'react'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        canary: 'border-canary/60 bg-canary-soft text-tint-butter-ink dark:text-canary',
        cobalt: 'border-cobalt/25 bg-cobalt-soft text-cobalt-ink',
        ember: 'border-ember/25 bg-ember-soft text-ember-ink',
        teal: 'border-tint-teal-ink/15 bg-tint-teal text-tint-teal-ink',
        rose: 'border-tint-rose-ink/15 bg-tint-rose text-tint-rose-ink',
        outline: 'border-border bg-surface text-foreground',
        destructive: 'border-tint-coral-ink/20 bg-tint-coral text-tint-coral-ink',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

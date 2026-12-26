import * as React from 'react'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.985]',
  {
    variants: {
      variant: {
        // Miro signature black pill primary CTA (auto-flips to crisp white in dark mode)
        default:
          'bg-primary text-primary-foreground shadow-mistral-xs hover:opacity-90',
        // Miro canary yellow focal accent CTA
        canary:
          'bg-canary text-ink-deep shadow-mistral-xs hover:bg-canary-deep',
        // Miro electric cobalt interactive CTA
        cobalt:
          'bg-cobalt text-white shadow-mistral-xs hover:bg-cobalt-hover',
        // Mistral sparing ember critical/highlight accent CTA
        ember:
          'bg-ember text-white shadow-mistral-xs hover:bg-ember-hover',
        outline:
          'border border-border bg-surface text-foreground shadow-mistral-xs hover:border-hairline-strong hover:bg-surface-hover',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-surface-hover',
        ghost:
          'text-foreground hover:bg-surface-hover',
        destructive:
          'bg-destructive text-destructive-foreground shadow-mistral-xs hover:opacity-90',
        link:
          'text-cobalt underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 rounded-full px-5 py-2',
        sm: 'h-9 rounded-lg px-3.5 text-xs',
        lg: 'h-12 rounded-full px-7 text-base font-medium',
        icon: 'h-9 w-9 rounded-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size }), className)
    if (asChild && React.isValidElement<{ className?: string }>(children)) {
      return React.cloneElement(children, {
        className: cn(classes, children.props.className),
      })
    }
    return (
      <button ref={ref} className={classes} {...props}>
        {children}
      </button>
    )
  },
)
Button.displayName = 'Button'

export { buttonVariants }

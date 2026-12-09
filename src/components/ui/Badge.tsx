'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { variants } from './badge-variants'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: keyof typeof variants
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(variants[variant], className)}
        {...props}
      />
    )
  }
)
Badge.displayName = 'Badge'

export { Badge }

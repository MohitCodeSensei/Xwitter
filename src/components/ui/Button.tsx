'use client'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'primary'
  size?: 'default' | 'sm' | 'lg' | 'xl' | 'icon'
  isLoading?: boolean
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', isLoading, children, disabled, asChild, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-2 font-head font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer'

    const variants = {
      default:
        'bg-black text-white border-2 border-black shadow-[3px_3px_0_0_#ffdb33] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_#ffdb33] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
      primary:
        'bg-[#ffdc58] text-black border-2 border-black shadow-[3px_3px_0_0_#000000] hover:bg-[#ffd12e] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_#000000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
      destructive:
        'bg-[#e63946] text-white border-2 border-black shadow-[3px_3px_0_0_#000000] hover:bg-[#d62839] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
      outline:
        'bg-white text-black border-2 border-black shadow-[3px_3px_0_0_#000000] hover:bg-[#fae583] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
      secondary:
        'bg-[#fae583] text-black border-2 border-black shadow-[2px_2px_0_0_#000000] hover:bg-[#ffdb33] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
      ghost:
        'bg-transparent text-black border-2 border-transparent hover:bg-[#fae583]/60 hover:border-black',
      link: 'text-black underline decoration-2 underline-offset-4 hover:bg-[#ffdb33] px-1',
    }

    const sizes = {
      default: 'h-10 px-4 py-2 text-sm rounded',
      sm: 'h-8 px-3 text-xs rounded',
      lg: 'h-11 px-6 text-sm rounded',
      xl: 'h-12 px-8 text-base rounded',
      icon: 'h-9 w-9 rounded-none',
    }

    const Comp = asChild ? Slot : 'button'

    return (
      <Comp
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <svg
            className="animate-spin h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : (
          children
        )}
      </Comp>
    )
  }
)

Button.displayName = 'Button'

export { Button }

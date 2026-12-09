'use client'

import * as React from 'react'
import { SessionProvider } from 'next-auth/react'
import { TooltipProvider } from '@/components/ui/Tooltip'
import { ToastProvider } from '@/components/ui/Toast'

export function Providers({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('xwitter-theme')
      if (savedTheme === 'Dark' || (savedTheme === 'System' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      const savedFont = localStorage.getItem('xwitter-font-scale')
      if (savedFont) {
        document.documentElement.style.fontSize = `${savedFont}px`
      }
    } catch {
      // Ignore storage access errors
    }
  }, [])

  return (
    <SessionProvider>
      <TooltipProvider delayDuration={250}>
        <ToastProvider>{children}</ToastProvider>
      </TooltipProvider>
    </SessionProvider>
  )
}

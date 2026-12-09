'use client'

import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center rounded-none border-2 border-black dark:border-[#6f675a] bg-white dark:bg-[#262320] p-1 text-black dark:text-[#f5f0e6] shadow-[2px_2px_0_0_#0a0a0a] dark:shadow-[2px_2px_0_0_#4a443c]',
      className
    )}
    {...props}
  />
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center whitespace-nowrap rounded-none px-3.5 py-1.5 text-xs sm:text-sm font-head font-bold transition-all duration-150 cursor-pointer',
      'text-neutral-600 dark:text-[#ccc4b4] hover:bg-[#fae583]/60 dark:hover:bg-[#3a352f] hover:text-black dark:hover:text-[#f5f0e6]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-[#ffdc58]',
      'disabled:pointer-events-none disabled:opacity-50',
      'data-[state=active]:bg-[#ffdb33] dark:data-[state=active]:bg-[#ffdc58] data-[state=active]:text-black dark:data-[state=active]:text-black data-[state=active]:border-2 data-[state=active]:border-black data-[state=active]:shadow-[2px_2px_0_0_#0a0a0a] dark:data-[state=active]:shadow-[2px_2px_0_0_#4a443c]',
      className
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn('mt-3 focus-visible:outline-none', className)}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }

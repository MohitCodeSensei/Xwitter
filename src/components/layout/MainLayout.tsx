'use client'

import * as React from 'react'
import { TopBar } from './TopBar'
import { Sidebar } from './Sidebar'
import { RightSidebar } from './RightSidebar'
import { cn } from '@/lib/utils'

interface MainLayoutProps {
  children: React.ReactNode
  showLeftSidebar?: boolean
  showRightSidebar?: boolean
  leftSidebarContent?: React.ReactNode
  rightSidebarContent?: React.ReactNode
}

export function MainLayout({
  children,
  showLeftSidebar = true,
  showRightSidebar = true,
  leftSidebarContent,
  rightSidebarContent,
}: MainLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  return (
    <div className="min-h-screen flex bg-[#fbfaf5] text-black">
      {showLeftSidebar &&
        (leftSidebarContent || (
          <Sidebar
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />
        ))}

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onOpenMobileMenu={showLeftSidebar ? () => setMobileMenuOpen(true) : undefined} />

        <div className="flex-1 w-full max-w-[1500px] mx-auto p-4 sm:p-6 lg:p-8">
          <div
            className={cn(
              'grid gap-6',
              showRightSidebar ? 'xl:grid-cols-[minmax(0,1fr)_330px]' : 'grid-cols-1'
            )}
          >
            <main className="min-w-0" id="main-content">
              {children}
            </main>

            {showRightSidebar && (
              <aside className="hidden xl:block xl:sticky xl:top-24 xl:self-start">
                {rightSidebarContent || <RightSidebar />}
              </aside>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

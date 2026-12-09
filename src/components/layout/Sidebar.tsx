'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import {
  Home,
  Search,
  Bell,
  MessageSquare,
  Bookmark,
  List,
  Users,
  Settings,
  LayoutDashboard,
  BarChart2,
  Code,
  Sparkles,
  Zap,
  LogOut,
  LogIn,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { fetchUnreadCounts } from '@/lib/unread-counts'

const menuItems = [
  { href: '/', label: 'Home', icon: Home, key: 'home' },
  { href: '/explore', label: 'Explore', icon: Search, key: 'explore' },
  { href: '/notifications', label: 'Notifications', icon: Bell, key: 'notifications', badge: 'notifications' as const },
  { href: '/messages', label: 'Messages', icon: MessageSquare, key: 'messages', badge: 'messages' as const },
  { href: '/bookmarks', label: 'Bookmarks', icon: Bookmark, key: 'bookmarks' },
  { href: '/lists', label: 'Lists', icon: List, key: 'lists' },
  { href: '/communities', label: 'Communities', icon: Users, key: 'communities' },
]

const engineItems = [
  { href: '/data-structures', label: 'Visualization Lab', icon: BarChart2, key: 'lab' },
  { href: '/analytics', label: 'Analytics', icon: LayoutDashboard, key: 'analytics' },
  { href: '/api-playground', label: 'API Playground', icon: Code, key: 'api' },
  { href: '/settings', label: 'Settings', icon: Settings, key: 'settings' },
]

export function Sidebar({
  mobileOpen = false,
  onCloseMobile,
}: {
  mobileOpen?: boolean
  onCloseMobile?: () => void
}) {
  const { data: session } = useSession()
  const pathname = usePathname()
  const user = session?.user
  const [unreadNotifications, setUnreadNotifications] = React.useState(0)
  const [unreadMessages, setUnreadMessages] = React.useState(0)

  React.useEffect(() => {
    if (!user?.id) return
    let active = true
    const fetchStats = (force = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      fetchUnreadCounts(force).then((data) => {
        if (active && data) {
          setUnreadNotifications(data.unreadNotifications)
          setUnreadMessages(data.unreadMessages)
        }
      })
    }
    const onRefresh = () => fetchStats(true)
    fetchStats(false)
    const timer = setInterval(() => fetchStats(false), 5000)
    window.addEventListener('xwitter:refresh', onRefresh)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('xwitter:refresh', onRefresh)
    }
  }, [user?.id])

  const navLink = (item: {
    href: string
    label: string
    icon: any
    key: string
    badge?: 'notifications' | 'messages'
  }) => {
    const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
    const badgeCount =
      item.badge === 'messages'
        ? unreadMessages
        : item.badge === 'notifications'
          ? unreadNotifications
          : 0
    return (
      <Link
        key={item.key}
        href={item.href}
        prefetch={false}
        onClick={() => onCloseMobile?.()}
        className={cn(
          'flex items-center justify-between px-3 py-1.5 text-sm font-head transition-all duration-150 border-2',
          isActive
            ? 'bg-[#ffdb33] text-black border-black shadow-[2px_2px_0_0_#0a0a0a] font-bold'
            : 'text-black border-transparent hover:bg-[#fae583]/60 hover:border-black font-medium'
        )}
        aria-current={isActive ? 'page' : undefined}
      >
        <span className="flex items-center gap-3">
          <item.icon className="h-4 w-4 shrink-0 stroke-[2.2]" aria-hidden="true" />
          <span>{item.label}</span>
        </span>
        {badgeCount > 0 && (
          <span
            className={cn(
              'px-1.5 py-0.5 text-[11px] leading-none font-head font-bold border-2 border-black',
              item.badge === 'messages' ? 'bg-[#e63946] text-white' : 'bg-[#ffdb33] text-black'
            )}
          >
            {badgeCount > 9 ? '9+' : badgeCount}
          </span>
        )}
      </Link>
    )
  }

  const sidebarBody = (
    <div className="w-64 h-full bg-white border-r-2 border-black flex flex-col">
      {/* Brand Header (64px matching TopBar) */}
      <div className="h-16 border-b-2 border-black px-4 flex items-center justify-between shrink-0">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => onCloseMobile?.()}>
          <div className="h-9 w-9 bg-[#ffdb33] border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] flex items-center justify-center">
            <Zap className="h-5 w-5 text-black fill-black" />
          </div>
          <span className="font-head text-xl font-bold tracking-tight text-black">Xwitter</span>
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden h-8 w-8 border-2 border-black bg-white flex items-center justify-center hover:bg-[#ffdb33]"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-3.5">
        <div>
          <p className="px-3 pb-1 text-[10px] font-head font-bold uppercase tracking-wider text-neutral-500">
            Menu
          </p>
          <nav className="space-y-0.5" aria-label="Menu navigation">
            {menuItems.map(navLink)}
          </nav>
        </div>

        <div>
          <p className="px-3 pb-1 text-[10px] font-head font-bold uppercase tracking-wider text-neutral-500">
            Engine
          </p>
          <nav className="space-y-0.5" aria-label="Data Structure Engine navigation">
            {engineItems.map(navLink)}
          </nav>
        </div>
      </div>

      {/* Bottom Promo + Log out */}
      <div className="p-2.5 space-y-2 border-t-2 border-black shrink-0 bg-white">
        <div className="bg-[#fae583] border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] p-3">
          <div className="flex items-center gap-2 font-head font-bold text-xs text-black">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Go Pro</span>
          </div>
          <p className="text-[11px] text-black/80 mt-0.5 leading-snug">
            Unlock verified status &amp; full data-structure telemetry.
          </p>
          <Button variant="primary" size="sm" className="mt-2 h-8 w-full text-xs" asChild>
            <Link href="/upgrade" onClick={() => onCloseMobile?.()}>
              {user?.isVerified ? 'Pro Active' : 'Upgrade'}
            </Link>
          </Button>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm font-head font-semibold text-black hover:bg-[#ffd2d2] border-2 border-transparent hover:border-black transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Log out</span>
          </button>
        ) : (
          <Link
            href="/auth/signin"
            onClick={() => onCloseMobile?.()}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm font-head font-semibold text-black hover:bg-[#ffdb33] border-2 border-black transition-colors"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign in</span>
          </Link>
        )}
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0 z-30">
        {sidebarBody}
      </aside>

      {/* Mobile Overlay Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  )
}

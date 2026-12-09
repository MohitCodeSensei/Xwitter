'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import {
  Search,
  Bell,
  MessageSquare,
  LogOut,
  User as UserIcon,
  Settings,
  Plus,
  Menu,
  Zap,
  Shield,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu'

export function TopBar({ onOpenMobileMenu }: { onOpenMobileMenu?: () => void }) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [searchInput, setSearchInput] = React.useState('')
  const [unreadCount, setUnreadCount] = React.useState(0)
  const [unreadMessages, setUnreadMessages] = React.useState(0)
  const prevUnreadMsgsRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    if (status !== 'authenticated') return
    let active = true
    const loadUnread = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      fetch('/api/sidebar', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data) return
          const nextNotif = data.unreadNotifications ?? 0
          const nextMsgs = data.unreadMessages ?? 0
          setUnreadCount(nextNotif)
          setUnreadMessages(nextMsgs)
          if (prevUnreadMsgsRef.current !== null && nextMsgs > prevUnreadMsgsRef.current) {
            toast(`New direct message received (${nextMsgs} unread)`, 'info')
          }
          prevUnreadMsgsRef.current = nextMsgs
        })
        .catch(() => {})
    }
    loadUnread()
    const timer = setInterval(loadUnread, 5000)
    window.addEventListener('xwitter:refresh', loadUnread)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('xwitter:refresh', loadUnread)
    }
  }, [status, toast])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchInput.trim()
    if (q) {
      router.push(`/search?q=${encodeURIComponent(q)}`)
    } else {
      router.push('/search')
    }
  }

  const user = session?.user

  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b-2 border-black px-4 lg:px-8 flex items-center justify-between gap-3">
      {/* Left: Mobile Menu + Brand + Search Input */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden h-9 w-9 shrink-0 bg-white border-2 border-black shadow-[2px_2px_0_0_#000] flex items-center justify-center hover:bg-[#ffdb33]"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}

        <Link href="/" className="lg:hidden flex items-center gap-2 shrink-0" aria-label="Xwitter Home">
          <div className="h-8 w-8 bg-[#ffdb33] border-2 border-black flex items-center justify-center">
            <Zap className="h-4 w-4 text-black fill-black" />
          </div>
        </Link>

        <form onSubmit={handleSearchSubmit} className="hidden sm:flex flex-1 max-w-md relative">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search posts, people, #tags..."
            aria-label="Search Xwitter"
            className="w-full h-10 pl-9 pr-3 bg-white border-2 border-black rounded text-sm text-black placeholder:text-neutral-500 focus:outline-none focus:bg-[#fffbe6] focus:shadow-[2px_2px_0_0_#000]"
          />
        </form>
      </div>

      {/* Right: Actions + Notification + Profile Pill */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => router.push('/search')}
          className="sm:hidden h-9 w-9 bg-white border-2 border-black shadow-[2px_2px_0_0_#000] flex items-center justify-center hover:bg-[#fae583]"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>

        {status === 'authenticated' && user ? (
          <>
            <Button variant="primary" size="sm" className="hidden md:inline-flex h-9 px-3.5" asChild>
              <Link href="/compose">
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>Add Post</span>
              </Link>
            </Button>

            <Link
              href="/messages"
              prefetch={false}
              aria-label="Messages"
              className="relative h-9 w-9 bg-white border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] flex items-center justify-center hover:bg-[#fae583] transition-colors"
            >
              <MessageSquare className="h-4 w-4 text-black" />
              {unreadMessages > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 bg-[#e63946] text-white border-2 border-black text-[10px] font-head font-bold flex items-center justify-center animate-pulse">
                  {unreadMessages > 9 ? '9+' : unreadMessages}
                </span>
              )}
            </Link>

            <Link
              href="/notifications"
              prefetch={false}
              aria-label="Notifications"
              className="relative h-9 w-9 bg-white border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] flex items-center justify-center hover:bg-[#fae583] transition-colors"
            >
              <Bell className="h-4 w-4 text-black" />
              {unreadCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 bg-[#e63946] text-white border-2 border-black text-[10px] font-head font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 sm:h-10 bg-white border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] px-1.5 sm:px-2.5 flex items-center gap-2 hover:bg-[#fffbe6] transition-colors cursor-pointer"
                  aria-label="User menu"
                >
                  <Avatar className="h-7 w-7 border-2 border-black">
                    <AvatarImage src={user.avatarUrl || ''} alt={user.displayName} />
                    <AvatarFallback className="text-xs">
                      {user.displayName?.charAt(0).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden sm:block text-left leading-tight">
                    <div className="flex items-center gap-1 text-xs font-head font-bold text-black">
                      <span className="max-w-[110px] truncate">{user.displayName}</span>
                      {user.isVerified && <Shield className="h-3 w-3 text-black fill-[#01ffcc]" />}
                    </div>
                    <div className="text-[11px] text-neutral-500">@{user.username}</div>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="font-head font-bold pb-0">
                  {user.displayName}
                </DropdownMenuLabel>
                <div className="px-2 pb-1.5 text-xs text-neutral-500">@{user.username}</div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={`/@${user.username}`} className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4" />
                    <span>Profile</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="flex items-center gap-2 text-[#e63946] focus:bg-[#ffd2d2] focus:text-black"
                  onClick={() => signOut({ callbackUrl: '/' })}
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : status === 'loading' ? (
          <div className="h-9 w-28 bg-neutral-200 border-2 border-black animate-pulse" />
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/auth/signin">Sign in</Link>
            </Button>
            <Button variant="primary" size="sm" asChild>
              <Link href="/auth/signup">Sign up</Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  )
}

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { TrendingUp, Users, Sparkles, Shield, ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { useToast } from '@/components/ui/Toast'
import { formatCount } from '@/lib/utils'

interface TrendingItem {
  topic: string
  tweetCount: number
  category: string
}

interface SuggestedUser {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  bio: string | null
  isVerified: boolean
  mutualCount: number
  reason: string
  isFollowing: boolean
}

export function RightSidebar() {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [trending, setTrending] = React.useState<TrendingItem[]>([])
  const [suggestions, setSuggestions] = React.useState<SuggestedUser[]>([])
  const [showAllTrending, setShowAllTrending] = React.useState(false)
  const [showAllUsers, setShowAllUsers] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [followBusy, setFollowBusy] = React.useState<string | null>(null)

  React.useEffect(() => {
    let active = true
    fetch('/api/sidebar', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        setTrending(data.trending || [])
        setSuggestions(data.whoToFollow || [])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleFollowToggle = async (target: SuggestedUser) => {
    if (!session) {
      router.push('/auth/signin')
      return
    }
    setFollowBusy(target.username)
    const nextFollowing = !target.isFollowing
    setSuggestions((prev) =>
      prev.map((u) => (u.username === target.username ? { ...u, isFollowing: nextFollowing } : u))
    )
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(target.username)}/follow`, {
        method: nextFollowing ? 'POST' : 'DELETE',
      })
      if (!res.ok) throw new Error('Request failed')
      toast(nextFollowing ? `Following @${target.username}` : `Unfollowed @${target.username}`, 'success')
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
    } catch {
      setSuggestions((prev) =>
        prev.map((u) => (u.username === target.username ? { ...u, isFollowing: !nextFollowing } : u))
      )
      toast('Could not update follow status', 'error')
    } finally {
      setFollowBusy(null)
    }
  }

  const visibleTrending = showAllTrending ? trending : trending.slice(0, 5)
  const visibleUsers = showAllUsers ? suggestions : suggestions.slice(0, 4)

  return (
    <div className="space-y-5">
      {/* Trending Topics */}
      <Card>
        <div className="flex items-center justify-between px-4 py-3 border-b-2 border-black bg-[#fffbe6]">
          <h3 className="font-head font-bold text-sm text-black flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <span>Trending Topics</span>
          </h3>
          {trending.length > 5 && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => setShowAllTrending((v) => !v)}
            >
              {showAllTrending ? 'Less' : 'More'}
            </Button>
          )}
        </div>
        <CardContent className="p-3 pt-3">
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 bg-neutral-100 border-2 border-black animate-pulse" />
              ))}
            </div>
          ) : visibleTrending.length === 0 ? (
            <p className="text-xs text-neutral-500 p-2">Post with #hashtags to populate live trends.</p>
          ) : (
            <div className="space-y-1.5">
              {visibleTrending.map((trend, index) => (
                <Link
                  key={trend.topic}
                  href={`/search?q=${encodeURIComponent(trend.topic)}`}
                  className="group flex items-center justify-between gap-2 p-2 border-2 border-transparent hover:border-black hover:bg-[#fffbe6] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-6 w-6 bg-[#ffdb33] border-2 border-black text-xs font-head font-bold flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-head font-bold text-sm text-black truncate">{trend.topic}</p>
                      <p className="text-[11px] text-neutral-500">
                        {formatCount(trend.tweetCount)} {trend.tweetCount === 1 ? 'post' : 'posts'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400 group-hover:text-black shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Who to Follow */}
      <Card>
        <div className="flex items-center justify-between px-4 py-3 border-b-2 border-black bg-[#f4f4f4]">
          <h3 className="font-head font-bold text-sm text-black flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span>Who to Follow</span>
          </h3>
          {suggestions.length > 4 && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => setShowAllUsers((v) => !v)}
            >
              {showAllUsers ? 'Less' : 'More'}
            </Button>
          )}
        </div>
        <CardContent className="p-3 pt-3">
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-neutral-100 border-2 border-black animate-pulse" />
              ))}
            </div>
          ) : visibleUsers.length === 0 ? (
            <p className="text-xs text-neutral-500 p-2">No suggestions right now.</p>
          ) : (
            <div className="space-y-3">
              {visibleUsers.map((user) => (
                <div key={user.id} className="flex items-center gap-2.5">
                  <Link href={`/@${user.username}`} className="shrink-0">
                    <Avatar className="h-9 w-9 border-2 border-black">
                      <AvatarImage src={user.avatarUrl || ''} alt={user.displayName} />
                      <AvatarFallback className="text-xs">
                        {user.displayName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link href={`/@${user.username}`} className="group flex items-center gap-1">
                      <span className="font-head font-bold text-xs text-black truncate group-hover:underline">
                        {user.displayName}
                      </span>
                      {user.isVerified && <Shield className="h-3 w-3 text-black fill-[#01ffcc] shrink-0" />}
                    </Link>
                    <p className="text-[11px] text-neutral-500 truncate">@{user.username}</p>
                    <p className="text-[10px] text-neutral-400 truncate">{user.reason}</p>
                  </div>
                  <Button
                    variant={user.isFollowing ? 'secondary' : 'primary'}
                    size="sm"
                    className="h-7 px-2.5 text-[11px] shrink-0"
                    disabled={followBusy === user.username}
                    onClick={() => handleFollowToggle(user)}
                  >
                    {user.isFollowing ? 'Following' : 'Follow'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Engine Lab Highlight */}
      <Card className="bg-[#fae583]">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-black" />
            <h3 className="font-head font-bold text-sm text-black">Data Structure Lab</h3>
          </div>
          <p className="text-xs text-black/80 mb-3 leading-relaxed">
            Inspect live Skip Lists, BFS Social Graph, Count-Min Sketch, Inverted Index, LRU Cache, and HyperLogLog.
          </p>
          <Button variant="default" size="sm" className="w-full" asChild>
            <Link href="/data-structures">Open Visualization Lab</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

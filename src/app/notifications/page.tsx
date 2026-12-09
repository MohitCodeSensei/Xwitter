'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent } from '@/components/ui/Card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { Bell, Heart, MessageSquare, Repeat, UserPlus, Shield, CheckCheck } from 'lucide-react'
import { formatRelativeTime, cn } from '@/lib/utils'

interface NotificationItem {
  id: string
  type: string
  entityId?: string
  entityType?: string
  read: boolean
  createdAt: string
  actor: {
    id: string
    username: string
    displayName: string
    avatarUrl: string | null
    isVerified: boolean
  }
  tweet: {
    id: string
    content: string
    authorUsername: string
  } | null
}

const typeIcons = {
  like: Heart,
  retweet: Repeat,
  reply: MessageSquare,
  follow: UserPlus,
  mention: Bell,
  quote: Repeat,
  message: MessageSquare,
}

const typeLabels = {
  like: 'liked your post',
  retweet: 'reposted your post',
  reply: 'replied to your post',
  follow: 'started following you',
  mention: 'mentioned you in a post',
  quote: 'quoted your post',
  message: 'sent you a direct message',
}

export default function NotificationsPage() {
  const { status } = useSession()
  const { toast } = useToast()
  const [items, setItems] = React.useState<NotificationItem[]>([])
  const [loading, setLoading] = React.useState(true)

  const loadNotifications = React.useCallback(async () => {
    if (status !== 'authenticated') return
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setItems(data.notifications || [])
      }
    } finally {
      setLoading(false)
    }
  }, [status])

  React.useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const markAllRead = async () => {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, read: true })))
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
      toast('All notifications marked as read', 'success')
    }
  }

  const markOneRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    window.dispatchEvent(new CustomEvent('xwitter:refresh'))
  }

  const unreadCount = items.filter((n) => !n.read).length
  const mentions = items.filter((n) => n.type === 'mention' || n.type === 'reply')
  const verifiedOnly = items.filter((n) => n.actor.isVerified)

  const renderList = (list: NotificationItem[], emptyMessage: string) => {
    if (loading) {
      return (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-white border-2 border-black shadow-[3px_3px_0_0_#000] animate-pulse" />
          ))}
        </div>
      )
    }

    if (list.length === 0) {
      return (
        <Card>
          <CardContent className="p-10 text-center">
            <Bell className="h-10 w-10 text-black/40 mx-auto mb-3" />
            <p className="font-head text-black font-bold">{emptyMessage}</p>
            <p className="text-xs font-medium text-black/60 mt-1">
              Likes, reposts, replies, follows, and mentions appear here automatically.
            </p>
          </CardContent>
        </Card>
      )
    }

    return (
      <div className="space-y-3">
        {list.map((n) => {
          const Icon = typeIcons[n.type as keyof typeof typeIcons] || Bell
          const href =
            n.type === 'message'
              ? n.entityId
                ? `/messages/${n.entityId}`
                : `/messages?to=${n.actor.username}`
              : n.tweet
                ? `/post/${n.tweet.id}`
                : `/@${n.actor.username}`
          return (
            <Link key={n.id} href={href} onClick={() => !n.read && markOneRead(n.id)} className="block">
              <Card
                className={cn(
                  'transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#fffbe6]',
                  !n.read && 'bg-[#fae583]'
                )}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0">
                      <Avatar className="h-10 w-10 border-2 border-black">
                        <AvatarImage src={n.actor.avatarUrl || ''} alt={n.actor.displayName} />
                        <AvatarFallback className="bg-[#ffdb33] text-black font-bold">
                          {n.actor.displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="absolute -bottom-1 -right-1 h-5 w-5 bg-white border-2 border-black flex items-center justify-center">
                        <Icon
                          className={cn(
                            'h-3 w-3',
                            n.type === 'like' && 'text-[#e63946]',
                            n.type === 'retweet' && 'text-[#15803d]',
                            n.type === 'follow' && 'text-black',
                            n.type !== 'like' && n.type !== 'retweet' && n.type !== 'follow' && 'text-black'
                          )}
                        />
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm text-black">
                          <span className="font-bold">{n.actor.displayName}</span>{' '}
                          {n.actor.isVerified && (
                            <Shield className="inline h-3.5 w-3.5 text-black mr-1" />
                          )}
                          <span className="font-mono text-black/70">@{n.actor.username}</span>{' '}
                          <span className="text-black/80 font-medium">
                            {typeLabels[n.type as keyof typeof typeLabels] || 'interacted with you'}
                          </span>
                        </p>
                        {!n.read && <span className="h-2.5 w-2.5 border border-black bg-[#ffdb33] shrink-0" />}
                      </div>
                      {n.tweet && (
                        <p className="mt-1 text-sm text-black/80 line-clamp-2">{n.tweet.content}</p>
                      )}
                      <p className="mt-1 text-xs font-mono font-bold text-black/60">{formatRelativeTime(n.createdAt)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    )
  }

  return (
    <MainLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black">Notifications</h1>
          <p className="text-sm font-medium text-black/70 mt-1">
            {unreadCount > 0 ? `${unreadCount} unread activity updates` : 'You are caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="primary" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            <span>Mark all read</span>
          </Button>
        )}
      </div>

      <Tabs defaultValue="all" className="w-full">
        <TabsList>
          <TabsTrigger value="all">All ({items.length})</TabsTrigger>
          <TabsTrigger value="mentions">Mentions &amp; Replies ({mentions.length})</TabsTrigger>
          <TabsTrigger value="verified">Verified ({verifiedOnly.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          {renderList(items, 'No notifications yet')}
        </TabsContent>
        <TabsContent value="mentions" className="mt-4">
          {renderList(mentions, 'No mentions or replies yet')}
        </TabsContent>
        <TabsContent value="verified" className="mt-4">
          {renderList(verifiedOnly, 'No notifications from verified accounts yet')}
        </TabsContent>
      </Tabs>
    </MainLayout>
  )
}

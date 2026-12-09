'use client'

import * as React from 'react'
import Link from 'next/link'
import { MessageSquare, Users, UserPlus, Heart, Plus, Compass } from 'lucide-react'
import { InlineCompose } from '@/components/post/Compose'
import { Feed } from '@/components/feed/Feed'
import type { PostTweet } from '@/components/post/Post'
import { Button } from '@/components/ui/Button'
import { formatCount } from '@/lib/utils'

interface HomeTimelineProps {
  initialTweets: PostTweet[]
  initialFeedType?: 'following' | 'for-you'
  userDisplayName: string
  username: string
  stats: {
    tweetsCount: number
    followingCount: number
    followersCount: number
    likesCount: number
  }
}

export function HomeTimeline({
  initialTweets,
  initialFeedType = 'for-you',
  userDisplayName,
  username,
  stats,
}: HomeTimelineProps) {
  const [tweets, setTweets] = React.useState<PostTweet[]>(initialTweets)
  const [liveStats, setLiveStats] = React.useState(stats)

  const handlePostCreated = (newTweet: PostTweet) => {
    setTweets((prev) => [newTweet, ...prev])
    setLiveStats((prev) => ({ ...prev, tweetsCount: prev.tweetsCount + 1 }))
  }

  const kpiCards = [
    {
      label: 'Your Posts',
      value: formatCount(liveStats.tweetsCount),
      badge: 'Live Feed',
      badgeBg: 'bg-[#c4ff83]',
      iconBg: 'bg-[#fae583]',
      icon: MessageSquare,
      href: `/@${username}`,
    },
    {
      label: 'Following',
      value: formatCount(liveStats.followingCount),
      badge: 'Graph Out',
      badgeBg: 'bg-[#c4ff83]',
      iconBg: 'bg-[#c4ff83]',
      icon: UserPlus,
      href: `/user/${username}?tab=following`,
    },
    {
      label: 'Followers',
      value: formatCount(liveStats.followersCount),
      badge: 'Graph In',
      badgeBg: 'bg-[#ffdb33]',
      iconBg: 'bg-[#ffd2d2]',
      icon: Users,
      href: `/user/${username}?tab=followers`,
    },
    {
      label: 'Total Likes',
      value: formatCount(liveStats.likesCount),
      badge: 'Engagement',
      badgeBg: 'bg-[#c4ff83]',
      iconBg: 'bg-[#ffdb33]',
      icon: Heart,
      href: `/user/${username}?tab=likes`,
    },
  ]

  return (
    <div className="space-y-6">
      {/* BrutAdmin Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold text-black tracking-tight">
            Social Dashboard
          </h1>
          <p className="text-sm text-neutral-600 mt-0.5">
            Hello {userDisplayName} — welcome back to Xwitter (@{username})
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link href="/explore">
              <Compass className="h-4 w-4" />
              <span>Explore</span>
            </Link>
          </Button>
          <Button variant="primary" size="sm" asChild>
            <Link href="/compose">
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>New Post</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* BrutAdmin 4-Card KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="relative bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] p-4 ba-press block overflow-hidden"
          >
            <div
              className={`absolute top-0 right-0 h-14 w-14 border-l-2 border-b-2 border-black ${card.iconBg} flex items-center justify-center`}
            >
              <card.icon className="h-6 w-6 text-black stroke-[2.2]" />
            </div>
            <p className="text-xs font-medium text-neutral-600 pr-14">{card.label}</p>
            <p className="font-head text-3xl font-bold text-black mt-1.5 tabular-nums">{card.value}</p>
            <span
              className={`mt-3 inline-flex items-center px-2 py-0.5 text-[11px] font-head font-bold border-2 border-black rounded ${card.badgeBg} text-black`}
            >
              {card.badge}
            </span>
          </Link>
        ))}
      </div>

      {/* Compose + Feed */}
      <div>
        <InlineCompose onPostCreated={handlePostCreated} />
        <Feed
          key={tweets.length > 0 ? tweets[0].id : 'empty'}
          initialTweets={tweets}
          feedType={initialFeedType}
          showDataStructureViz={true}
        />
      </div>
    </div>
  )
}

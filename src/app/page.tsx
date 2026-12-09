import { Metadata } from 'next'
import Link from 'next/link'
import { Zap, Layers, Search, BarChart2, ArrowRight } from 'lucide-react'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { MainLayout } from '@/components/layout/MainLayout'
import { HomeTimeline } from '@/components/feed/HomeTimeline'
import { getFeedAlgorithm } from '@/lib/feed-algorithm'
import { Button } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Home',
  description: 'Your Xwitter timeline',
}

export default async function HomePage() {
  const session = await auth()
  const userId = session?.user?.id

  if (!session || !userId) {
    return (
      <MainLayout showLeftSidebar={true} showRightSidebar={false}>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-head text-3xl sm:text-4xl font-bold text-black tracking-tight">
                Xwitter — NeoBrutalist Engine
              </h1>
              <p className="text-sm sm:text-base text-neutral-600 mt-1">
                A bold, inspectable social platform built directly on 6 classic computer science data structures.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="outline" asChild>
                <Link href="/auth/signin">Sign in</Link>
              </Button>
              <Button variant="primary" asChild>
                <Link href="/auth/signup">
                  <span>Create Account</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          {/* 4 Brutalist Feature Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                title: 'Skip Lists',
                stat: 'O(log n)',
                tag: 'Feed Ranking',
                bg: 'bg-[#ffdb33]',
                href: '/data-structures',
                icon: Layers,
              },
              {
                title: 'Inverted Index',
                stat: 'BM25',
                tag: 'Full-Text Search',
                bg: 'bg-[#c4ff83]',
                href: '/search?q=skip',
                icon: Search,
              },
              {
                title: 'Count-Min Sketch',
                stat: 'Sub-linear',
                tag: 'Live Trends',
                bg: 'bg-[#fae583]',
                href: '/analytics',
                icon: BarChart2,
              },
              {
                title: 'Social Graph BFS',
                stat: '2-Hop',
                tag: 'Who to Follow',
                bg: 'bg-[#ffd2d2]',
                href: '/explore',
                icon: Zap,
              },
            ].map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="relative bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] p-5 ba-press block overflow-hidden"
              >
                <div
                  className={`absolute top-0 right-0 h-14 w-14 border-l-2 border-b-2 border-black ${item.bg} flex items-center justify-center`}
                >
                  <item.icon className="h-6 w-6 text-black" />
                </div>
                <p className="text-xs font-medium text-neutral-600 pr-14">{item.title}</p>
                <p className="font-head text-2xl font-bold text-black mt-1.5">{item.stat}</p>
                <span className="mt-3 inline-block px-2 py-0.5 text-[11px] font-head font-bold border-2 border-black rounded bg-[#fffbe6]">
                  {item.tag}
                </span>
              </Link>
            ))}
          </div>

          <div className="bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-head text-xl font-bold text-black">
                Ready to jump in with the live demo account?
              </h2>
              <p className="text-sm text-neutral-600 mt-1">
                Sign in with <code className="px-1.5 py-0.5 bg-[#ffdb33] border border-black font-mono text-xs">demo@xwitter.dev</code> and{' '}
                <code className="px-1.5 py-0.5 bg-[#ffdb33] border border-black font-mono text-xs">password123</code>, or explore without signing in.
              </p>
            </div>
            <div className="flex gap-2.5 shrink-0">
              <Button variant="outline" asChild>
                <Link href="/explore">Browse Explore</Link>
              </Button>
              <Button variant="primary" asChild>
                <Link href="/auth/signin">Sign In Now</Link>
              </Button>
            </div>
          </div>
        </div>
      </MainLayout>
    )
  }

  const [tweets, tweetsCount, followingCount, followersCount, likesCount] = await Promise.all([
    getFeedAlgorithm().buildTimeline(userId, 'for-you', 25),
    prisma.tweet.count({ where: { authorId: userId } }),
    prisma.follow.count({ where: { followerId: userId } }),
    prisma.follow.count({ where: { followingId: userId } }),
    prisma.like.count({ where: { userId } }),
  ])

  return (
    <MainLayout>
      <HomeTimeline
        initialTweets={tweets}
        initialFeedType="for-you"
        userDisplayName={session.user.displayName || 'User'}
        username={session.user.username || 'user'}
        stats={{ tweetsCount, followingCount, followersCount, likesCount }}
      />
    </MainLayout>
  )
}

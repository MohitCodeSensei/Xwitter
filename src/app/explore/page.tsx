import { Metadata } from 'next'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { MainLayout } from '@/components/layout/MainLayout'
import { Feed } from '@/components/feed/Feed'
import { prisma } from '@/lib/prisma'
import { serializeTweet } from '@/lib/tweet-serializer'
import { Search } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Explore',
  description: 'Discover trending posts and topics on Xwitter',
}

async function getExploreTweets(currentUserId?: string) {
  const tweets = await prisma.tweet.findMany({
    where: { isReply: false },
    include: {
      author: {
        select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
      },
      likes: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
      retweets: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
      bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
      _count: { select: { likes: true, retweets: true, replies: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { viewCount: 'desc' }],
    take: 30,
  })

  return tweets.map(serializeTweet)
}

export default async function ExplorePage() {
  const session = await auth()
  const tweets = await getExploreTweets(session?.user?.id)

  return (
    <MainLayout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black">Explore</h1>
          <p className="text-sm font-medium text-black/70 mt-1">
            Discover trending posts and topics across Xwitter
          </p>
        </div>
        <Link
          href="/search"
          className="inline-flex items-center gap-2 px-4 py-2 border-2 border-black bg-[#ffdc58] shadow-[3px_3px_0_0_#000] text-sm font-head font-bold text-black hover:bg-[#ffd12e] transition-colors self-start"
        >
          <Search className="h-4 w-4 text-black" />
          <span>Full-text BM25 Search</span>
        </Link>
      </div>

      <Feed initialTweets={tweets} feedType="explore" showDataStructureViz={true} hideTabs={true} />
    </MainLayout>
  )
}

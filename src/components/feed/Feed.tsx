'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { Post, PostSkeleton, type PostTweet } from '@/components/post/Post'
import { Button } from '@/components/ui/Button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs'
import { Sparkles, Loader2 } from 'lucide-react'

interface FeedProps {
  initialTweets?: PostTweet[]
  feedType?:
    | 'following'
    | 'for-you'
    | 'list'
    | 'search'
    | 'profile'
    | 'profile-replies'
    | 'profile-media'
    | 'profile-likes'
    | 'bookmarks'
    | 'explore'
  onLoadMore?: () => Promise<void>
  hasMore?: boolean
  showDataStructureViz?: boolean
  hideTabs?: boolean
}

export function Feed({
  initialTweets = [],
  feedType = 'following',
  onLoadMore,
  hasMore: controlledHasMore,
  showDataStructureViz = true,
  hideTabs = false,
}: FeedProps) {
  const { data: session } = useSession()
  const [activeTab, setActiveTab] = React.useState<'for-you' | 'following'>(
    feedType === 'for-you' ? 'for-you' : 'following'
  )
  const [tweets, setTweets] = React.useState<PostTweet[]>(initialTweets)
  const [pendingNewTweets, setPendingNewTweets] = React.useState<PostTweet[]>([])
  const [loading, setLoading] = React.useState(false)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [nextCursor, setNextCursor] = React.useState<string | undefined>(undefined)

  const isSingleFeedMode =
    hideTabs ||
    feedType === 'profile' ||
    feedType === 'profile-replies' ||
    feedType === 'profile-media' ||
    feedType === 'profile-likes' ||
    feedType === 'bookmarks' ||
    feedType === 'explore' ||
    feedType === 'search' ||
    feedType === 'list'

  const supportsLivePoll = !isSingleFeedMode || feedType === 'explore'

  React.useEffect(() => {
    if (!supportsLivePoll) return
    const queryType = isSingleFeedMode ? feedType : activeTab
    const interval = setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const res = await fetch(`/api/tweets?type=${encodeURIComponent(queryType)}&limit=25`, {
          cache: 'no-store',
        })
        if (!res.ok) return
        const data = await res.json()
        const freshList: PostTweet[] = data.tweets || []
        if (freshList.length === 0) return

        setTweets((current) => {
          const existingIds = new Set(current.map((t) => t.id))
          const newItems = freshList.filter((t) => !existingIds.has(t.id))
          if (newItems.length === 0) return current
          if (window.scrollY < 160) {
            return [...newItems, ...current]
          }
          setPendingNewTweets(newItems)
          return current
        })
      } catch {
        // ignore transient polling error
      }
    }, 6000)

    return () => clearInterval(interval)
  }, [supportsLivePoll, isSingleFeedMode, feedType, activeTab])

  const revealPendingTweets = () => {
    if (pendingNewTweets.length === 0) return
    setTweets((prev) => {
      const existingIds = new Set(prev.map((t) => t.id))
      const fresh = pendingNewTweets.filter((t) => !existingIds.has(t.id))
      return [...fresh, ...prev]
    })
    setPendingNewTweets([])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const fetchFeedTab = async (tab: 'for-you' | 'following') => {
    setLoading(true)
    try {
      const res = await fetch(`/api/tweets?type=${tab}&limit=25`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setTweets(data.tweets || [])
        setNextCursor(data.nextCursor)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleTabChange = (val: string) => {
    const tab = val === 'for-you' ? 'for-you' : 'following'
    setActiveTab(tab)
    fetchFeedTab(tab)
  }

  const handleLoadMore = async () => {
    if (onLoadMore) {
      await onLoadMore()
      return
    }
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      const queryType = isSingleFeedMode ? feedType : activeTab
      const res = await fetch(
        `/api/tweets?type=${encodeURIComponent(queryType)}&cursor=${encodeURIComponent(nextCursor)}&limit=20`
      )
      if (res.ok) {
        const data = await res.json()
        setTweets((prev) => {
          const existing = new Set(prev.map((t) => t.id))
          const fresh = (data.tweets || []).filter((t: PostTweet) => !existing.has(t.id))
          return [...prev, ...fresh]
        })
        setNextCursor(data.nextCursor)
      }
    } finally {
      setLoadingMore(false)
    }
  }

  const handleDeleteTweet = async (tweetId: string) => {
    const res = await fetch(`/api/tweets/${tweetId}`, { method: 'DELETE' })
    if (res.ok) {
      setTweets((prev) => prev.filter((t) => t.id !== tweetId))
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
    }
  }

  const canLoadMore = controlledHasMore !== undefined ? controlledHasMore : Boolean(nextCursor)

  if (isSingleFeedMode) {
    return (
      <div className="space-y-4">
        {pendingNewTweets.length > 0 && (
          <button
            type="button"
            onClick={revealPendingTweets}
            className="w-full py-2.5 px-4 bg-[#ffdb33] border-2 border-black shadow-[3px_3px_0_0_#000] font-head font-bold text-sm text-black hover:bg-[#ffd12e] cursor-pointer"
          >
            Show {pendingNewTweets.length} new {pendingNewTweets.length === 1 ? 'post' : 'posts'}
          </button>
        )}
        <FeedList
          tweets={tweets}
          loading={loading}
          loadingMore={loadingMore}
          hasMore={canLoadMore}
          onLoadMore={handleLoadMore}
          onDelete={handleDeleteTweet}
          showDataStructureViz={showDataStructureViz}
          currentUserId={session?.user?.id || ''}
          hasSession={!!session}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {pendingNewTweets.length > 0 && (
        <button
          type="button"
          onClick={revealPendingTweets}
          className="w-full py-2.5 px-4 bg-[#ffdb33] border-2 border-black shadow-[3px_3px_0_0_#000] font-head font-bold text-sm text-black hover:bg-[#ffd12e] cursor-pointer"
        >
          Show {pendingNewTweets.length} new {pendingNewTweets.length === 1 ? 'post' : 'posts'}
        </button>
      )}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-grid">
          <TabsTrigger value="for-you" className="gap-1.5 px-5 py-2">
            <Sparkles className="h-3.5 w-3.5" />
            <span>For You</span>
          </TabsTrigger>
          <TabsTrigger value="following" className="px-5 py-2">
            Following
          </TabsTrigger>
        </TabsList>

        <TabsContent value="for-you" className="mt-4 space-y-4">
          <FeedList
            tweets={tweets}
            loading={loading}
            loadingMore={loadingMore}
            hasMore={canLoadMore}
            onLoadMore={handleLoadMore}
            onDelete={handleDeleteTweet}
            showDataStructureViz={showDataStructureViz}
            currentUserId={session?.user?.id || ''}
            hasSession={!!session}
          />
        </TabsContent>

        <TabsContent value="following" className="mt-4 space-y-4">
          <FeedList
            tweets={tweets}
            loading={loading}
            loadingMore={loadingMore}
            hasMore={canLoadMore}
            onLoadMore={handleLoadMore}
            onDelete={handleDeleteTweet}
            showDataStructureViz={showDataStructureViz}
            currentUserId={session?.user?.id || ''}
            hasSession={!!session}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function FeedList({
  tweets,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  onDelete,
  showDataStructureViz,
  currentUserId,
  hasSession,
}: {
  tweets: PostTweet[]
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  onLoadMore: () => Promise<void>
  onDelete: (id: string) => Promise<void>
  showDataStructureViz: boolean
  currentUserId: string
  hasSession: boolean
}) {
  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <PostSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (tweets.length === 0) {
    return (
      <div className="bg-white border-2 border-dashed border-black p-10 text-center shadow-[4px_4px_0_0_#0a0a0a]">
        <p className="font-head font-bold text-base text-black mb-1">No posts to show yet</p>
        <p className="text-sm text-neutral-600 mb-4">
          Follow people from &ldquo;Who to Follow&rdquo; or create your first post.
        </p>
        {hasSession && (
          <Button variant="primary" asChild>
            <Link href="/compose">
              <Sparkles className="h-4 w-4" />
              <span>Create Post</span>
            </Link>
          </Button>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="space-y-4">
        {tweets.map((tweet, index) => (
          <Post
            key={tweet.id}
            tweet={tweet}
            currentUserId={currentUserId}
            showDataStructureViz={showDataStructureViz && index < 5}
            onDelete={onDelete}
          />
        ))}
      </div>

      {hasMore ? (
        <div className="py-4 text-center">
          <Button variant="outline" onClick={onLoadMore} disabled={loadingMore}>
            {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loadingMore ? 'Loading...' : 'Load more'}</span>
          </Button>
        </div>
      ) : (
        <div className="py-4 text-center text-xs font-head font-bold uppercase tracking-wider text-neutral-500">
          End of timeline
        </div>
      )}
    </>
  )
}

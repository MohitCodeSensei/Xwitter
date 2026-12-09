'use client'

import * as React from 'react'
import { useSession } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Post, PostSkeleton, type PostTweet } from '@/components/post/Post'
import { Input } from '@/components/ui/Input'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { Bookmark, Search } from 'lucide-react'
import Link from 'next/link'

export default function BookmarksPage() {
  const { data: session, status } = useSession()
  const { toast } = useToast()
  const [bookmarks, setBookmarks] = React.useState<PostTweet[]>([])
  const [filter, setFilter] = React.useState('')
  const [loading, setLoading] = React.useState(true)

  const loadBookmarks = React.useCallback(async () => {
    if (status !== 'authenticated') return
    try {
      const res = await fetch('/api/tweets?type=bookmarks&limit=50', { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setBookmarks(data.tweets || [])
      }
    } finally {
      setLoading(false)
    }
  }, [status])

  React.useEffect(() => {
    loadBookmarks()
  }, [loadBookmarks])

  const handleToggleBookmark = async (tweetId: string) => {
    const res = await fetch(`/api/tweets/${tweetId}/bookmark`, { method: 'POST' })
    if (res.ok) {
      const data = await res.json()
      if (!data.bookmarked) {
        setBookmarks((prev) => prev.filter((b) => b.id !== tweetId))
        toast('Removed from Bookmarks', 'info')
      }
    }
  }

  const filtered = filter.trim()
    ? bookmarks.filter(
        (b) =>
          b.content.toLowerCase().includes(filter.toLowerCase()) ||
          b.authorUsername.toLowerCase().includes(filter.toLowerCase()) ||
          b.authorDisplayName.toLowerCase().includes(filter.toLowerCase())
      )
    : bookmarks

  return (
    <MainLayout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center border-2 border-black bg-[#ffdb33] shadow-[2px_2px_0_0_#000]">
              <Bookmark className="h-5 w-5 text-black" />
            </span>
            Bookmarks
          </h1>
          <p className="text-sm font-medium text-black/70 mt-1">Your saved posts ({bookmarks.length})</p>
        </div>
        <div className="w-full sm:w-64">
          <Input
            placeholder="Filter saved posts..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <PostSkeleton key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <Bookmark className="h-10 w-10 text-black/40 mx-auto mb-3" />
            <p className="font-head font-bold text-black">
              {bookmarks.length === 0 ? 'No saved posts yet' : 'No matching bookmarks'}
            </p>
            <p className="text-sm font-medium text-black/70 mt-1 mb-4">
              Click the bookmark icon on any post to save it here for quick reading.
            </p>
            <Button variant="primary" asChild>
              <Link href="/explore">Browse Explore</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((tweet) => (
            <Post
              key={tweet.id}
              tweet={tweet}
              currentUserId={session?.user?.id || ''}
              onBookmark={handleToggleBookmark}
            />
          ))}
        </div>
      )}
    </MainLayout>
  )
}

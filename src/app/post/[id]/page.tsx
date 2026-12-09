'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Post, PostSkeleton, type PostTweet } from '@/components/post/Post'
import { Compose } from '@/components/post/Compose'
import { Card, CardContent } from '@/components/ui/Card'
import { ArrowLeft } from 'lucide-react'

export default function PostDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const [tweet, setTweet] = React.useState<PostTweet | null>(null)
  const [replies, setReplies] = React.useState<PostTweet[]>([])
  const [loading, setLoading] = React.useState(true)

  const loadPost = React.useCallback(async () => {
    if (!params?.id) return
    try {
      const res = await fetch(`/api/tweets/${params.id}`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setTweet(data.tweet)
        setReplies(data.replies || [])
      }
    } finally {
      setLoading(false)
    }
  }, [params?.id])

  React.useEffect(() => {
    loadPost()
  }, [loadPost])

  return (
    <MainLayout>
      <div className="mb-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border-2 border-black shadow-[2px_2px_0_0_#000] text-sm font-bold text-black hover:bg-[#fae583] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
      </div>

      {loading ? (
        <PostSkeleton />
      ) : !tweet ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-head text-black font-bold">Post not found</p>
            <Link href="/" className="text-sm font-bold text-black underline mt-2 inline-block">
              Return Home
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <Post
            tweet={tweet}
            currentUserId={session?.user?.id || ''}
            showDataStructureViz={true}
            onReplyCreated={(reply) => setReplies((prev) => [...prev, reply])}
            onDelete={async (id) => {
              const res = await fetch(`/api/tweets/${id}`, { method: 'DELETE' })
              if (res.ok) router.push('/')
            }}
          />

          {session && (
            <Compose
              replyTo={{
                id: tweet.id,
                username: tweet.authorUsername,
                displayName: tweet.authorDisplayName,
              }}
              onSuccess={(newReply) => {
                setReplies((prev) => [...prev, newReply])
                setTweet((prev) => (prev ? { ...prev, replyCount: prev.replyCount + 1 } : prev))
              }}
            />
          )}

          <div className="space-y-3 pt-2">
            <h2 className="font-head text-xs font-bold text-black uppercase tracking-wider px-1">
              Replies ({replies.length})
            </h2>
            {replies.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm font-medium text-black/70">
                  No replies yet. Be the first to respond!
                </CardContent>
              </Card>
            ) : (
              replies.map((reply) => (
                <Post
                  key={reply.id}
                  tweet={reply}
                  currentUserId={session?.user?.id || ''}
                  onDelete={async (id) => {
                    const res = await fetch(`/api/tweets/${id}`, { method: 'DELETE' })
                    if (res.ok) setReplies((prev) => prev.filter((r) => r.id !== id))
                  }}
                />
              ))
            )}
          </div>
        </div>
      )}
    </MainLayout>
  )
}

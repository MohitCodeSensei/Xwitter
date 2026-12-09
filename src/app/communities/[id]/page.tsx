'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Post, type PostTweet } from '@/components/post/Post'
import { useToast } from '@/components/ui/Toast'
import { ArrowLeft, Users, Lock } from 'lucide-react'

interface CommunityDetail {
  id: string
  name: string
  description: string
  category: string
  isPrivate: boolean
  memberCount: number
  isMember: boolean
  creator: { username: string; displayName: string }
  members: Array<{ id: string; username: string; displayName: string; role: string }>
}

export default function CommunityDetailPage() {
  const params = useParams<{ id: string }>()
  const { data: session } = useSession()
  const { toast } = useToast()
  const [community, setCommunity] = React.useState<CommunityDetail | null>(null)
  const [tweets, setTweets] = React.useState<PostTweet[]>([])
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    if (!params?.id) return
    try {
      const res = await fetch(`/api/communities/${params.id}`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setCommunity(data.community)
        setTweets(data.tweets || [])
      }
    } finally {
      setLoading(false)
    }
  }, [params?.id])

  React.useEffect(() => {
    load()
  }, [load])

  const handleToggleJoin = async () => {
    if (!community) return
    const res = await fetch(`/api/communities/${community.id}`, { method: 'POST' })
    if (res.ok) {
      const data = await res.json()
      toast(data.isMember ? `Joined ${community.name}` : `Left ${community.name}`, 'success')
      load()
    }
  }

  return (
    <MainLayout>
      <div className="mb-4">
        <Link href="/communities" className="inline-flex items-center gap-1.5 text-sm font-bold text-black hover:underline">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Communities</span>
        </Link>
      </div>

      {loading ? (
        <div className="h-44 bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] animate-pulse" />
      ) : !community ? (
        <Card>
          <CardContent className="p-8 text-center font-medium text-black/70">Community not found.</CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-2xl">{community.name}</CardTitle>
                  {community.isPrivate && <Lock className="h-4 w-4 text-black/70" />}
                </div>
                <p className="text-sm font-medium text-black/80">{community.description}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Badge variant="secondary">{community.category}</Badge>
                  <span className="text-xs font-mono font-bold text-black flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {community.memberCount} members
                  </span>
                  <span className="text-xs font-mono font-bold text-black/60">Created by @{community.creator.username}</span>
                </div>
              </div>
              <Button variant={community.isMember ? 'secondary' : 'primary'} onClick={handleToggleJoin}>
                {community.isMember ? 'Joined' : 'Join'}
              </Button>
            </CardHeader>
          </Card>

          <div className="space-y-4">
            <h2 className="font-head text-lg font-bold text-black">Member Posts</h2>
            {tweets.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm font-medium text-black/70">
                  No posts from community members yet.
                </CardContent>
              </Card>
            ) : (
              tweets.map((tweet) => (
                <Post key={tweet.id} tweet={tweet} currentUserId={session?.user?.id || ''} />
              ))
            )}
          </div>
        </div>
      )}
    </MainLayout>
  )
}

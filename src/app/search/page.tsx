'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Post, PostSkeleton, type PostTweet } from '@/components/post/Post'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs'
import { Search, Hash, Users, Shield, MessageSquare, ArrowUpRight } from 'lucide-react'

interface SearchTweet extends PostTweet {
  bm25Score?: number
  matchedTerms?: string[]
}

interface SearchUser {
  id: string
  username: string
  displayName: string
  bio: string | null
  avatarUrl: string | null
  isVerified: boolean
  followersCount: number
  isFollowing: boolean
}

function SearchContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: session } = useSession()
  const qParam = searchParams.get('q') || ''
  const fParam = searchParams.get('f') || 'top'

  const [queryInput, setQueryInput] = React.useState(qParam)
  const [activeTab, setActiveTab] = React.useState(
    fParam === 'people' ? 'people' : fParam === 'hashtags' ? 'hashtags' : 'posts'
  )
  const [tweets, setTweets] = React.useState<SearchTweet[]>([])
  const [users, setUsers] = React.useState<SearchUser[]>([])
  const [hashtags, setHashtags] = React.useState<Array<{ id: string; tag: string; tweetCount: number }>>([])
  const [indexStats, setIndexStats] = React.useState<{ totalTerms: number; totalDocs: number } | null>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let active = true
    fetch(`/api/search?q=${encodeURIComponent(qParam)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        setQueryInput(qParam)
        setTweets(data.tweets || [])
        setUsers(data.users || [])
        setHashtags(data.hashtags || [])
        setIndexStats(data.indexStats || null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [qParam])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(`/search?q=${encodeURIComponent(queryInput.trim())}`)
  }

  return (
    <MainLayout>
      <div className="mb-6 space-y-4">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black">Search</h1>
          <p className="text-sm font-medium text-black/70 mt-1">
            Full-text search ranked with Inverted Index + BM25 scoring
            {indexStats && ` (${indexStats.totalDocs} docs · ${indexStats.totalTerms} indexed terms)`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search posts, #hashtags, or @people..."
            leftIcon={<Search className="h-4 w-4" />}
          />
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="posts">Posts ({tweets.length})</TabsTrigger>
          <TabsTrigger value="people">People ({users.length})</TabsTrigger>
          <TabsTrigger value="hashtags">Hashtags ({hashtags.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="posts" className="mt-4 space-y-4">
          {!loading && users.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-head text-xs font-bold uppercase tracking-wider text-black">
                  Matching Profiles ({users.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('people')}
                  className="text-xs font-head font-bold underline cursor-pointer"
                >
                  See all people
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {users.slice(0, 4).map((u) => (
                  <Card key={u.id} className="bg-[#fffbe6]">
                    <CardContent className="p-3.5 flex items-center justify-between gap-3">
                      <Link href={`/@${u.username}`} className="flex items-center gap-3 min-w-0 flex-1 group">
                        <Avatar className="h-10 w-10 border-2 border-black shrink-0">
                          <AvatarImage src={u.avatarUrl || ''} alt={u.displayName} />
                          <AvatarFallback className="bg-[#ffdb33] text-black font-bold">
                            {u.displayName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 font-head font-bold text-sm text-black group-hover:underline truncate">
                            <span className="truncate">{u.displayName}</span>
                            {u.isVerified && <Shield className="h-3.5 w-3.5 text-black shrink-0" />}
                          </div>
                          <p className="text-xs font-mono font-bold text-black/60 truncate">@{u.username}</p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button variant="primary" size="sm" className="h-8 px-2.5 text-xs" asChild>
                          <Link href={`/messages?to=${encodeURIComponent(u.username)}`}>
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>Message</span>
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <PostSkeleton />
              <PostSkeleton />
            </div>
          ) : tweets.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm font-medium text-black/70">
                {qParam ? `No posts matched "${qParam}".` : 'Enter a query above to search posts with BM25.'}
              </CardContent>
            </Card>
          ) : (
            tweets.map((tweet) => (
              <div key={tweet.id} className="space-y-1.5">
                {typeof tweet.bm25Score === 'number' && (
                  <div className="flex items-center gap-2 px-1 text-xs">
                    <Badge variant="info">BM25: {tweet.bm25Score.toFixed(3)}</Badge>
                    {tweet.matchedTerms?.map((term, idx) => (
                      <Badge key={`${term}-${idx}`} variant="secondary">
                        {term}
                      </Badge>
                    ))}
                  </div>
                )}
                <Post tweet={tweet} currentUserId={session?.user?.id || ''} />
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="people" className="mt-4 space-y-3">
          {users.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm font-medium text-black/70">No matching users.</CardContent>
            </Card>
          ) : (
            users.map((u) => (
              <Card key={u.id}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <Link href={`/@${u.username}`} className="flex items-start gap-3 group flex-1 min-w-0">
                      <Avatar className="h-11 w-11 border-2 border-black shrink-0">
                        <AvatarImage src={u.avatarUrl || ''} alt={u.displayName} />
                        <AvatarFallback className="bg-[#ffdb33] text-black font-bold">
                          {u.displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-head font-bold text-black group-hover:underline">
                            {u.displayName}
                          </span>
                          {u.isVerified && <Shield className="h-3.5 w-3.5 text-black" />}
                        </div>
                        <p className="text-xs font-mono font-bold text-black/60">@{u.username}</p>
                        {u.bio && <p className="text-sm font-medium text-black/80 mt-1">{u.bio}</p>}
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline">
                        <Users className="h-3 w-3 mr-1" />
                        {u.followersCount}
                      </Badge>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/@${u.username}`}>
                          <span>Profile</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      <Button variant="primary" size="sm" asChild>
                        <Link href={`/messages?to=${encodeURIComponent(u.username)}`}>
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>Message</span>
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="hashtags" className="mt-4 space-y-2.5">
          {hashtags.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm font-medium text-black/70">No matching hashtags.</CardContent>
            </Card>
          ) : (
            hashtags.map((h) => (
              <Link key={h.id} href={`/search?q=${encodeURIComponent('#' + h.tag)}`} className="block">
                <Card className="hover:bg-[#fae583] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-2 font-head font-bold text-black">
                      <Hash className="h-4 w-4 text-black" />
                      <span>#{h.tag}</span>
                    </div>
                    <Badge variant="secondary">{h.tweetCount} posts</Badge>
                  </CardContent>
                </Card>
              </Link>
            ))
          )}
        </TabsContent>
      </Tabs>
    </MainLayout>
  )
}

export default function SearchPage() {
  return (
    <React.Suspense
      fallback={
        <MainLayout>
          <div className="space-y-4">
            <PostSkeleton />
          </div>
        </MainLayout>
      }
    >
      <SearchContent />
    </React.Suspense>
  )
}

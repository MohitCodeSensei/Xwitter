'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs'
import { Feed } from '@/components/feed/Feed'
import { type PostTweet } from '@/components/post/Post'
import { useToast } from '@/components/ui/Toast'
import { Shield, UserPlus, UserMinus, Settings, MapPin, Link2, MessageSquare } from 'lucide-react'
import { formatCount } from '@/lib/utils'

interface UserSummary {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  isVerified: boolean
  bio: string | null
}

interface ProfileClientProps {
  user: {
    id: string
    username: string
    displayName: string
    bio: string | null
    avatarUrl: string | null
    location: string | null
    website: string | null
    joinedAt: string
    isVerified: boolean
    tweetsCount: number
    followingCount: number
    followersCount: number
    likesCount: number
    listsCount: number
  }
  initialIsFollowing: boolean
  isFollowedBy: boolean
  isOwnProfile: boolean
  initialTab: string
  tweets: PostTweet[]
  replies: PostTweet[]
  media: PostTweet[]
  likes: PostTweet[]
  followersList: UserSummary[]
  followingList: UserSummary[]
}

export function ProfileClient({
  user,
  initialIsFollowing,
  isFollowedBy,
  isOwnProfile,
  initialTab,
  tweets,
  replies,
  media,
  likes,
  followersList,
  followingList,
}: ProfileClientProps) {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()

  const validTabs = ['tweets', 'replies', 'media', 'likes', 'following', 'followers']
  const [activeTab, setActiveTab] = React.useState(validTabs.includes(initialTab) ? initialTab : 'tweets')
  const [isFollowing, setIsFollowing] = React.useState(initialIsFollowing)
  const [followersCount, setFollowersCount] = React.useState(user.followersCount)
  const [followBusy, setFollowBusy] = React.useState(false)

  const handleFollowToggle = async () => {
    if (!session) {
      router.push('/auth/signin')
      return
    }
    setFollowBusy(true)
    const next = !isFollowing
    setIsFollowing(next)
    setFollowersCount((c) => Math.max(0, c + (next ? 1 : -1)))
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(user.username)}/follow`, {
        method: next ? 'POST' : 'DELETE',
      })
      if (!res.ok) throw new Error('Failed')
      toast(next ? `Following @${user.username}` : `Unfollowed @${user.username}`, 'success')
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
    } catch {
      setIsFollowing(!next)
      setFollowersCount((c) => Math.max(0, c + (next ? -1 : 1)))
      toast('Could not update follow status', 'error')
    } finally {
      setFollowBusy(false)
    }
  }

  const handleMessage = async () => {
    if (!session) {
      router.push('/auth/signin')
      return
    }
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipientUsername: user.username }),
    })
    if (res.ok) {
      const data = await res.json()
      router.push(`/messages/${data.conversationId}`)
    }
  }

  const handleCopyInviteLink = async () => {
    const inviteUrl = `${window.location.origin}/messages?add=${encodeURIComponent(user.username)}`
    try {
      await navigator.clipboard.writeText(inviteUrl)
      toast(`Invite link copied: /messages?add=${user.username}`, 'success')
    } catch {
      toast(inviteUrl, 'info')
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <Card className="overflow-hidden">
        <div className="h-32 bg-[#ffdb33] border-b-2 border-black" />

        <CardContent className="pt-0 pb-6 px-6 -mt-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <Avatar className="h-28 w-28 border-2 border-black shadow-[4px_4px_0_0_#000]">
              <AvatarImage src={user.avatarUrl || ''} alt={user.displayName} />
              <AvatarFallback className="text-3xl">
                {user.displayName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={handleCopyInviteLink} title="Copy direct invite link">
                <Link2 className="h-4 w-4" />
                <span>Copy Add Link</span>
              </Button>
              {isOwnProfile ? (
                <Button variant="outline" size="default" asChild>
                  <Link href="/settings">
                    <Settings className="h-4 w-4" />
                    <span>Edit Profile</span>
                  </Link>
                </Button>
              ) : (
                <>
                  <Button variant="outline" size="default" onClick={handleMessage}>
                    <MessageSquare className="h-4 w-4" />
                    <span>Message</span>
                  </Button>
                  <Button
                    variant={isFollowing ? 'secondary' : 'primary'}
                    size="default"
                    disabled={followBusy}
                    onClick={handleFollowToggle}
                  >
                    {isFollowing ? (
                      <>
                        <UserMinus className="h-4 w-4" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        <span>Follow</span>
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-head text-2xl font-bold text-black">{user.displayName}</h1>
              {user.isVerified && (
                <Badge variant="verified" className="gap-1">
                  <Shield className="h-3 w-3" />
                  <span>Verified</span>
                </Badge>
              )}
              {isFollowedBy && <Badge variant="secondary">Follows you</Badge>}
            </div>
            <p className="text-sm font-mono font-bold text-black/60">@{user.username}</p>

            {user.bio && <p className="mt-3 text-sm font-medium text-black/85 leading-relaxed">{user.bio}</p>}

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-black/70">
              {user.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{user.location}</span>
                </span>
              )}
              {user.website && (
                <a
                  href={user.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 font-bold text-black underline"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>{user.website.replace(/^https?:\/\//, '')}</span>
                </a>
              )}
              <span>
                Joined{' '}
                {new Date(user.joinedAt).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>

          {/* Interactive Stats */}
          <div className="mt-5 pt-4 border-t-2 border-black flex flex-wrap gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('tweets')}
              className="text-left hover:underline transition-colors cursor-pointer"
            >
              <span className="font-head font-bold text-black tabular-nums">{formatCount(user.tweetsCount)}</span>{' '}
              <span className="text-sm font-medium text-black/70">Posts</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('following')}
              className="text-left hover:underline transition-colors cursor-pointer"
            >
              <span className="font-head font-bold text-black tabular-nums">{formatCount(user.followingCount)}</span>{' '}
              <span className="text-sm font-medium text-black/70">Following</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('followers')}
              className="text-left hover:underline transition-colors cursor-pointer"
            >
              <span className="font-head font-bold text-black tabular-nums">{formatCount(followersCount)}</span>{' '}
              <span className="text-sm font-medium text-black/70">Followers</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('likes')}
              className="text-left hover:underline transition-colors cursor-pointer"
            >
              <span className="font-head font-bold text-black tabular-nums">{formatCount(user.likesCount)}</span>{' '}
              <span className="text-sm font-medium text-black/70">Likes</span>
            </button>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="tweets">Posts ({tweets.length})</TabsTrigger>
          <TabsTrigger value="replies">Replies ({replies.length})</TabsTrigger>
          <TabsTrigger value="media">Media ({media.length})</TabsTrigger>
          <TabsTrigger value="likes">Likes ({likes.length})</TabsTrigger>
          <TabsTrigger value="following">Following ({followingList.length})</TabsTrigger>
          <TabsTrigger value="followers">Followers ({followersList.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tweets" className="mt-4">
          <Feed initialTweets={tweets} feedType="profile" showDataStructureViz={false} hideTabs />
        </TabsContent>
        <TabsContent value="replies" className="mt-4">
          <Feed initialTweets={replies} feedType="profile-replies" showDataStructureViz={false} hideTabs />
        </TabsContent>
        <TabsContent value="media" className="mt-4">
          <Feed initialTweets={media} feedType="profile-media" showDataStructureViz={false} hideTabs />
        </TabsContent>
        <TabsContent value="likes" className="mt-4">
          <Feed initialTweets={likes} feedType="profile-likes" showDataStructureViz={false} hideTabs />
        </TabsContent>
        <TabsContent value="following" className="mt-4">
          <UserList users={followingList} emptyText="Not following anyone yet." />
        </TabsContent>
        <TabsContent value="followers" className="mt-4">
          <UserList users={followersList} emptyText="No followers yet." />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function UserList({ users, emptyText }: { users: UserSummary[]; emptyText: string }) {
  if (users.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm font-medium text-black/70">{emptyText}</CardContent>
      </Card>
    )
  }
  return (
    <div className="space-y-3">
      {users.map((u) => (
        <Card key={u.id}>
          <CardContent className="p-4">
            <Link href={`/@${u.username}`} className="flex items-start gap-3 group">
              <Avatar className="h-11 w-11 border-2 border-black">
                <AvatarImage src={u.avatarUrl || ''} alt={u.displayName} />
                <AvatarFallback className="bg-[#ffdb33] text-black font-bold">
                  {u.displayName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-head font-bold text-black group-hover:underline">{u.displayName}</span>
                  {u.isVerified && <Shield className="h-3.5 w-3.5 text-black" />}
                </div>
                <p className="text-xs font-mono font-bold text-black/60">@{u.username}</p>
                {u.bio && <p className="text-sm font-medium text-black/80 mt-1 line-clamp-2">{u.bio}</p>}
              </div>
            </Link>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

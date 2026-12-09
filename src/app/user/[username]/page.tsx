import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { auth } from '@/lib/auth'
import { MainLayout } from '@/components/layout/MainLayout'
import { ProfileClient } from '@/components/profile/ProfileClient'
import { prisma } from '@/lib/prisma'
import { serializeTweet } from '@/lib/tweet-serializer'

interface ProfilePageProps {
  params: Promise<{ username: string }>
  searchParams: Promise<{ tab?: string }>
}

async function getUserProfile(rawUsername: string, currentUserId?: string) {
  const username = decodeURIComponent(rawUsername).replace(/^@/, '').toLowerCase()
  const user = await prisma.user.findUnique({
    where: { username },
    include: {
      _count: {
        select: { followers: true, following: true, tweets: true, likes: true, lists: true },
      },
      followers: {
        include: {
          follower: {
            select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true, bio: true },
          },
        },
        take: 50,
      },
      following: {
        include: {
          following: {
            select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true, bio: true },
          },
        },
        take: 50,
      },
    },
  })

  if (!user) return null

  let isFollowing = false
  let isFollowedBy = false

  if (currentUserId && currentUserId !== user.id) {
    const [follow, followedBy] = await Promise.all([
      prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: currentUserId, followingId: user.id } },
      }),
      prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: user.id, followingId: currentUserId } },
      }),
    ])
    isFollowing = !!follow
    isFollowedBy = !!followedBy
  }

  return { user, isFollowing, isFollowedBy }
}

async function getUserTweets(
  userId: string,
  type: 'tweets' | 'replies' | 'media' | 'likes',
  currentUserId?: string
) {
  if (type === 'likes') {
    const likes = await prisma.like.findMany({
      where: { userId },
      include: {
        tweet: {
          include: {
            author: { select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true } },
            likes: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
            retweets: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
            bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
            _count: { select: { likes: true, retweets: true, replies: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    })
    return likes.map((l) => serializeTweet(l.tweet))
  }

  const where: any = { authorId: userId }
  if (type === 'replies') where.isReply = true
  else if (type === 'media') where.mediaUrls = { not: '[]' }
  else where.isReply = false

  const tweets = await prisma.tweet.findMany({
    where,
    include: {
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true } },
      likes: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
      retweets: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
      bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
      _count: { select: { likes: true, retweets: true, replies: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 25,
  })

  return tweets.map(serializeTweet)
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { username } = await params
  const clean = decodeURIComponent(username).replace(/^@/, '')
  return {
    title: `@${clean}`,
    description: `Profile of @${clean} on Xwitter`,
  }
}

export default async function ProfilePage({ params, searchParams }: ProfilePageProps) {
  const { username } = await params
  const { tab = 'tweets' } = await searchParams
  const session = await auth()
  const currentUserId = session?.user?.id

  const profile = await getUserProfile(username, currentUserId)
  if (!profile) notFound()

  const { user, isFollowing, isFollowedBy } = profile
  const isOwnProfile = currentUserId === user.id

  const [tweets, replies, media, likes] = await Promise.all([
    getUserTweets(user.id, 'tweets', currentUserId),
    getUserTweets(user.id, 'replies', currentUserId),
    getUserTweets(user.id, 'media', currentUserId),
    getUserTweets(user.id, 'likes', currentUserId),
  ])

  return (
    <MainLayout showLeftSidebar={true} showRightSidebar={true}>
      <ProfileClient
        user={{
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          bio: user.bio,
          avatarUrl: user.avatarUrl,
          location: user.location,
          website: user.website,
          joinedAt: user.joinedAt.toISOString(),
          isVerified: user.isVerified,
          tweetsCount: user._count.tweets,
          followingCount: user._count.following,
          followersCount: user._count.followers,
          likesCount: user._count.likes,
          listsCount: user._count.lists,
        }}
        initialIsFollowing={isFollowing}
        isFollowedBy={isFollowedBy}
        isOwnProfile={isOwnProfile}
        initialTab={tab}
        tweets={tweets}
        replies={replies}
        media={media}
        likes={likes}
        followersList={user.followers.map((f) => f.follower)}
        followingList={user.following.map((f) => f.following)}
      />
    </MainLayout>
  )
}

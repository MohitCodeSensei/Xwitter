import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { auth } from '@/lib/auth'
import { MainLayout } from '@/components/layout/MainLayout'
import { ProfileClient } from '@/components/profile/ProfileClient'
import { prisma } from '@/lib/prisma'
import { serializeTweet } from '@/lib/tweet-serializer'
import { toCompactAvatarUrl } from '@/lib/avatar'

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

async function getUserActivity(userId: string, currentUserId?: string) {
  const [authoredRaw, likesRaw] = await Promise.all([
    prisma.tweet.findMany({
      where: { authorId: userId },
      include: {
        author: { select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true } },
        likes: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
        retweets: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
        bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
        _count: { select: { likes: true, retweets: true, replies: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    prisma.like.findMany({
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
    }),
  ])

  const serializedAuthored = authoredRaw.map(serializeTweet)
  return {
    tweets: serializedAuthored.filter((t) => !t.isReply).slice(0, 25),
    replies: serializedAuthored.filter((t) => t.isReply).slice(0, 25),
    media: serializedAuthored.filter((t) => t.mediaUrls.length > 0).slice(0, 25),
    likes: likesRaw.map((l) => serializeTweet(l.tweet)),
  }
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

  const { tweets, replies, media, likes } = await getUserActivity(user.id, currentUserId)

  return (
    <MainLayout showLeftSidebar={true} showRightSidebar={true}>
      <ProfileClient
        user={{
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          bio: user.bio,
          avatarUrl: toCompactAvatarUrl(user.id, user.avatarUrl),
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
        followersList={user.followers.map((f) => ({
          ...f.follower,
          avatarUrl: toCompactAvatarUrl(f.follower.id, f.follower.avatarUrl),
        }))}
        followingList={user.following.map((f) => ({
          ...f.following,
          avatarUrl: toCompactAvatarUrl(f.following.id, f.following.avatarUrl),
        }))}
      />
    </MainLayout>
  )
}

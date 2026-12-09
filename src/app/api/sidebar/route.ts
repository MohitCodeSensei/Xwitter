import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { SocialGraph } from '@/lib/data-structures'
import { getTotalUnreadMessages } from '@/lib/unread-messages'
import { toCompactAvatarUrl } from '@/lib/avatar'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    const mode = new URL(request.url).searchParams.get('mode')

    if (mode === 'counts') {
      if (!userId) {
        return NextResponse.json({ unreadNotifications: 0, unreadMessages: 0 })
      }
      const [unreadNotifications, unreadMessages] = await Promise.all([
        prisma.notification.count({ where: { userId, read: false } }),
        getTotalUnreadMessages(userId),
      ])
      return NextResponse.json({ unreadNotifications, unreadMessages })
    }

    // Fast path for signed-out visitors: top hashtags + popular users without loading Follow graph
    if (!userId) {
      const [hashtags, popularUsers] = await Promise.all([
        prisma.hashtag.findMany({
          orderBy: [{ tweetCount: 'desc' }, { createdAt: 'desc' }],
          take: 10,
          select: { tag: true, tweetCount: true },
        }),
        prisma.user.findMany({
          orderBy: { followersCount: 'desc' },
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            bio: true,
            isVerified: true,
            followersCount: true,
          },
          take: 6,
        }),
      ])

      return NextResponse.json(
        {
          trending: hashtags.map((h) => ({
            topic: `#${h.tag}`,
            tweetCount: h.tweetCount,
            category: 'Trending',
          })),
          whoToFollow: popularUsers.map((u) => ({
            id: u.id,
            username: u.username,
            displayName: u.displayName,
            avatarUrl: toCompactAvatarUrl(u.id, u.avatarUrl),
            bio: u.bio,
            isVerified: u.isVerified,
            mutualCount: 0,
            reason: `${u.followersCount} followers`,
            isFollowing: false,
          })),
          userStats: null,
          unreadNotifications: 0,
          unreadMessages: 0,
        },
        {
          headers: {
            'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
          },
        }
      )
    }

    // Authenticated right-sidebar load: fetch trending, direct follows, popular candidates, and unread counts in parallel
    const [hashtags, directFollows, popularUsers, followingCount, followersCount, likesCount, unread, totalUnreadMsgs] =
      await Promise.all([
        prisma.hashtag.findMany({
          orderBy: [{ tweetCount: 'desc' }, { createdAt: 'desc' }],
          take: 10,
          select: { tag: true, tweetCount: true },
        }),
        prisma.follow.findMany({
          where: { followerId: userId },
          select: { followerId: true, followingId: true },
          take: 100,
        }),
        prisma.user.findMany({
          where: { id: { not: userId } },
          orderBy: { followersCount: 'desc' },
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            bio: true,
            isVerified: true,
            followersCount: true,
          },
          take: 24,
        }),
        prisma.follow.count({ where: { followerId: userId } }),
        prisma.follow.count({ where: { followingId: userId } }),
        prisma.like.count({ where: { userId } }),
        prisma.notification.count({ where: { userId, read: false } }),
        getTotalUnreadMessages(userId),
      ])

    const directFollowingIds = directFollows.map((f) => f.followingId)
    const secondHopFollows =
      directFollowingIds.length > 0
        ? await prisma.follow.findMany({
            where: { followerId: { in: directFollowingIds } },
            select: { followerId: true, followingId: true },
            take: 250,
          })
        : []

    const allFollows = [...directFollows, ...secondHopFollows]
    const graph = new SocialGraph()
    const userMap = new Map(popularUsers.map((u) => [u.id, u]))
    graph.addUser(userId, { username: 'me', displayName: 'Me' })
    for (const u of popularUsers) {
      graph.addUser(u.id, {
        username: u.username,
        displayName: u.displayName,
        avatarUrl: toCompactAvatarUrl(u.id, u.avatarUrl) || undefined,
      })
    }
    for (const f of allFollows) {
      graph.follow(f.followerId, f.followingId)
    }

    const followingSet = new Set(directFollowingIds)
    const bfsSuggestions = graph.getSuggestions(userId, 8)
    const suggestedIds = new Set(bfsSuggestions.map((s) => s.userId))

    const suggestions: Array<{
      id: string
      username: string
      displayName: string
      avatarUrl: string | null
      bio: string | null
      isVerified: boolean
      mutualCount: number
      reason: string
      isFollowing: boolean
    }> = bfsSuggestions
      .map((s) => {
        const u = userMap.get(s.userId)
        if (!u) return null
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          avatarUrl: toCompactAvatarUrl(u.id, u.avatarUrl),
          bio: u.bio,
          isVerified: u.isVerified,
          mutualCount: graph.getMutualFollows(userId, u.id).length,
          reason: s.reason,
          isFollowing: followingSet.has(u.id),
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    // Top up with popular unfollowed users if BFS yields fewer than 8
    for (const u of popularUsers) {
      if (suggestions.length >= 8) break
      if (u.id === userId || followingSet.has(u.id) || suggestedIds.has(u.id)) continue
      suggestions.push({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatarUrl: toCompactAvatarUrl(u.id, u.avatarUrl),
        bio: u.bio,
        isVerified: u.isVerified,
        mutualCount: 0,
        reason: `${u.followersCount} followers`,
        isFollowing: false,
      })
    }

    return NextResponse.json({
      trending: hashtags.map((h) => ({
        topic: `#${h.tag}`,
        tweetCount: h.tweetCount,
        category: 'Trending',
      })),
      whoToFollow: suggestions,
      userStats: { followingCount, followersCount, likesCount },
      unreadNotifications: unread,
      unreadMessages: totalUnreadMsgs,
    })
  } catch (error) {
    console.error('Sidebar API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

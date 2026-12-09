import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { SocialGraph } from '@/lib/data-structures'
import { getTotalUnreadMessages } from '@/lib/unread-messages'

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

    // Trending hashtags and SocialGraph inputs fetched in parallel
    const [hashtags, allUsers, allFollows] = await Promise.all([
      prisma.hashtag.findMany({
        orderBy: [{ tweetCount: 'desc' }, { createdAt: 'desc' }],
        take: 10,
        select: { tag: true, tweetCount: true },
      }),
      prisma.user.findMany({
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          bio: true,
          isVerified: true,
          followersCount: true,
        },
        take: 100,
      }),
      prisma.follow.findMany({
        select: { followerId: true, followingId: true },
        take: 1000,
      }),
    ])

    const graph = new SocialGraph()
    const userMap = new Map(allUsers.map((u) => [u.id, u]))
    for (const u of allUsers) {
      graph.addUser(u.id, {
        username: u.username,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl || undefined,
      })
    }
    for (const f of allFollows) {
      graph.follow(f.followerId, f.followingId)
    }

    const followingSet = new Set(
      userId ? allFollows.filter((f) => f.followerId === userId).map((f) => f.followingId) : []
    )

    let suggestions: Array<{
      id: string
      username: string
      displayName: string
      avatarUrl: string | null
      bio: string | null
      isVerified: boolean
      mutualCount: number
      reason: string
      isFollowing: boolean
    }> = []

    if (userId) {
      const bfsSuggestions = graph.getSuggestions(userId, 8)
      const suggestedIds = new Set(bfsSuggestions.map((s) => s.userId))

      suggestions = bfsSuggestions
        .map((s) => {
          const u = userMap.get(s.userId)
          if (!u) return null
          return {
            id: u.id,
            username: u.username,
            displayName: u.displayName,
            avatarUrl: u.avatarUrl,
            bio: u.bio,
            isVerified: u.isVerified,
            mutualCount: graph.getMutualFollows(userId, u.id).length,
            reason: s.reason,
            isFollowing: followingSet.has(u.id),
          }
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)

      // Top up with popular unfollowed users if BFS yields fewer than 6
      for (const u of allUsers) {
        if (suggestions.length >= 8) break
        if (u.id === userId || followingSet.has(u.id) || suggestedIds.has(u.id)) continue
        suggestions.push({
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          avatarUrl: u.avatarUrl,
          bio: u.bio,
          isVerified: u.isVerified,
          mutualCount: 0,
          reason: `${u.followersCount} followers`,
          isFollowing: false,
        })
      }
    } else {
      suggestions = allUsers.slice(0, 6).map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
        bio: u.bio,
        isVerified: u.isVerified,
        mutualCount: 0,
        reason: `${u.followersCount} followers`,
        isFollowing: false,
      }))
    }

    let userStats = null
    let unreadNotifications = 0
    let unreadMessages = 0
    if (userId) {
      const [followingCount, followersCount, likesCount, unread, totalUnreadMsgs] = await Promise.all([
        prisma.follow.count({ where: { followerId: userId } }),
        prisma.follow.count({ where: { followingId: userId } }),
        prisma.like.count({ where: { userId } }),
        prisma.notification.count({ where: { userId, read: false } }),
        getTotalUnreadMessages(userId),
      ])
      unreadMessages = totalUnreadMsgs
      userStats = { followingCount, followersCount, likesCount }
      unreadNotifications = unread
    }

    return NextResponse.json({
      trending: hashtags.map((h) => ({
        topic: `#${h.tag}`,
        tweetCount: h.tweetCount,
        category: 'Trending',
      })),
      whoToFollow: suggestions,
      userStats,
      unreadNotifications,
      unreadMessages,
    })
  } catch (error) {
    console.error('Sidebar API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

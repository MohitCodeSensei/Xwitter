import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { toCompactAvatarUrl } from '@/lib/avatar'

export async function GET() {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    const actorIds = Array.from(new Set(notifications.map((n) => n.actorId)))
    const tweetIds = Array.from(
      new Set(notifications.filter((n) => n.entityType === 'tweet').map((n) => n.entityId))
    )

    const [actors, tweets] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
      }),
      prisma.tweet.findMany({
        where: { id: { in: tweetIds } },
        select: {
          id: true,
          content: true,
          author: { select: { username: true } },
        },
      }),
    ])

    const actorMap = new Map(
      actors.map((a) => [a.id, { ...a, avatarUrl: toCompactAvatarUrl(a.id, a.avatarUrl) }])
    )
    const tweetMap = new Map(tweets.map((t) => [t.id, t]))

    const hydrated = notifications.map((n) => ({
      id: n.id,
      type: n.type,
      entityId: n.entityId,
      entityType: n.entityType,
      read: n.read,
      createdAt: n.createdAt.toISOString(),
      actor: actorMap.get(n.actorId) || {
        id: n.actorId,
        username: 'unknown',
        displayName: 'Former User',
        avatarUrl: null,
        isVerified: false,
      },
      tweet:
        n.entityType === 'tweet' && tweetMap.get(n.entityId)
          ? {
              id: n.entityId,
              content: tweetMap.get(n.entityId)!.content,
              authorUsername: tweetMap.get(n.entityId)!.author.username,
            }
          : null,
    }))

    return NextResponse.json({
      notifications: hydrated,
      unreadCount: hydrated.filter((n) => !n.read).length,
    })
  } catch (error) {
    console.error('Notifications GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const notificationId = typeof body?.id === 'string' ? body.id : undefined

    if (notificationId) {
      await prisma.notification.updateMany({
        where: { id: notificationId, userId },
        data: { read: true },
      })
    } else {
      await prisma.notification.updateMany({
        where: { userId, read: false },
        data: { read: true },
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Notifications PATCH error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

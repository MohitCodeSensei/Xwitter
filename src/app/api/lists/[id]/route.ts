import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { serializeTweet } from '@/lib/tweet-serializer'
import { z } from 'zod'

const memberActionSchema = z.object({
  username: z.string().trim().min(1),
  action: z.enum(['add', 'remove']).default('add'),
})

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const list = await prisma.list.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, username: true, displayName: true } },
        members: {
          include: {
            user: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true, bio: true },
            },
          },
        },
      },
    })

    if (!list || (list.isPrivate && list.ownerId !== userId)) {
      return NextResponse.json({ error: 'List not found' }, { status: 404 })
    }

    const memberIds = list.members.map((m) => m.userId)
    const tweets = memberIds.length
      ? await prisma.tweet.findMany({
          where: { authorId: { in: memberIds }, isReply: false },
          include: {
            author: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
            },
            likes: { where: { userId }, select: { id: true } },
            retweets: { where: { userId }, select: { id: true } },
            bookmarks: { where: { userId }, select: { id: true } },
            _count: { select: { likes: true, retweets: true, replies: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 30,
        })
      : []

    return NextResponse.json({
      list: {
        id: list.id,
        name: list.name,
        description: list.description,
        isPrivate: list.isPrivate,
        owner: list.owner,
        isOwner: list.ownerId === userId,
        members: list.members.map((m) => m.user),
      },
      tweets: tweets.map(serializeTweet),
    })
  } catch (error) {
    console.error('List GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const list = await prisma.list.findUnique({ where: { id } })
    if (!list || list.ownerId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const { username, action } = memberActionSchema.parse(body)
    const target = await prisma.user.findUnique({
      where: { username: username.replace(/^@/, '').toLowerCase() },
      select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true, bio: true },
    })

    if (!target) {
      return NextResponse.json({ error: `User @${username} not found` }, { status: 404 })
    }

    if (action === 'add') {
      const existing = await prisma.listMember.findUnique({
        where: { listId_userId: { listId: id, userId: target.id } },
      })
      if (!existing) {
        await prisma.$transaction([
          prisma.listMember.create({ data: { listId: id, userId: target.id } }),
          prisma.list.update({ where: { id }, data: { memberCount: { increment: 1 } } }),
        ])
      }
      return NextResponse.json({ added: true, user: target })
    } else {
      await prisma.$transaction([
        prisma.listMember.deleteMany({ where: { listId: id, userId: target.id } }),
        prisma.list.update({ where: { id }, data: { memberCount: { decrement: 1 } } }),
      ])
      return NextResponse.json({ removed: true, userId: target.id })
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }
    console.error('List member POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const list = await prisma.list.findUnique({ where: { id } })
    if (!list || list.ownerId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await prisma.list.delete({ where: { id } })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error('List DELETE error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

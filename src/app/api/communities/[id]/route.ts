import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { serializeTweet } from '@/lib/tweet-serializer'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    const { id } = await params

    const community = await prisma.community.findUnique({
      where: { id },
      include: {
        creator: { select: { id: true, username: true, displayName: true } },
        members: {
          include: {
            user: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
            },
          },
          take: 25,
        },
        _count: { select: { members: true } },
      },
    })

    if (!community) {
      return NextResponse.json({ error: 'Community not found' }, { status: 404 })
    }

    const memberUserIds = community.members.map((m) => m.userId)
    const posts = memberUserIds.length
      ? await prisma.tweet.findMany({
          where: { authorId: { in: memberUserIds }, isReply: false },
          include: {
            author: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
            },
            likes: userId ? { where: { userId }, select: { id: true } } : false,
            retweets: userId ? { where: { userId }, select: { id: true } } : false,
            bookmarks: userId ? { where: { userId }, select: { id: true } } : false,
            _count: { select: { likes: true, retweets: true, replies: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 25,
        })
      : []

    return NextResponse.json({
      community: {
        id: community.id,
        name: community.name,
        description: community.description,
        category: community.category,
        isPrivate: community.isPrivate,
        creator: community.creator,
        memberCount: community._count.members,
        isMember: userId ? community.members.some((m) => m.userId === userId) : false,
        members: community.members.map((m) => ({ ...m.user, role: m.role })),
      },
      tweets: posts.map(serializeTweet),
    })
  } catch (error) {
    console.error('Community GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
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
    const community = await prisma.community.findUnique({ where: { id } })
    if (!community) {
      return NextResponse.json({ error: 'Community not found' }, { status: 404 })
    }

    const existing = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId: id, userId } },
    })

    if (existing) {
      await prisma.$transaction([
        prisma.communityMember.delete({ where: { id: existing.id } }),
        prisma.community.update({ where: { id }, data: { memberCount: { decrement: 1 } } }),
      ])
      return NextResponse.json({ isMember: false })
    }

    await prisma.$transaction([
      prisma.communityMember.create({ data: { communityId: id, userId, role: 'member' } }),
      prisma.community.update({ where: { id }, data: { memberCount: { increment: 1 } } }),
    ])
    return NextResponse.json({ isMember: true })
  } catch (error) {
    console.error('Community join/leave error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

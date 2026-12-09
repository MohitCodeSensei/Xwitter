import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { serializeTweet } from '@/lib/tweet-serializer'
import { getFeedAlgorithm } from '@/lib/feed-algorithm'
import { MAX_POST_LENGTH } from '@/lib/utils'
import { z } from 'zod'

const updateSchema = z.object({
  content: z.string().trim().min(1).max(MAX_POST_LENGTH),
})

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    const { id } = await params

    const tweet = await prisma.tweet.findUnique({
      where: { id },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
        },
        likes: userId ? { where: { userId }, select: { id: true } } : false,
        retweets: userId ? { where: { userId }, select: { id: true } } : false,
        bookmarks: userId ? { where: { userId }, select: { id: true } } : false,
        _count: { select: { likes: true, retweets: true, replies: true } },
      },
    })

    if (!tweet) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 })
    }

    // Increment view count asynchronously (safe best-effort)
    await prisma.tweet.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    })

    const replies = await prisma.tweet.findMany({
      where: { parentId: id },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
        },
        likes: userId ? { where: { userId }, select: { id: true } } : false,
        retweets: userId ? { where: { userId }, select: { id: true } } : false,
        bookmarks: userId ? { where: { userId }, select: { id: true } } : false,
        _count: { select: { likes: true, retweets: true, replies: true } },
      },
      orderBy: { createdAt: 'asc' },
    })

    return NextResponse.json({
      tweet: { ...serializeTweet(tweet), viewCount: tweet.viewCount + 1 },
      replies: replies.map(serializeTweet),
    })
  } catch (error) {
    console.error('Get single tweet error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(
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
    const body = await request.json()
    const { content } = updateSchema.parse(body)

    const existing = await prisma.tweet.findUnique({
      where: { id },
      select: { authorId: true },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 })
    }
    if (existing.authorId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const updated = await prisma.tweet.update({
      where: { id },
      data: { content },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
        },
        likes: { where: { userId }, select: { id: true } },
        retweets: { where: { userId }, select: { id: true } },
        bookmarks: { where: { userId }, select: { id: true } },
        _count: { select: { likes: true, retweets: true, replies: true } },
      },
    })

    getFeedAlgorithm().invalidateCache(userId)
    return NextResponse.json(serializeTweet(updated))
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }
    console.error('Update tweet error:', error)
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
    const existing = await prisma.tweet.findUnique({
      where: { id },
      select: { authorId: true, parentId: true },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 })
    }
    if (existing.authorId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await prisma.$transaction(async (tx) => {
      // Unlink child replies first to avoid self-relation FK issues
      await tx.tweet.updateMany({
        where: { parentId: id },
        data: { parentId: null },
      })
      await tx.tweet.delete({ where: { id } })
      await tx.user.update({
        where: { id: userId },
        data: { tweetsCount: { decrement: 1 } },
      })
      if (existing.parentId) {
        await tx.tweet.update({
          where: { id: existing.parentId },
          data: { replyCount: { decrement: 1 } },
        })
      }
    })

    getFeedAlgorithm().invalidateCache(userId)
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    console.error('Delete tweet error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

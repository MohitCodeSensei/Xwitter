import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'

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

    // Check if tweet exists
    const tweet = await prisma.tweet.findUnique({
      where: { id },
      select: { id: true, authorId: true, likeCount: true },
    })

    if (!tweet) {
      return NextResponse.json({ error: 'Tweet not found' }, { status: 404 })
    }

    // Check if already liked
    const existingLike = await prisma.like.findUnique({
      where: {
        userId_tweetId: {
          userId,
          tweetId: id,
        },
      },
    })

    if (existingLike) {
      // Unlike
      await prisma.$transaction(async (tx) => {
        await tx.like.delete({
          where: { userId_tweetId: { userId, tweetId: id } },
        })
        await tx.tweet.update({
          where: { id },
          data: { likeCount: { decrement: 1 } },
        })
        await tx.user.update({
          where: { id: userId },
          data: { likesCount: { decrement: 1 } },
        })
      })

      return NextResponse.json({ liked: false, likeCount: Math.max(0, tweet.likeCount - 1) })
    }

    // Like
    await prisma.$transaction(async (tx) => {
      await tx.like.create({
        data: {
          userId,
          tweetId: id,
        },
      })
      await tx.tweet.update({
        where: { id },
        data: { likeCount: { increment: 1 } },
      })
      await tx.user.update({
        where: { id: userId },
        data: { likesCount: { increment: 1 } },
      })

      // Create notification for tweet author
      if (tweet.authorId !== userId) {
        await tx.notification.create({
          data: {
            userId: tweet.authorId,
            type: 'like',
            actorId: userId,
            entityId: id,
            entityType: 'tweet',
          },
        })
      }
    })

    return NextResponse.json({ liked: true, likeCount: tweet.likeCount + 1 })
  } catch (error) {
    console.error('Like error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return POST(request, { params })
}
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

    const tweet = await prisma.tweet.findUnique({
      where: { id },
      select: { id: true, authorId: true, conversationId: true, retweetCount: true },
    })

    if (!tweet) {
      return NextResponse.json({ error: 'Tweet not found' }, { status: 404 })
    }

    const existingRetweet = await prisma.retweet.findUnique({
      where: {
        userId_tweetId: {
          userId,
          tweetId: id,
        },
      },
    })

    if (existingRetweet) {
      // Undo retweet
      await prisma.$transaction(async (tx) => {
        await tx.retweet.delete({
          where: { userId_tweetId: { userId, tweetId: id } },
        })
        await tx.tweet.update({
          where: { id },
          data: { retweetCount: { decrement: 1 } },
        })
      })

      return NextResponse.json({ retweeted: false, retweetCount: tweet.retweetCount - 1 })
    }

    // Create retweet
    await prisma.$transaction(async (tx) => {
      await tx.retweet.create({
        data: {
          userId,
          tweetId: id,
        },
      })
      await tx.tweet.update({
        where: { id },
        data: { retweetCount: { increment: 1 } },
      })

      // Create notification
      if (tweet.authorId !== userId) {
        await tx.notification.create({
          data: {
            userId: tweet.authorId,
            type: 'retweet',
            actorId: userId,
            entityId: id,
            entityType: 'tweet',
          },
        })
      }
    })

    return NextResponse.json({ retweeted: true, retweetCount: tweet.retweetCount + 1 })
  } catch (error) {
    console.error('Retweet error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return POST(request, { params })
}
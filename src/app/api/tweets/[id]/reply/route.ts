import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { serializeTweet } from '@/lib/tweet-serializer'
import { getFeedAlgorithm } from '@/lib/feed-algorithm'
import { MAX_POST_LENGTH } from '@/lib/utils'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

const replySchema = z.object({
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

    const replies = await prisma.tweet.findMany({
      where: { parentId: id },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            isVerified: true,
          },
        },
        likes: userId ? { where: { userId }, select: { id: true } } : false,
        retweets: userId ? { where: { userId }, select: { id: true } } : false,
        bookmarks: userId ? { where: { userId }, select: { id: true } } : false,
        _count: { select: { likes: true, retweets: true, replies: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    })

    return NextResponse.json({
      replies: replies.map(serializeTweet),
    })
  } catch (error) {
    console.error('Get replies error:', error)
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
    const body = await request.json()
    const { content } = replySchema.parse(body)

    const parentTweet = await prisma.tweet.findUnique({
      where: { id },
      select: { id: true, authorId: true, conversationId: true },
    })

    if (!parentTweet) {
      return NextResponse.json({ error: 'Tweet not found' }, { status: 404 })
    }

    const reply = await prisma.$transaction(async (tx) => {
      const newReply = await tx.tweet.create({
        data: {
          content,
          authorId: userId,
          parentId: id,
          conversationId: parentTweet.conversationId,
          isReply: true,
        },
      })

      // Update parent tweet reply count
      await tx.tweet.update({
        where: { id },
        data: { replyCount: { increment: 1 } },
      })

      // Update author stats
      await tx.user.update({
        where: { id: userId },
        data: { tweetsCount: { increment: 1 } },
      })

      // Create notification for parent tweet author
      if (parentTweet.authorId !== userId) {
        await tx.notification.create({
          data: {
            userId: parentTweet.authorId,
            type: 'reply',
            actorId: userId,
            entityId: id,
            entityType: 'tweet',
          },
        })
      }

      // Handle mentions
      const mentions = content.match(/@(\w+)/g)?.map(m => m.slice(1).toLowerCase()) || []
      if (mentions.length > 0) {
        const mentionedUsers = await tx.user.findMany({
          where: { username: { in: mentions } },
          select: { id: true, username: true },
        })

        for (const user of mentionedUsers) {
          await tx.mention.create({
            data: {
              tweetId: newReply.id,
              userId: user.id,
              startIdx: content.indexOf(`@${user.username}`),
              endIdx: content.indexOf(`@${user.username}`) + user.username.length + 1,
            },
          })

          if (user.id !== userId && user.id !== parentTweet.authorId) {
            await tx.notification.create({
              data: {
                userId: user.id,
                type: 'mention',
                actorId: userId,
                entityId: newReply.id,
                entityType: 'tweet',
              },
            })
          }
        }
      }

      return newReply
    })

    const fullReply = await prisma.tweet.findUnique({
      where: { id: reply.id },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            isVerified: true,
          },
        },
        likes: { where: { userId }, select: { id: true } },
        retweets: { where: { userId }, select: { id: true } },
        bookmarks: { where: { userId }, select: { id: true } },
        _count: { select: { likes: true, retweets: true, replies: true } },
      },
    })

    getFeedAlgorithm().invalidateAllCache()

    return NextResponse.json(serializeTweet(fullReply), { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.flatten().fieldErrors }, { status: 400 })
    }
    console.error('Reply error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
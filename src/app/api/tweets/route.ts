import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { getFeedAlgorithm } from '@/lib/feed-algorithm'
import { serializeTweet } from '@/lib/tweet-serializer'
import { MAX_POST_LENGTH } from '@/lib/utils'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

const mediaUrlSchema = z
  .string()
  .refine(
    (val) =>
      val.startsWith('https://') ||
      val.startsWith('http://') ||
      val.startsWith('data:image/'),
    { message: 'Invalid media URL' }
  )

const createTweetSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Post cannot be empty')
    .max(MAX_POST_LENGTH, `Post cannot exceed ${MAX_POST_LENGTH.toLocaleString()} characters`),
  mediaUrls: z.array(mediaUrlSchema).max(4).optional(),
  parentId: z.string().optional(),
  replyVisibility: z.enum(['everyone', 'following', 'mentioned']).optional(),
})

async function parseCreatePayload(request: NextRequest) {
  const contentType = request.headers.get('content-type') || ''
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData()
    const content = String(formData.get('content') || '')
    const parentIdRaw = formData.get('parentId')
    const parentId = typeof parentIdRaw === 'string' && parentIdRaw ? parentIdRaw : undefined
    const replyVisibilityRaw = formData.get('replyVisibility')
    const replyVisibility =
      replyVisibilityRaw === 'following' || replyVisibilityRaw === 'mentioned'
        ? replyVisibilityRaw
        : 'everyone'

    const mediaUrls: string[] = []
    const urlEntries = formData.getAll('mediaUrls')
    for (const u of urlEntries) {
      if (typeof u === 'string' && u.trim()) mediaUrls.push(u.trim())
    }

    const files = formData.getAll('media')
    for (const entry of files) {
      if (entry instanceof File && entry.size > 0) {
        if (!entry.type.startsWith('image/')) {
          throw new Error('Only image attachments are supported right now')
        }
        if (entry.size > 2 * 1024 * 1024) {
          throw new Error('Each image must be 2MB or smaller')
        }
        const buffer = Buffer.from(await entry.arrayBuffer())
        mediaUrls.push(`data:${entry.type};base64,${buffer.toString('base64')}`)
      }
    }

    return createTweetSchema.parse({
      content,
      mediaUrls: mediaUrls.slice(0, 4),
      parentId,
      replyVisibility,
    })
  }

  const body = await request.json()
  return createTweetSchema.parse(body)
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { content, mediaUrls = [], parentId } = await parseCreatePayload(request)

    let conversationId = parentId
    let isReply = false

    if (parentId) {
      const parentTweet = await prisma.tweet.findUnique({
        where: { id: parentId },
        select: { conversationId: true, authorId: true },
      })

      if (!parentTweet) {
        return NextResponse.json({ error: 'Parent tweet not found' }, { status: 404 })
      }

      conversationId = parentTweet.conversationId
      isReply = true
    }

    const mentions = Array.from(
      new Set(content.match(/@(\w+)/g)?.map((m) => m.slice(1).toLowerCase()) || [])
    )
    const hashtags = Array.from(
      new Set(content.match(/#(\w+)/g)?.map((h) => h.slice(1).toLowerCase()) || [])
    )

    const tweet = await prisma.$transaction(async (tx) => {
      const newTweet = await tx.tweet.create({
        data: {
          content,
          mediaUrls: JSON.stringify(mediaUrls),
          authorId: userId,
          parentId: parentId || null,
          conversationId: conversationId || `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          isReply,
        },
      })

      await tx.user.update({
        where: { id: userId },
        data: { tweetsCount: { increment: 1 } },
      })

      if (parentId) {
        const parentTweet = await tx.tweet.update({
          where: { id: parentId },
          data: { replyCount: { increment: 1 } },
          select: { authorId: true },
        })
        if (parentTweet.authorId !== userId) {
          await tx.notification.create({
            data: {
              userId: parentTweet.authorId,
              type: 'reply',
              actorId: userId,
              entityId: parentId,
              entityType: 'tweet',
            },
          })
        }
      }

      if (mentions.length > 0) {
        const mentionedUsers = await tx.user.findMany({
          where: { username: { in: mentions } },
          select: { id: true, username: true },
        })

        for (const user of mentionedUsers) {
          const idx = content.toLowerCase().indexOf(`@${user.username}`)
          await tx.mention.create({
            data: {
              tweetId: newTweet.id,
              userId: user.id,
              startIdx: Math.max(0, idx),
              endIdx: Math.max(0, idx) + user.username.length + 1,
            },
          })

          if (user.id !== userId) {
            await tx.notification.create({
              data: {
                userId: user.id,
                type: 'mention',
                actorId: userId,
                entityId: newTweet.id,
                entityType: 'tweet',
              },
            })
          }
        }
      }

      for (const tag of hashtags) {
        const hashtag = await tx.hashtag.upsert({
          where: { tag },
          update: { tweetCount: { increment: 1 } },
          create: { tag, tweetCount: 1 },
        })

        await tx.tweet.update({
          where: { id: newTweet.id },
          data: { hashtags: { connect: { id: hashtag.id } } },
        })
      }

      return newTweet
    })

    getFeedAlgorithm().invalidateAllCache()

    const fullTweet = await prisma.tweet.findUnique({
      where: { id: tweet.id },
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

    return NextResponse.json(serializeTweet(fullTweet), { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || 'Invalid input', details: error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    if (error instanceof Error && (error.message.includes('image') || error.message.includes('2MB'))) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Create tweet error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    const { searchParams } = new URL(request.url)
    const parsedLimit = Number.parseInt(searchParams.get('limit') || '20', 10)
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 50) : 20
    const cursor = searchParams.get('cursor')
    const type = searchParams.get('type') || 'following'

    if (!userId && type !== 'explore') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (userId && (type === 'following' || type === 'for-you') && !cursor) {
      const scored = await getFeedAlgorithm().buildTimeline(userId, type, limit + 1)
      let nextCursor: string | undefined
      if (scored.length > limit) {
        const extra = scored.pop()
        nextCursor = extra?.id
      }
      return NextResponse.json({ tweets: scored, nextCursor })
    }

    let tweets: any[] = []

    if (type === 'following' && userId) {
      const following = await prisma.follow.findMany({
        where: { followerId: userId },
        select: { followingId: true },
      })
      const followingIds = following.map((f) => f.followingId)
      followingIds.push(userId)

      tweets = await prisma.tweet.findMany({
        where: {
          authorId: { in: followingIds },
          isReply: false,
        },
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
        take: limit + 1,
        cursor: cursor ? { id: cursor } : undefined,
      })
    } else if (type === 'bookmarks' && userId) {
      const bookmarks = await prisma.bookmark.findMany({
        where: { userId },
        include: {
          tweet: {
            include: {
              author: { select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true } },
              likes: { where: { userId }, select: { id: true } },
              retweets: { where: { userId }, select: { id: true } },
              bookmarks: { where: { userId }, select: { id: true } },
              _count: { select: { likes: true, retweets: true, replies: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit + 1,
        cursor: cursor ? { id: cursor } : undefined,
      })
      let nextCursor: string | undefined
      if (bookmarks.length > limit) {
        const extra = bookmarks.pop()
        nextCursor = extra?.id
      }
      return NextResponse.json({
        tweets: bookmarks.map((b) => serializeTweet(b.tweet)),
        nextCursor,
      })
    } else {
      tweets = await prisma.tweet.findMany({
        where: { isReply: false },
        include: {
          author: { select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true } },
          likes: userId ? { where: { userId }, select: { id: true } } : false,
          retweets: userId ? { where: { userId }, select: { id: true } } : false,
          bookmarks: userId ? { where: { userId }, select: { id: true } } : false,
          _count: { select: { likes: true, retweets: true, replies: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { viewCount: 'desc' }],
        take: limit + 1,
        cursor: cursor ? { id: cursor } : undefined,
      })
    }

    let nextCursor: string | undefined
    if (tweets.length > limit) {
      const nextTweet = tweets.pop()
      nextCursor = nextTweet?.id
    }

    return NextResponse.json({
      tweets: tweets.map(serializeTweet),
      nextCursor,
    })
  } catch (error) {
    console.error('Get tweets error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

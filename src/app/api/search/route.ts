import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { InvertedIndex } from '@/lib/data-structures'
import { serializeTweet } from '@/lib/tweet-serializer'
import { toCompactAvatarUrl } from '@/lib/avatar'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    const { searchParams } = new URL(request.url)
    const query = (searchParams.get('q') || '').trim()

    if (!query) {
      const [hashtags, users] = await Promise.all([
        prisma.hashtag.findMany({ orderBy: { tweetCount: 'desc' }, take: 10 }),
        prisma.user.findMany({
          orderBy: { followersCount: 'desc' },
          take: 8,
          select: {
            id: true,
            username: true,
            displayName: true,
            bio: true,
            avatarUrl: true,
            isVerified: true,
            followersCount: true,
          },
        }),
      ])
      return NextResponse.json({
        tweets: [],
        users: users.map((u) => ({ ...u, avatarUrl: toCompactAvatarUrl(u.id, u.avatarUrl) })),
        hashtags,
        queryTerms: [],
      })
    }

    const cleanHandle = query.replace(/^[@#]+/, '').toLowerCase()
    const lowerQ = query.toLowerCase().replace(/^#/, '')
    const searchTokens = Array.from(
      new Set(
        lowerQ
          .split(/\s+/)
          .map((t) => t.replace(/^[@#]+/, '').trim())
          .filter((t) => t.length >= 2)
      )
    ).slice(0, 4)

    // Pre-filter candidate tweets in PostgreSQL first (avoids loading 300 full rows into RAM per query)
    const candidateWhere =
      searchTokens.length > 0
        ? {
            OR: searchTokens.flatMap((token) => [
              { content: { contains: token, mode: 'insensitive' as const } },
              { author: { username: { contains: token, mode: 'insensitive' as const } } },
              { author: { displayName: { contains: token, mode: 'insensitive' as const } } },
            ]),
          }
        : {
            OR: [
              { content: { contains: lowerQ || query, mode: 'insensitive' as const } },
              { author: { username: { contains: cleanHandle, mode: 'insensitive' as const } } },
            ],
          }

    const [candidateTweets, users, hashtags] = await Promise.all([
      prisma.tweet.findMany({
        where: candidateWhere,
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
        take: 40,
      }),
      prisma.user.findMany({
        where: {
          OR: [
            { username: { contains: cleanHandle, mode: 'insensitive' } },
            { displayName: { contains: cleanHandle, mode: 'insensitive' } },
            { bio: { contains: query, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          bio: true,
          avatarUrl: true,
          isVerified: true,
          followersCount: true,
        },
        take: 15,
      }),
      prisma.hashtag.findMany({
        where: { tag: { contains: cleanHandle, mode: 'insensitive' } },
        orderBy: { tweetCount: 'desc' },
        take: 15,
      }),
    ])

    const index = new InvertedIndex()
    const tweetMap = new Map(candidateTweets.map((t) => [t.id, t]))
    for (const t of candidateTweets) {
      index.addDocument(t.id, `${t.content} @${t.author.username} ${t.author.displayName}`)
    }

    const bm25Results = index.search(query, 30)
    const matchedIds = new Set(bm25Results.map((r) => r.docId))
    const bm25Tweets = bm25Results
      .map((r) => {
        const t = tweetMap.get(r.docId)
        if (!t) return null
        return {
          ...serializeTweet(t),
          bm25Score: Number(r.score.toFixed(4)),
          matchedTerms: r.matchedTerms,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    const fallbackTweets = candidateTweets
      .filter((t) => !matchedIds.has(t.id) && t.content.toLowerCase().includes(lowerQ))
      .map((t) => ({
        ...serializeTweet(t),
        bm25Score: 0.1,
        matchedTerms: [lowerQ],
      }))

    const followingSet = new Set(
      userId && users.length > 0
        ? (
            await prisma.follow.findMany({
              where: { followerId: userId, followingId: { in: users.map((u) => u.id) } },
              select: { followingId: true },
            })
          ).map((f) => f.followingId)
        : []
    )

    return NextResponse.json({
      tweets: [...bm25Tweets, ...fallbackTweets],
      users: users.map((u) => ({
        ...u,
        avatarUrl: toCompactAvatarUrl(u.id, u.avatarUrl),
        isFollowing: followingSet.has(u.id),
      })),
      hashtags,
      indexStats: index.getStats(),
    })
  } catch (error) {
    console.error('Search API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

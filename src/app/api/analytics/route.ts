import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { CountMinSketch, HyperLogLog } from '@/lib/data-structures'
import { getFeedAlgorithm } from '@/lib/feed-algorithm'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const [userCount, tweetCount, likeCount, retweetCount, followCount, hashtags, topTweets] =
      await Promise.all([
        prisma.user.count(),
        prisma.tweet.count(),
        prisma.like.count(),
        prisma.retweet.count(),
        prisma.follow.count(),
        prisma.hashtag.findMany({ orderBy: { tweetCount: 'desc' }, take: 8 }),
        prisma.tweet.findMany({
          where: { isReply: false },
          include: { author: { select: { username: true, displayName: true } } },
          orderBy: { viewCount: 'desc' },
          take: 5,
        }),
      ])

    const cms = new CountMinSketch(10, 5)
    for (const h of hashtags) {
      cms.increment(`#${h.tag}`, h.tweetCount)
    }

    const hll = new HyperLogLog(8)
    const sampledUsers = await prisma.user.findMany({ select: { id: true }, take: 256 })
    for (const u of sampledUsers) hll.add(u.id)
    const hllEstimate = userCount > 256 ? userCount : hll.count()
    const totalViews = topTweets.reduce((sum, t) => sum + t.viewCount, 0)

    return NextResponse.json(
      {
        totals: {
          users: userCount,
          tweets: tweetCount,
          likes: likeCount,
          retweets: retweetCount,
          follows: followCount,
          views: totalViews,
        },
        hashtags: hashtags.map((h) => ({
          tag: `#${h.tag}`,
          actualCount: h.tweetCount,
          cmsEstimate: cms.query(`#${h.tag}`),
        })),
        topTweets: topTweets.map((t) => ({
          id: t.id,
          content: t.content,
          authorUsername: t.author.username,
          authorDisplayName: t.author.displayName,
          viewCount: t.viewCount,
          likeCount: t.likeCount,
          retweetCount: t.retweetCount,
        })),
        hllEstimate,
        cacheState: getFeedAlgorithm().getVisualizationState().cache,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30',
        },
      }
    )
  } catch (error) {
    console.error('Analytics GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ============================================
// FEED ALGORITHM - Combines multiple data structures
// Powers the "For You" and "Following" timelines
// ============================================

import { SkipList, LRUCache } from './data-structures'
import prisma from './prisma'
import { SerializedTweet, serializeTweet } from './tweet-serializer'

export type FeedTweet = SerializedTweet

export interface FeedAlgorithmConfig {
  recencyWeight: number
  engagementWeight: number
  socialWeight: number
  mediaWeight: number
  halfLifeHours: number
  maxTweetsPerAuthor: number
  cacheSize: number
  cacheTTL: number
}

export const DEFAULT_FEED_CONFIG: FeedAlgorithmConfig = {
  recencyWeight: 1.0,
  engagementWeight: 2.5,
  socialWeight: 1.5,
  mediaWeight: 0.8,
  halfLifeHours: 12,
  maxTweetsPerAuthor: 5,
  cacheSize: 64,
  cacheTTL: 5 * 60 * 1000,
}

export interface ScoredTweet extends FeedTweet {
  score: number
  rank: number
  rankFactors: {
    recency: number
    engagement: number
    social: number
    media: number
  }
}

export class FeedAlgorithm {
  private timelineIndex: SkipList<ScoredTweet>
  private cache: LRUCache<string, ScoredTweet[]>
  private config: FeedAlgorithmConfig
  private authorCount: Map<string, number> = new Map()

  constructor(config: Partial<FeedAlgorithmConfig> = {}) {
    this.config = { ...DEFAULT_FEED_CONFIG, ...config }
    this.timelineIndex = new SkipList<ScoredTweet>()
    this.cache = new LRUCache<string, ScoredTweet[]>(this.config.cacheSize)
  }

  private calculateScore(
    tweet: FeedTweet,
    currentUserId: string,
    followingSet: Set<string>,
    followerSet: Set<string>
  ): ScoredTweet {
    const now = Date.now()
    const tweetTime = new Date(tweet.createdAt).getTime()
    const ageHours = Math.max(0, (now - tweetTime) / (1000 * 60 * 60))

    const recency = Math.exp(-ageHours / this.config.halfLifeHours)

    const totalEngagement =
      tweet.likeCount +
      tweet.retweetCount * 2 +
      tweet.replyCount * 1.5 +
      tweet.quoteCount * 1.5
    const engagement = Math.min(1, Math.log10(totalEngagement + 1) / Math.log10(100))

    let social = 0.25
    if (tweet.authorId === currentUserId) {
      social = 1.0
    } else if (followingSet.has(tweet.authorId) && followerSet.has(tweet.authorId)) {
      social = 0.95
    } else if (followingSet.has(tweet.authorId)) {
      social = 0.75
    } else if (followerSet.has(tweet.authorId)) {
      social = 0.5
    }

    const media = tweet.mediaUrls.length > 0 ? 1.0 : 0.0

    const score =
      recency * this.config.recencyWeight +
      engagement * this.config.engagementWeight +
      social * this.config.socialWeight +
      media * this.config.mediaWeight

    return {
      ...tweet,
      score: Number(score.toFixed(3)),
      rank: 0,
      rankFactors: {
        recency: Number(recency.toFixed(2)),
        engagement: Number(engagement.toFixed(2)),
        social: Number(social.toFixed(2)),
        media,
      },
    }
  }

  async buildTimeline(
    userId: string,
    type: 'following' | 'for-you' = 'following',
    limit: number = 30
  ): Promise<ScoredTweet[]> {
    const [followingRows, followerRows] = await Promise.all([
      prisma.follow.findMany({
        where: { followerId: userId },
        select: { followingId: true },
        take: 1000,
      }),
      prisma.follow.findMany({
        where: { followingId: userId },
        select: { followerId: true },
        take: 1000,
      }),
    ])

    const followingSet = new Set(followingRows.map((f) => f.followingId))
    const followerSet = new Set(followerRows.map((f) => f.followerId))

    let tweets: FeedTweet[]
    if (type === 'following') {
      tweets = await this.getFollowingTweets(userId, followingSet, limit * 2)
    } else {
      tweets = await this.getForYouTweets(userId, followingSet, limit * 2)
    }

    // Deduplicate by id
    const uniqueMap = new Map<string, FeedTweet>()
    for (const t of tweets) {
      if (!uniqueMap.has(t.id)) uniqueMap.set(t.id, t)
    }

    const scoredTweets = Array.from(uniqueMap.values()).map((t) =>
      this.calculateScore(t, userId, followingSet, followerSet)
    )

    if (type === 'following') {
      // Chronological first for Following, still keeping real rankFactors
      scoredTweets.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      const ranked = scoredTweets.slice(0, limit).map((t, idx) => ({ ...t, rank: idx + 1 }))
      this.cache.put(`${userId}:${type}`, ranked)
      return ranked
    }

    // For You uses SkipList sorted by score ascending -> reverse for highest score first
    this.timelineIndex.clear()
    scoredTweets.forEach((t) => this.timelineIndex.insert(t))
    const ascending = this.timelineIndex.rangeQuery(-Infinity, Infinity, scoredTweets.length)
    const descending = ascending.reverse()
    const diverse = this.applyDiversityFilter(descending).slice(0, limit)
    const ranked = diverse.map((t, idx) => ({ ...t, rank: idx + 1 }))

    // Retain only the final ranked window in SkipList to bound isolate memory
    this.timelineIndex.clear()
    ranked.forEach((t) => this.timelineIndex.insert(t))

    this.cache.put(`${userId}:${type}`, ranked)
    return ranked
  }

  private async getFollowingTweets(
    userId: string,
    followingSet: Set<string>,
    limit: number
  ): Promise<FeedTweet[]> {
    const followingIds = Array.from(followingSet)
    followingIds.push(userId)

    const tweets = await prisma.tweet.findMany({
      where: {
        authorId: { in: followingIds },
        isReply: false,
      },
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
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return tweets.map(serializeTweet)
  }

  private async getForYouTweets(
    userId: string,
    followingSet: Set<string>,
    limit: number
  ): Promise<FeedTweet[]> {
    const excludeIds = Array.from(followingSet)
    excludeIds.push(userId)

    const [followingTweets, discoverTweets] = await Promise.all([
      this.getFollowingTweets(userId, followingSet, Math.max(10, Math.floor(limit * 0.6))),
      prisma.tweet.findMany({
        where: {
          isReply: false,
          authorId: { notIn: excludeIds },
        },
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
        orderBy: [{ createdAt: 'desc' }, { viewCount: 'desc' }],
        take: Math.max(15, limit),
      }),
    ])

    return [...followingTweets, ...discoverTweets.map(serializeTweet)]
  }

  private applyDiversityFilter(tweets: ScoredTweet[]): ScoredTweet[] {
    this.authorCount.clear()
    const filtered = tweets.filter((tweet) => {
      const count = this.authorCount.get(tweet.authorId) || 0
      if (count >= this.config.maxTweetsPerAuthor) return false
      this.authorCount.set(tweet.authorId, count + 1)
      return true
    })
    this.authorCount.clear()
    return filtered
  }

  invalidateCache(userId: string) {
    this.cache.delete(`${userId}:following`)
    this.cache.delete(`${userId}:for-you`)
  }

  invalidateAllCache() {
    this.cache.clear()
  }

  getVisualizationState() {
    return {
      timeline: this.timelineIndex.getVisualizationState(),
      cache: this.cache.getVisualizationState(),
    }
  }
}

let feedAlgorithmInstance: FeedAlgorithm | null = null

export function getFeedAlgorithm(config?: Partial<FeedAlgorithmConfig>): FeedAlgorithm {
  if (!feedAlgorithmInstance) {
    feedAlgorithmInstance = new FeedAlgorithm(config)
  }
  return feedAlgorithmInstance
}

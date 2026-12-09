import { toCompactAvatarUrl, toCompactMediaUrl } from './avatar'

export interface SerializedTweet {
  id: string
  content: string
  mediaUrls: string[]
  authorId: string
  authorUsername: string
  authorDisplayName: string
  authorAvatarUrl: string | null
  authorVerified: boolean
  createdAt: string
  likeCount: number
  retweetCount: number
  replyCount: number
  quoteCount: number
  viewCount: number
  isLiked: boolean
  isRetweeted: boolean
  isBookmarked: boolean
  parentId: string | null
  conversationId: string
  isReply?: boolean
  isRetweet?: boolean
  isQuote?: boolean
  score?: number
  rank?: number
  rankFactors?: {
    recency: number
    engagement: number
    social: number
    media: number
  }
}

export function safeParseMediaUrls(raw: string | string[] | null | undefined): string[] {
  if (Array.isArray(raw)) return raw.filter((u): u is string => typeof u === 'string')
  if (!raw || typeof raw !== 'string') return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === 'string') : []
  } catch {
    return []
  }
}

export function serializeTweet(tweet: any): SerializedTweet {
  const parsedMedia = safeParseMediaUrls(tweet.mediaUrls)
  return {
    id: tweet.id,
    content: tweet.content,
    mediaUrls: parsedMedia.map((url, idx) => toCompactMediaUrl(tweet.id, idx, url)),
    authorId: tweet.authorId,
    authorUsername: tweet.author.username,
    authorDisplayName: tweet.author.displayName,
    authorAvatarUrl: toCompactAvatarUrl(tweet.authorId, tweet.author.avatarUrl),
    authorVerified: Boolean(tweet.author.isVerified),
    createdAt:
      tweet.createdAt instanceof Date
        ? tweet.createdAt.toISOString()
        : String(tweet.createdAt),
    likeCount: tweet._count?.likes ?? tweet.likeCount ?? 0,
    retweetCount: tweet._count?.retweets ?? tweet.retweetCount ?? 0,
    replyCount: tweet._count?.replies ?? tweet.replyCount ?? 0,
    quoteCount: tweet._count?.quotes ?? tweet.quoteCount ?? 0,
    viewCount: tweet.viewCount ?? 0,
    isLiked: Array.isArray(tweet.likes) ? tweet.likes.length > 0 : Boolean(tweet.isLiked),
    isRetweeted: Array.isArray(tweet.retweets) ? tweet.retweets.length > 0 : Boolean(tweet.isRetweeted),
    isBookmarked: Array.isArray(tweet.bookmarks) ? tweet.bookmarks.length > 0 : Boolean(tweet.isBookmarked),
    parentId: tweet.parentId ?? null,
    conversationId: tweet.conversationId,
    isReply: Boolean(tweet.isReply),
    isRetweet: Boolean(tweet.isRetweet),
    isQuote: Boolean(tweet.isQuote),
  }
}

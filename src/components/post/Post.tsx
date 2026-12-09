'use client'

import * as React from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Heart,
  MessageSquare,
  Repeat,
  Bookmark,
  Share2,
  MoreHorizontal,
  Flag,
  Trash2,
  Edit2,
  Copy,
  Code2,
  BarChart2,
  Eye,
  Quote,
  Shield,
  Send,
  X,
} from 'lucide-react'
import { formatRelativeTime, formatCount, cn, MAX_POST_LENGTH, STANDARD_POST_PREVIEW_LENGTH } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip'
import { Separator } from '@/components/ui/Separator'
import { useToast } from '@/components/ui/Toast'
import type { SerializedTweet } from '@/lib/tweet-serializer'

export interface PostTweet extends Omit<SerializedTweet, 'createdAt'> {
  createdAt: Date | string
  retweetedBy?: {
    username: string
    displayName: string
  }
  quotedTweet?: {
    id: string
    content: string
    authorUsername: string
    authorDisplayName: string
    authorAvatarUrl: string | null
    authorVerified: boolean
  }
}

interface PostProps {
  tweet: PostTweet
  currentUserId: string
  showDataStructureViz?: boolean
  onLike?: (tweetId: string) => Promise<void>
  onRetweet?: (tweetId: string) => Promise<void>
  onReply?: (tweetId: string) => void
  onReplyCreated?: (reply: PostTweet) => void
  onBookmark?: (tweetId: string) => Promise<void>
  onShare?: (tweetId: string) => void
  onDelete?: (tweetId: string) => Promise<void>
  onUpdate?: (tweet: PostTweet) => void
}

function renderSafeContent(text: string): React.ReactNode[] {
  const tokenRegex = /(https?:\/\/[^\s]+|#[A-Za-z0-9_]+|@[A-Za-z0-9_]+)/g
  const parts: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    const key = `${match.index}-${token}`
    if (token.startsWith('#')) {
      parts.push(
        <Link
          key={key}
          href={`/search?q=${encodeURIComponent(token)}`}
          className="bg-[#ffdb33]/70 px-1 font-head font-bold text-black hover:bg-[#ffdb33] border border-black"
        >
          {token}
        </Link>
      )
    } else if (token.startsWith('@')) {
      const username = token.slice(1)
      parts.push(
        <Link
          key={key}
          href={`/@${encodeURIComponent(username)}`}
          className="font-head font-bold text-black underline decoration-2 decoration-[#e63946] underline-offset-2 hover:bg-[#ffd2d2] px-0.5"
        >
          {token}
        </Link>
      )
    } else {
      parts.push(
        <a
          key={key}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-black underline decoration-2 underline-offset-2 hover:bg-[#fae583] break-all"
        >
          {token}
        </a>
      )
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts
}

export function Post({
  tweet,
  currentUserId,
  showDataStructureViz = false,
  onLike,
  onRetweet,
  onReply,
  onReplyCreated,
  onBookmark,
  onShare,
  onDelete,
  onUpdate,
}: PostProps) {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()

  const isAuthor = tweet.authorId === currentUserId
  const [content, setContent] = React.useState(tweet.content)
  const [isLiked, setIsLiked] = React.useState(tweet.isLiked)
  const [isRetweeted, setIsRetweeted] = React.useState(tweet.isRetweeted)
  const [isBookmarked, setIsBookmarked] = React.useState(tweet.isBookmarked)
  const [likeCount, setLikeCount] = React.useState(tweet.likeCount)
  const [retweetCount, setRetweetCount] = React.useState(tweet.retweetCount)
  const [replyCount, setReplyCount] = React.useState(tweet.replyCount)
  const [showAnalytics, setShowAnalytics] = React.useState(false)
  const [showReplyBox, setShowReplyBox] = React.useState(false)
  const [comments, setComments] = React.useState<PostTweet[]>([])
  const [loadingComments, setLoadingComments] = React.useState(false)
  const [commentsLoaded, setCommentsLoaded] = React.useState(false)
  const [replyText, setReplyText] = React.useState('')
  const [replySending, setReplySending] = React.useState(false)
  const [isEditing, setIsEditing] = React.useState(false)
  const [editText, setEditText] = React.useState(tweet.content)
  const [savingEdit, setSavingEdit] = React.useState(false)
  const [isExpanded, setIsExpanded] = React.useState(false)
  const [busyAction, setBusyAction] = React.useState<string | null>(null)
  const [mountNow] = React.useState(() => Date.now())

  const isoCreatedAt = React.useMemo(() => {
    const d = new Date(tweet.createdAt)
    return Number.isNaN(d.getTime()) ? new Date(mountNow).toISOString() : d.toISOString()
  }, [tweet.createdAt, mountNow])

  const computedRanking = React.useMemo(() => {
    if (tweet.rankFactors && typeof tweet.score === 'number') {
      return {
        factors: tweet.rankFactors,
        score: tweet.score,
        rank: tweet.rank,
      }
    }
    const ageHours = Math.max(0, (mountNow - new Date(isoCreatedAt).getTime()) / (1000 * 60 * 60))
    const recency = Number(Math.exp(-ageHours / 12).toFixed(2))
    const totalEng = likeCount + retweetCount * 2 + replyCount * 1.5
    const engagement = Number(Math.min(1, Math.log10(totalEng + 1) / Math.log10(100)).toFixed(2))
    const social = isAuthor ? 1.0 : 0.5
    const media = tweet.mediaUrls.length > 0 ? 1.0 : 0.0
    const score = Number((recency + engagement * 2.5 + social * 1.5 + media * 0.8).toFixed(3))
    return {
      factors: { recency, engagement, social, media },
      score,
      rank: tweet.rank,
    }
  }, [tweet.rankFactors, tweet.score, tweet.rank, tweet.mediaUrls.length, isoCreatedAt, mountNow, likeCount, retweetCount, replyCount, isAuthor])

  const requireAuth = () => {
    if (!session) {
      toast('Sign in to interact with posts', 'info')
      router.push('/auth/signin')
      return false
    }
    return true
  }

  const handleLike = async () => {
    if (!requireAuth() || busyAction === 'like') return
    const next = !isLiked
    const prevCount = likeCount
    setIsLiked(next)
    setLikeCount(Math.max(0, prevCount + (next ? 1 : -1)))
    setBusyAction('like')

    try {
      if (onLike) {
        await onLike(tweet.id)
      } else {
        const res = await fetch(`/api/tweets/${tweet.id}/like`, { method: 'POST' })
        if (!res.ok) throw new Error('Failed to update like')
        const data = await res.json()
        setIsLiked(Boolean(data.liked))
        if (typeof data.likeCount === 'number') setLikeCount(Math.max(0, data.likeCount))
        window.dispatchEvent(new CustomEvent('xwitter:refresh'))
      }
    } catch {
      setIsLiked(!next)
      setLikeCount(prevCount)
      toast('Could not update like', 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const handleRetweet = async () => {
    if (!requireAuth() || busyAction === 'retweet') return
    const next = !isRetweeted
    const prevCount = retweetCount
    setIsRetweeted(next)
    setRetweetCount(Math.max(0, prevCount + (next ? 1 : -1)))
    setBusyAction('retweet')

    try {
      if (onRetweet) {
        await onRetweet(tweet.id)
      } else {
        const res = await fetch(`/api/tweets/${tweet.id}/retweet`, { method: 'POST' })
        if (!res.ok) throw new Error('Failed to repost')
        const data = await res.json()
        setIsRetweeted(Boolean(data.retweeted))
        if (typeof data.retweetCount === 'number') setRetweetCount(Math.max(0, data.retweetCount))
      }
    } catch {
      setIsRetweeted(!next)
      setRetweetCount(prevCount)
      toast('Could not update repost', 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const handleBookmark = async () => {
    if (!requireAuth() || busyAction === 'bookmark') return
    const next = !isBookmarked
    setIsBookmarked(next)
    setBusyAction('bookmark')

    try {
      if (onBookmark) {
        await onBookmark(tweet.id)
      } else {
        const res = await fetch(`/api/tweets/${tweet.id}/bookmark`, { method: 'POST' })
        if (!res.ok) throw new Error('Failed to bookmark')
        const data = await res.json()
        setIsBookmarked(Boolean(data.bookmarked))
        toast(data.bookmarked ? 'Saved to Bookmarks' : 'Removed from Bookmarks', 'success')
      }
    } catch {
      setIsBookmarked(!next)
      toast('Could not update bookmark', 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const handleShare = async () => {
    if (onShare) {
      onShare(tweet.id)
      return
    }
    const shareUrl = `${window.location.origin}/post/${tweet.id}`
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast('Post link copied to clipboard', 'success')
    } catch {
      toast(shareUrl, 'info')
    }
  }

  const handleCopyEmbed = async () => {
    const embedCode = `<blockquote data-xwitter-post="${tweet.id}"><p>${content}</p>— @${tweet.authorUsername}</blockquote>`
    try {
      await navigator.clipboard.writeText(embedCode)
      toast('Embed snippet copied to clipboard', 'success')
    } catch {
      toast('Could not copy embed snippet', 'error')
    }
  }

  const handleDelete = async () => {
    if (!requireAuth()) return
    try {
      if (onDelete) {
        await onDelete(tweet.id)
      } else {
        const res = await fetch(`/api/tweets/${tweet.id}`, { method: 'DELETE' })
        if (!res.ok) throw new Error('Delete failed')
        toast('Post deleted', 'success')
        router.refresh()
      }
    } catch {
      toast('Could not delete post', 'error')
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editText.trim() || editText.length > MAX_POST_LENGTH) return
    setSavingEdit(true)
    try {
      const res = await fetch(`/api/tweets/${tweet.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editText.trim() }),
      })
      if (!res.ok) throw new Error('Update failed')
      const updated = await res.json()
      setContent(updated.content)
      setIsEditing(false)
      onUpdate?.(updated)
      toast('Post updated', 'success')
    } catch {
      toast('Could not update post', 'error')
    } finally {
      setSavingEdit(false)
    }
  }

  const loadComments = React.useCallback(async () => {
    setLoadingComments(true)
    try {
      const res = await fetch(`/api/tweets/${tweet.id}/reply`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setComments(data.replies || [])
        setCommentsLoaded(true)
      }
    } finally {
      setLoadingComments(false)
    }
  }, [tweet.id])

  const handleToggleComments = () => {
    if (onReply) {
      onReply(tweet.id)
      return
    }
    const next = !showReplyBox
    setShowReplyBox(next)
    if (next) {
      loadComments()
    }
  }

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!requireAuth() || !replyText.trim() || replyText.length > MAX_POST_LENGTH) return
    setReplySending(true)
    try {
      const res = await fetch(`/api/tweets/${tweet.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: replyText.trim() }),
      })
      if (!res.ok) throw new Error('Reply failed')
      const createdReply = await res.json()
      setComments((prev) => [...prev, createdReply])
      setCommentsLoaded(true)
      setReplyCount((c) => c + 1)
      setReplyText('')
      onReplyCreated?.(createdReply)
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
      toast('Comment posted', 'success')
    } catch {
      toast('Could not send comment', 'error')
    } finally {
      setReplySending(false)
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    const res = await fetch(`/api/tweets/${commentId}`, { method: 'DELETE' })
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId))
      setReplyCount((c) => Math.max(0, c - 1))
      toast('Comment deleted', 'info')
    }
  }

  return (
    <article className="group relative border-2 border-black bg-white p-4 sm:p-5 shadow-[4px_4px_0_0_#0a0a0a] transition-shadow">
      {tweet.isRetweet && tweet.retweetedBy && (
        <div className="flex items-center gap-2 text-xs text-neutral-600 mb-2.5 font-head font-bold">
          <Repeat className="h-3.5 w-3.5 text-black flex-shrink-0" />
          <span>
            <Link href={`/@${tweet.retweetedBy.username}`} className="text-black hover:underline">
              {tweet.retweetedBy.displayName}
            </Link>{' '}
            reposted
          </span>
        </div>
      )}

      <div className="flex gap-3">
        <Link href={`/@${tweet.authorUsername}`} className="flex-shrink-0">
          <Avatar className="h-11 w-11 border-2 border-black">
            <AvatarImage src={tweet.authorAvatarUrl || ''} alt={tweet.authorDisplayName} />
            <AvatarFallback>
              {tweet.authorDisplayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Link>

        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <Link
                href={`/@${tweet.authorUsername}`}
                className="font-head font-bold text-black hover:underline truncate"
              >
                {tweet.authorDisplayName}
              </Link>
              {tweet.authorVerified && (
                <Shield className="h-4 w-4 text-black fill-[#01ffcc] flex-shrink-0" aria-label="Verified" />
              )}
              <Link href={`/@${tweet.authorUsername}`} className="text-xs font-mono text-neutral-500 truncate">
                @{tweet.authorUsername}
              </Link>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href={`/post/${tweet.id}`}
                className="text-xs font-mono text-neutral-600 hover:text-black hover:underline px-1.5 py-0.5 bg-[#f4f4f4] border border-black"
              >
                <time dateTime={isoCreatedAt}>{formatRelativeTime(isoCreatedAt)}</time>
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-slate-700"
                    aria-label="Post options"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {isAuthor && (
                    <>
                      <DropdownMenuItem
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={() => {
                          setEditText(content)
                          setIsEditing(true)
                        }}
                      >
                        <Edit2 className="h-4 w-4" />
                        <span>Edit post</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="flex items-center gap-2 text-rose-600 focus:text-rose-600 cursor-pointer"
                        onClick={handleDelete}
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Delete</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={handleShare}>
                    <Copy className="h-4 w-4" />
                    <span>Copy link</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={handleCopyEmbed}>
                    <Code2 className="h-4 w-4" />
                    <span>Embed post</span>
                  </DropdownMenuItem>
                  {!isAuthor && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="flex items-center gap-2 text-rose-600 focus:text-rose-600 cursor-pointer"
                        onClick={() => toast('Post reported for review', 'info')}
                      >
                        <Flag className="h-4 w-4" />
                        <span>Report</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Content or Inline Edit */}
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="mt-2 space-y-2">
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={4}
                maxLength={MAX_POST_LENGTH}
                className="w-full border-2 border-black bg-white p-2.5 text-sm font-medium text-black shadow-[2px_2px_0_0_#000] focus:outline-none focus:bg-[#fffbe6]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-black/60">
                  {editText.length.toLocaleString()} / {MAX_POST_LENGTH.toLocaleString()}
                </span>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={savingEdit}
                    disabled={!editText.trim() || editText.length > MAX_POST_LENGTH}
                  >
                    Save
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="mt-1.5 text-[15px] leading-relaxed text-black whitespace-pre-wrap break-words">
              {content.length > STANDARD_POST_PREVIEW_LENGTH && !isExpanded ? (
                <>
                  {renderSafeContent(`${content.slice(0, STANDARD_POST_PREVIEW_LENGTH).trimEnd()}...`)}
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={() => setIsExpanded(true)}
                      className="text-xs font-head font-bold bg-[#ffdb33] border-2 border-black px-2 py-0.5 shadow-[2px_2px_0_0_#000] hover:bg-[#fae583] cursor-pointer"
                    >
                      Show more
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {renderSafeContent(content)}
                  {content.length > STANDARD_POST_PREVIEW_LENGTH && (
                    <div className="mt-1.5">
                      <button
                        type="button"
                        onClick={() => setIsExpanded(false)}
                        className="text-xs font-head font-bold bg-[#fbfaf5] border-2 border-black px-2 py-0.5 shadow-[2px_2px_0_0_#000] hover:bg-[#fae583] cursor-pointer"
                      >
                        Show less
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Media */}
          {tweet.mediaUrls.length > 0 && (
            <div className="mt-3 overflow-hidden border-2 border-black shadow-[3px_3px_0_0_#000]">
              <div
                className={cn(
                  'grid gap-0.5 bg-black',
                  tweet.mediaUrls.length === 1 && 'grid-cols-1',
                  tweet.mediaUrls.length >= 2 && 'grid-cols-2'
                )}
              >
                {tweet.mediaUrls.map((url, index) => (
                  <div key={index} className="aspect-video overflow-hidden bg-[#fbfaf5]">
                    <img
                      src={url}
                      alt={`Attachment ${index + 1}`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quoted Tweet */}
          {tweet.isQuote && tweet.quotedTweet && (
            <Link
              href={`/post/${tweet.quotedTweet.id}`}
              className="mt-3 block p-3 border-2 border-black bg-[#fbfaf5] shadow-[2px_2px_0_0_#000] hover:bg-[#fae583]/60 transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-head font-bold text-black/70 mb-1">
                <Quote className="h-3 w-3" />
                <span>Quoted post</span>
              </div>
              <div className="flex items-start gap-2">
                <Avatar className="h-6 w-6 border border-black">
                  <AvatarImage src={tweet.quotedTweet.authorAvatarUrl || ''} alt={tweet.quotedTweet.authorDisplayName} />
                  <AvatarFallback className="text-[10px] bg-[#ffdb33] font-bold">
                    {tweet.quotedTweet.authorDisplayName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <span className="font-head font-bold text-sm text-black">{tweet.quotedTweet.authorDisplayName}</span>{' '}
                  <span className="text-xs font-mono font-bold text-black/60">@{tweet.quotedTweet.authorUsername}</span>
                  <p className="text-sm font-medium text-black/85 mt-0.5 line-clamp-3">{tweet.quotedTweet.content}</p>
                </div>
              </div>
            </Link>
          )}

          {/* Ranking Factors Toggle */}
          {showDataStructureViz && (
            <div className="mt-3 pt-2.5 border-t-2 border-black/15">
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs gap-1.5"
                onClick={() => setShowAnalytics((v) => !v)}
              >
                <BarChart2 className="h-3.5 w-3.5" />
                <span>{showAnalytics ? 'Hide Ranking Factors' : 'Show Ranking Factors'}</span>
              </Button>
            </div>
          )}

          {showAnalytics && (
            <div className="mt-2.5 border-2 border-black bg-[#fffbe6] shadow-[2px_2px_0_0_#000] animate-fade-in overflow-hidden">
              <div className="p-3">
                <h4 className="font-head font-bold text-xs uppercase tracking-wider text-black mb-2 flex items-center gap-2">
                  <BarChart2 className="h-3.5 w-3.5" />
                  Skip List Ranking Factors
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="bg-white border-2 border-black px-2 py-1">
                    Recency: <strong>{computedRanking.factors.recency.toFixed(2)}</strong>
                  </div>
                  <div className="bg-white border-2 border-black px-2 py-1">
                    Engage: <strong>{computedRanking.factors.engagement.toFixed(2)}</strong>
                  </div>
                  <div className="bg-white border-2 border-black px-2 py-1">
                    Social: <strong>{computedRanking.factors.social.toFixed(2)}</strong>
                  </div>
                  <div className="bg-white border-2 border-black px-2 py-1">
                    Media: <strong>{computedRanking.factors.media.toFixed(1)}</strong>
                  </div>
                </div>
              </div>
              <div className="bg-black text-white px-3 py-1.5 text-xs font-mono flex items-center justify-between">
                <span>FINAL SCORE: {computedRanking.score.toFixed(3)}</span>
                {typeof computedRanking.rank === 'number' && computedRanking.rank > 0 && (
                  <span className="text-[#ffdb33] font-bold">RANK #{computedRanking.rank}</span>
                )}
              </div>
            </div>
          )}

          {/* Action Bar */}
          <Separator className="my-3" />
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'h-8 px-2.5 rounded gap-1.5 tabular-nums border-2',
                    isLiked
                      ? 'bg-[#ffd2d2] text-black border-black shadow-[2px_2px_0_0_#000]'
                      : 'text-black border-transparent hover:border-black hover:bg-[#ffd2d2]/50'
                  )}
                  onClick={handleLike}
                  aria-label={isLiked ? 'Unlike' : 'Like'}
                  aria-pressed={isLiked}
                >
                  <Heart className={cn('h-4 w-4', isLiked && 'fill-[#e63946] text-[#e63946]')} />
                  <span className="text-xs font-head font-bold">{formatCount(likeCount)}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Like</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'h-8 px-2.5 rounded gap-1.5 tabular-nums border-2',
                    isRetweeted
                      ? 'bg-[#c4ff83] text-black border-black shadow-[2px_2px_0_0_#000]'
                      : 'text-black border-transparent hover:border-black hover:bg-[#c4ff83]/50'
                  )}
                  onClick={handleRetweet}
                  aria-label={isRetweeted ? 'Undo repost' : 'Repost'}
                  aria-pressed={isRetweeted}
                >
                  <Repeat className="h-4 w-4" />
                  <span className="text-xs font-head font-bold">{formatCount(retweetCount)}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Repost</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'h-8 px-2.5 rounded gap-1.5 tabular-nums border-2',
                    showReplyBox
                      ? 'bg-[#fae583] text-black border-black shadow-[2px_2px_0_0_#000]'
                      : 'text-black border-transparent hover:border-black hover:bg-[#fae583]/60'
                  )}
                  onClick={handleToggleComments}
                  aria-label="Comments"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span className="text-xs font-head font-bold">{formatCount(replyCount)}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Comments</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'h-8 px-2.5 rounded border-2',
                    isBookmarked
                      ? 'bg-[#ffdb33] text-black border-black shadow-[2px_2px_0_0_#000]'
                      : 'text-black border-transparent hover:border-black hover:bg-[#ffdb33]/50'
                  )}
                  onClick={handleBookmark}
                  aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark'}
                  aria-pressed={isBookmarked}
                >
                  <Bookmark className={cn('h-4 w-4', isBookmarked && 'fill-black')} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Bookmark</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 rounded border-2 border-transparent hover:border-black hover:bg-[#f4f4f4] text-black"
                  onClick={handleShare}
                  aria-label="Share"
                >
                  <Share2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Copy link</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href={`/post/${tweet.id}`}
                  className="inline-flex items-center gap-1 h-8 px-2.5 border-2 border-black bg-[#f4f4f4] hover:bg-[#ffdb33] text-xs font-head font-bold text-black ml-auto tabular-nums"
                  aria-label="View post details"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{formatCount(tweet.viewCount)}</span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="bottom">Views &amp; thread</TooltipContent>
            </Tooltip>
          </div>

          {/* Inline Comment Section */}
          {showReplyBox && (
            <div className="mt-3 pt-3 border-t-2 border-black space-y-3 animate-fade-in">
              <div className="flex items-center justify-between text-xs font-head font-bold text-black">
                <span>
                  Comments ({commentsLoaded ? comments.length : replyCount})
                </span>
                <div className="flex items-center gap-3">
                  <Link href={`/post/${tweet.id}`} className="underline hover:bg-[#ffdb33] px-1">
                    Full thread
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowReplyBox(false)}
                    className="text-black/60 hover:text-black cursor-pointer"
                    aria-label="Close comments"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Comment list */}
              {loadingComments && comments.length === 0 ? (
                <div className="p-3 bg-[#fbfaf5] border-2 border-black text-xs font-bold text-black/60">
                  Loading comments...
                </div>
              ) : comments.length === 0 ? (
                <div className="p-3 bg-[#fbfaf5] border-2 border-dashed border-black text-xs font-medium text-black/60">
                  No comments yet. Be the first to comment!
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="p-2.5 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000] flex items-start gap-2.5"
                    >
                      <Link href={`/@${comment.authorUsername}`} className="shrink-0">
                        <Avatar className="h-7 w-7 border-2 border-black">
                          <AvatarImage src={comment.authorAvatarUrl || ''} alt={comment.authorDisplayName} />
                          <AvatarFallback className="text-[11px] bg-[#ffdb33] font-bold">
                            {comment.authorDisplayName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap text-xs">
                            <Link
                              href={`/@${comment.authorUsername}`}
                              className="font-head font-bold text-black hover:underline"
                            >
                              {comment.authorDisplayName}
                            </Link>
                            <span className="font-mono text-black/60">@{comment.authorUsername}</span>
                            <span className="text-black/40">·</span>
                            <span className="text-[11px] text-black/60">
                              {formatRelativeTime(comment.createdAt)}
                            </span>
                          </div>
                          {comment.authorId === currentUserId && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              className="text-black/50 hover:text-[#e63946] cursor-pointer"
                              aria-label="Delete comment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="mt-1 text-xs sm:text-sm text-black leading-snug whitespace-pre-wrap break-words">
                          {renderSafeContent(comment.content)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Comment input form */}
              {session ? (
                <form onSubmit={handleReplySubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    maxLength={MAX_POST_LENGTH}
                    placeholder={`Comment on @${tweet.authorUsername}'s post...`}
                    className="flex-1 bg-white border-2 border-black px-3 py-1.5 text-sm font-medium shadow-[2px_2px_0_0_#000] focus:outline-none focus:bg-[#fffbe6]"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={replySending}
                    disabled={!replyText.trim()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Reply
                  </Button>
                </form>
              ) : (
                <div className="p-2.5 bg-[#fae583] border-2 border-black text-xs font-bold flex items-center justify-between">
                  <span>Want to join the discussion?</span>
                  <Link href="/auth/signin" className="underline">
                    Sign in to comment
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

export function PostSkeleton() {
  return (
    <article className="border-2 border-black bg-white p-4 shadow-[4px_4px_0_0_#0a0a0a] animate-pulse">
      <div className="flex gap-3">
        <div className="h-11 w-11 rounded-full bg-neutral-200 border-2 border-black" />
        <div className="flex-1 space-y-3">
          <div className="h-4 w-36 bg-neutral-200" />
          <div className="h-4 w-full bg-neutral-200" />
          <div className="h-4 w-3/4 bg-neutral-200" />
        </div>
      </div>
    </article>
  )
}

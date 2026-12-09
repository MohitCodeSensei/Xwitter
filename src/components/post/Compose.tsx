'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import {
  Image as ImageIcon,
  Smile,
  MapPin,
  Hash,
  BarChart2,
  Globe,
  X,
  Send,
  Bold,
  Italic,
  Strikethrough,
  Code,
  Link2,
  List,
  Quote,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip'
import { Card, CardContent } from '@/components/ui/Card'
import { Separator } from '@/components/ui/Separator'
import { Badge } from '@/components/ui/Badge'
import { useToast } from '@/components/ui/Toast'
import { cn, MAX_POST_LENGTH } from '@/lib/utils'
import type { PostTweet } from './Post'

const QUICK_EMOJIS = ['🚀', '🔥', '💡', '⚡', '🎯', '🧠', '✨', '📊', '💻', '👍']

const FORMAT_TOOLS = [
  { id: 'bold', icon: Bold, label: 'Bold', before: '**', after: '**', placeholder: 'bold' },
  { id: 'italic', icon: Italic, label: 'Italic', before: '_', after: '_', placeholder: 'italic' },
  { id: 'strike', icon: Strikethrough, label: 'Strikethrough', before: '~~', after: '~~', placeholder: 'text' },
  { id: 'code', icon: Code, label: 'Code', before: '`', after: '`', placeholder: 'code' },
  { id: 'link', icon: Link2, label: 'Link', before: 'https://', after: '', placeholder: '' },
  { id: 'list', icon: List, label: 'List', before: '\n- ', after: '', placeholder: '' },
  { id: 'quote', icon: Quote, label: 'Quote', before: '\n> ', after: '', placeholder: '' },
] as const

interface ComposeProps {
  initialText?: string
  replyTo?: {
    id: string
    username: string
    displayName: string
  }
  onClose?: () => void
  onSuccess?: (tweet: PostTweet) => void
}

const VISIBILITY_LABELS = {
  everyone: 'Everyone',
  following: 'People you follow',
  mentioned: 'Only mentioned',
} as const

export function Compose({ initialText = '', replyTo, onClose, onSuccess }: ComposeProps) {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [content, setContent] = React.useState(initialText)
  const [media, setMedia] = React.useState<File[]>([])
  const [mediaPreviews, setMediaPreviews] = React.useState<string[]>([])
  const [replyVisibility, setReplyVisibility] = React.useState<'everyone' | 'following' | 'mentioned'>('everyone')
  const [isPosting, setIsPosting] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [showEmojiPicker, setShowEmojiPicker] = React.useState(false)
  const [locationTag, setLocationTag] = React.useState('')
  const [showLocation, setShowLocation] = React.useState(false)
  const [showPoll, setShowPoll] = React.useState(false)
  const [pollA, setPollA] = React.useState('')
  const [pollB, setPollB] = React.useState('')

  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const maxChars = MAX_POST_LENGTH
  const isReply = !!replyTo
  const finalContentPreview = React.useMemo(() => {
    let text = content
    if (showLocation && locationTag.trim()) {
      text += `\n📍 ${locationTag.trim()}`
    }
    if (showPoll && pollA.trim() && pollB.trim()) {
      text += `\n📊 Poll: ${pollA.trim()} vs ${pollB.trim()}`
    }
    return text
  }, [content, showLocation, locationTag, showPoll, pollA, pollB])

  const charCount = finalContentPreview.length
  const canPost = finalContentPreview.trim().length > 0 && charCount <= maxChars && !isPosting

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current
    if (!el) {
      setContent((prev) => `${prev}${before}${placeholder}${after}`)
      return
    }
    const start = el.selectionStart ?? content.length
    const end = el.selectionEnd ?? content.length
    const selected = content.slice(start, end) || placeholder
    const next = content.slice(0, start) + before + selected + after + content.slice(end)
    setContent(next)
    requestAnimationFrame(() => {
      el.focus()
      const cursorPos = start + before.length + selected.length
      el.setSelectionRange(cursorPos, cursorPos)
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canPost || !session) return

    setErrorMsg(null)
    setIsPosting(true)
    try {
      const formData = new FormData()
      formData.append('content', finalContentPreview.trim())
      formData.append('replyVisibility', replyVisibility)
      if (replyTo?.id) formData.append('parentId', replyTo.id)
      media.forEach((file) => formData.append('media', file))

      const response = await fetch('/api/tweets', {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Failed to publish post')
      }

      toast(isReply ? 'Reply published' : 'Post published', 'success')
      setContent('')
      setMedia([])
      setMediaPreviews([])
      setShowPoll(false)
      setShowLocation(false)
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))

      if (onSuccess) {
        onSuccess(data)
      }
      if (onClose) {
        onClose()
      } else if (!onSuccess) {
        router.push('/')
        router.refresh()
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to publish post'
      setErrorMsg(msg)
      toast(msg, 'error')
    } finally {
      setIsPosting(false)
    }
  }

  const handleMediaSelect = (files: FileList) => {
    const remaining = Math.max(0, 4 - media.length)
    const chosen = Array.from(files).slice(0, remaining)
    const valid = chosen.filter((f) => f.type.startsWith('image/') && f.size <= 2 * 1024 * 1024)
    if (valid.length < chosen.length) {
      toast('Only images under 2MB are supported', 'info')
    }
    const newPreviews = valid.map((file) => URL.createObjectURL(file))
    setMedia((prev) => [...prev, ...valid])
    setMediaPreviews((prev) => [...prev, ...newPreviews])
  }

  const removeMedia = (index: number) => {
    URL.revokeObjectURL(mediaPreviews[index])
    setMedia((prev) => prev.filter((_, i) => i !== index))
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index))
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  if (!session) return null

  return (
    <div className="border-2 border-black bg-white shadow-[4px_4px_0_0_#0a0a0a]">
      <div className="flex items-start justify-between p-4 border-b-2 border-black bg-[#fffbe6]">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <Avatar className="h-10 w-10 flex-shrink-0 border-2 border-black">
            <AvatarImage src={session.user?.avatarUrl || ''} alt={session.user?.displayName || ''} />
            <AvatarFallback className="bg-[#ffdb33] text-black font-bold">
              {session.user?.displayName?.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            {isReply && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-black/70 mb-1">
                <span>Replying to</span>
                <Link href={`/@${replyTo?.username}`} className="font-bold text-black underline">
                  @{replyTo?.username}
                </Link>
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-head font-bold text-black">{session.user?.displayName}</span>
              <span className="text-sm font-mono text-black/60">@{session.user?.username}</span>
              {session.user?.isVerified && <Badge variant="verified">Verified</Badge>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 ml-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 h-8 px-3">
                <Globe className="h-3.5 w-3.5 text-black" />
                <span className="text-xs font-bold">{VISIBILITY_LABELS[replyVisibility]}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Who can reply?</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setReplyVisibility('everyone')}>Everyone</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setReplyVisibility('following')}>People you follow</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setReplyVisibility('mentioned')}>Only mentioned</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {onClose && (
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="p-4 space-y-3">
          {errorMsg && (
            <div className="p-2.5 bg-[#ffd2d2] border-2 border-black text-xs font-bold text-black" role="alert">
              {errorMsg}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isReply ? `Reply to @${replyTo?.username}...` : "What's happening? Use #hashtags or @mentions"}
            maxLength={maxChars}
            className="w-full min-h-[120px] max-h-[360px] resize-y border-0 bg-transparent text-base font-medium text-black placeholder:text-black/40 focus:outline-none leading-relaxed"
            aria-label={isReply ? `Reply to @${replyTo?.username}` : 'Compose new post'}
            spellCheck
          />

          {showLocation && (
            <div className="flex items-center gap-2 p-2 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000]">
              <MapPin className="h-4 w-4 text-black shrink-0" />
              <input
                type="text"
                value={locationTag}
                onChange={(e) => setLocationTag(e.target.value)}
                placeholder="Add location (e.g. San Francisco)"
                className="flex-1 bg-transparent text-sm font-medium text-black focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setShowLocation(false)
                  setLocationTag('')
                }}
                aria-label="Remove location"
                className="cursor-pointer"
              >
                <X className="h-4 w-4 text-black/60 hover:text-black" />
              </button>
            </div>
          )}

          {showPoll && (
            <div className="p-3 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000] space-y-2">
              <div className="flex items-center justify-between text-xs font-head font-bold text-black">
                <span>Poll options</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPoll(false)
                    setPollA('')
                    setPollB('')
                  }}
                  aria-label="Remove poll"
                  className="cursor-pointer"
                >
                  <X className="h-4 w-4 text-black/60 hover:text-black" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={pollA}
                  onChange={(e) => setPollA(e.target.value)}
                  placeholder="Option 1"
                  className="border-2 border-black bg-white px-2.5 py-1.5 text-sm font-medium focus:outline-none focus:bg-[#fffbe6]"
                />
                <input
                  type="text"
                  value={pollB}
                  onChange={(e) => setPollB(e.target.value)}
                  placeholder="Option 2"
                  className="border-2 border-black bg-white px-2.5 py-1.5 text-sm font-medium focus:outline-none focus:bg-[#fffbe6]"
                />
              </div>
            </div>
          )}

          {showEmojiPicker && (
            <div className="flex flex-wrap gap-1.5 p-2 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000]">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertSnippet(emoji)}
                  className="h-8 w-8 border border-transparent hover:border-black hover:bg-[#ffdb33] text-lg flex items-center justify-center transition-colors cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {mediaPreviews.length > 0 && (
          <div className="px-4 pb-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {mediaPreviews.map((preview, index) => (
                <div key={index} className="relative flex-shrink-0 h-28 w-28 overflow-hidden border-2 border-black shadow-[2px_2px_0_0_#000]">
                  <img src={preview} alt={`Preview ${index + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    className="absolute top-1 right-1 h-6 w-6 border-2 border-black bg-white flex items-center justify-center shadow-[1px_1px_0_0_#000] cursor-pointer"
                    onClick={() => removeMedia(index)}
                    aria-label="Remove media"
                  >
                    <X className="h-3.5 w-3.5 text-black" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => e.target.files && handleMediaSelect(e.target.files)}
          className="hidden"
        />

        <Separator />
        <div className="flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="flex items-center gap-0.5">
            {FORMAT_TOOLS.map((tool) => (
              <Tooltip key={tool.id}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-black/70 hover:text-black hover:bg-[#fae583]"
                    type="button"
                    onClick={() => insertSnippet(tool.before, tool.after, tool.placeholder)}
                    aria-label={tool.label}
                  >
                    <tool.icon className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{tool.label}</TooltipContent>
              </Tooltip>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-black/70 hover:text-black hover:bg-[#fae583]"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Add image"
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Add image</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn('h-8 w-8', showEmojiPicker ? 'text-black bg-[#ffdb33] border-2 border-black' : 'text-black/70 hover:bg-[#fae583]')}
                  type="button"
                  onClick={() => setShowEmojiPicker((v) => !v)}
                  aria-label="Add emoji"
                >
                  <Smile className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Emoji</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn('h-8 w-8', showLocation ? 'text-black bg-[#ffdb33] border-2 border-black' : 'text-black/70 hover:bg-[#fae583]')}
                  type="button"
                  onClick={() => setShowLocation((v) => !v)}
                  aria-label="Add location"
                >
                  <MapPin className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Location</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-black/70 hover:text-black hover:bg-[#fae583]"
                  type="button"
                  onClick={() => insertSnippet(' #')}
                  aria-label="Add hashtag"
                >
                  <Hash className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Hashtag</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn('h-8 w-8', showPoll ? 'text-black bg-[#ffdb33] border-2 border-black' : 'text-black/70 hover:bg-[#fae583]')}
                  type="button"
                  onClick={() => setShowPoll((v) => !v)}
                  aria-label="Add poll"
                >
                  <BarChart2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Poll</TooltipContent>
            </Tooltip>
          </div>
        </div>

        <Separator />
        <div className="flex items-center justify-between p-3 bg-[#fbfaf5]">
          <div
            className={cn(
              'text-xs font-mono font-bold tabular-nums',
              charCount > maxChars ? 'text-[#e63946]' : charCount > maxChars * 0.85 ? 'text-black bg-[#ffdb33] px-1.5 border border-black' : 'text-black/60'
            )}
          >
            {charCount.toLocaleString()} / {maxChars.toLocaleString()}
          </div>
          <Button type="submit" variant="primary" size="default" disabled={!canPost} isLoading={isPosting}>
            <Send className="h-4 w-4" />
            <span>{isReply ? 'Reply' : 'Post'}</span>
          </Button>
        </div>
      </form>
    </div>
  )
}

export function InlineCompose({ onPostCreated }: { onPostCreated?: (tweet: PostTweet) => void }) {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [expanded, setExpanded] = React.useState(false)
  const [content, setContent] = React.useState('')
  const [media, setMedia] = React.useState<File[]>([])
  const [mediaPreviews, setMediaPreviews] = React.useState<string[]>([])
  const [showEmoji, setShowEmoji] = React.useState(false)
  const [posting, setPosting] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)

  if (!session) return null

  const handleMedia = (files: FileList) => {
    const valid = Array.from(files)
      .slice(0, 4 - media.length)
      .filter((f) => f.type.startsWith('image/') && f.size <= 2 * 1024 * 1024)
    if (valid.length === 0) {
      toast('Select images up to 2MB each', 'info')
      return
    }
    setMedia((prev) => [...prev, ...valid])
    setMediaPreviews((prev) => [...prev, ...valid.map((f) => URL.createObjectURL(f))])
    setExpanded(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim() || content.length > MAX_POST_LENGTH || posting) return
    setPosting(true)
    try {
      const formData = new FormData()
      formData.append('content', content.trim())
      media.forEach((f) => formData.append('media', f))
      const res = await fetch('/api/tweets', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to post')

      setContent('')
      setMedia([])
      setMediaPreviews([])
      setShowEmoji(false)
      setExpanded(false)
      toast('Post published!', 'success')
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
      if (onPostCreated) {
        onPostCreated(data)
      } else {
        router.refresh()
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to post', 'error')
    } finally {
      setPosting(false)
    }
  }

  return (
    <Card className="overflow-hidden mb-5">
      <CardContent className="p-4 pt-4">
        <form onSubmit={handleSubmit} className="flex items-start gap-3">
          <Avatar className="h-10 w-10 flex-shrink-0 border-2 border-black">
            <AvatarImage src={session.user?.avatarUrl || ''} alt={session.user?.displayName || ''} />
            <AvatarFallback>
              {session.user?.displayName?.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onFocus={() => setExpanded(true)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  handleSubmit(e)
                }
              }}
              placeholder="What's happening? Use #hashtags or @mentions..."
              className="w-full bg-transparent border-0 resize-y text-base font-medium text-black placeholder:text-black/40 focus:outline-none min-h-[48px] max-h-[320px]"
              rows={expanded ? 4 : 2}
              maxLength={MAX_POST_LENGTH}
            />

            {mediaPreviews.length > 0 && (
              <div className="flex gap-2 mt-2 overflow-x-auto pb-1">
                {mediaPreviews.map((src, i) => (
                  <div key={i} className="relative h-20 w-20 overflow-hidden border-2 border-black shadow-[2px_2px_0_0_#000] shrink-0">
                    <img src={src} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(src)
                        setMedia((p) => p.filter((_, idx) => idx !== i))
                        setMediaPreviews((p) => p.filter((_, idx) => idx !== i))
                      }}
                      className="absolute top-1 right-1 h-5 w-5 border border-black bg-white flex items-center justify-center cursor-pointer"
                      aria-label="Remove image"
                    >
                      <X className="h-3 w-3 text-black" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showEmoji && (
              <div className="flex flex-wrap gap-1 mt-2 p-2 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000]">
                {QUICK_EMOJIS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setContent((c) => `${c}${e}`)}
                    className="h-7 w-7 border border-transparent hover:border-black hover:bg-[#ffdb33] text-base cursor-pointer"
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleMedia(e.target.files)}
            />

            {(expanded || content.length > 0) && (
              <div className="mt-3 flex items-center justify-between pt-3 border-t-2 border-black/15">
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-black/70 hover:text-black hover:bg-[#fae583]"
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Add image"
                  >
                    <ImageIcon className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-black/70 hover:text-black hover:bg-[#fae583]"
                    type="button"
                    onClick={() => setShowEmoji((v) => !v)}
                    aria-label="Add emoji"
                  >
                    <Smile className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-black/70 hover:text-black hover:bg-[#fae583]"
                    type="button"
                    onClick={() => setContent((c) => `${c}${c.endsWith(' ') || c === '' ? '#' : ' #'}`)}
                    aria-label="Add hashtag"
                  >
                    <Hash className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex items-center gap-3">
                  <span className={cn('text-xs font-mono font-bold tabular-nums', content.length > MAX_POST_LENGTH * 0.9 ? 'bg-[#ffdb33] px-1 border border-black text-black' : 'text-black/60')}>
                    {content.length.toLocaleString()}/{MAX_POST_LENGTH.toLocaleString()}
                  </span>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!content.trim() || content.length > MAX_POST_LENGTH}
                    isLoading={posting}
                  >
                    Post
                  </Button>
                </div>
              </div>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

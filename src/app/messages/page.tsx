'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { MessageSquare, Plus, Search, Send, Shield, Link2, ArrowUpRight, UserPlus } from 'lucide-react'
import { formatRelativeTime, cn } from '@/lib/utils'

interface Participant {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  isVerified: boolean
}

interface ConversationSummary {
  id: string
  participants: Participant[]
  lastMessage: {
    id: string
    content: string
    senderId: string
    createdAt: string
  } | null
  unread: number
  updatedAt: string
}

interface DirectMsg {
  id: string
  content: string
  senderId: string
  sender: {
    id: string
    username: string
    displayName: string
    avatarUrl: string | null
  }
  createdAt: string
}

export default function MessagesPage({ initialConversationId }: { initialConversationId?: string }) {
  const { data: session, status } = useSession()
  const { toast } = useToast()
  const [conversations, setConversations] = React.useState<ConversationSummary[]>([])
  const [availableUsers, setAvailableUsers] = React.useState<Participant[]>([])
  const [activeId, setActiveId] = React.useState<string | null>(initialConversationId || null)
  const [messages, setMessages] = React.useState<DirectMsg[]>([])
  const [searchTerm, setSearchTerm] = React.useState('')
  const [messageInput, setMessageInput] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const [loadingConvos, setLoadingConvos] = React.useState(true)
  const [loadingMsgs, setLoadingMsgs] = React.useState(false)
  const [newChatOpen, setNewChatOpen] = React.useState(false)
  const [recipientInput, setRecipientInput] = React.useState('')
  const handledInviteRef = React.useRef(false)

  const loadConversations = React.useCallback(async (userFilter = '') => {
    if (status !== 'authenticated') return
    try {
      const qs = userFilter ? `?q=${encodeURIComponent(userFilter)}` : ''
      const res = await fetch(`/api/messages${qs}`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setConversations(data.conversations || [])
        setAvailableUsers(data.availableUsers || [])
        setActiveId((prev) => {
          if (prev) return prev
          if (initialConversationId) return initialConversationId
          return data.conversations?.[0]?.id || null
        })
      }
    } finally {
      setLoadingConvos(false)
    }
  }, [status, initialConversationId])

  React.useEffect(() => {
    loadConversations()
  }, [loadConversations])

  // Auto-open or connect when visiting /messages?add=<username> or /messages?to=<username>
  React.useEffect(() => {
    if (status !== 'authenticated' || handledInviteRef.current) return
    const params = new URLSearchParams(window.location.search)
    const addTarget = params.get('add')
    const toTarget = params.get('to')
    const target = addTarget || toTarget
    if (!target) return

    handledInviteRef.current = true
    const cleanTarget = target.replace(/^@/, '').trim()
    if (!cleanTarget) return

    fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipientUsername: cleanTarget,
        connect: Boolean(addTarget),
      }),
    })
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Could not open chat')
        await loadConversations()
        setActiveId(data.conversationId)
        toast(
          addTarget
            ? `Added @${cleanTarget} via link — chat opened!`
            : `Chat opened with @${cleanTarget}`,
          'success'
        )
        window.dispatchEvent(new CustomEvent('xwitter:refresh'))
      })
      .catch((err) => {
        toast(err instanceof Error ? err.message : 'Failed to connect user', 'error')
      })
      .finally(() => {
        window.history.replaceState(null, '', '/messages')
      })
  }, [status, loadConversations, toast])

  // Load messages for selected thread
  React.useEffect(() => {
    if (!activeId || status !== 'authenticated') return
    let active = true
    const fetchThread = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      fetch(`/api/messages/${activeId}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data) return
          setMessages(data.messages || [])
          setConversations((prev) =>
            prev.map((c) => (c.id === activeId ? { ...c, unread: 0 } : c))
          )
          window.dispatchEvent(new CustomEvent('xwitter:refresh'))
        })
        .finally(() => {
          if (active) setLoadingMsgs(false)
        })
    }
    fetchThread()
    const msgTimer = setInterval(fetchThread, 3500)
    return () => {
      active = false
      clearInterval(msgTimer)
    }
  }, [activeId, status])

  // Poll conversation list for unread badges & new threads
  React.useEffect(() => {
    if (status !== 'authenticated') return
    const convoTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      loadConversations()
    }, 5000)
    return () => clearInterval(convoTimer)
  }, [status, loadConversations])

  // Live filter users when typing inside New Message dialog
  React.useEffect(() => {
    if (!newChatOpen || status !== 'authenticated') return
    const t = setTimeout(() => {
      loadConversations(recipientInput.trim())
    }, 200)
    return () => clearTimeout(t)
  }, [newChatOpen, recipientInput, status, loadConversations])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeId || !messageInput.trim() || sending) return
    setSending(true)
    try {
      const res = await fetch(`/api/messages/${activeId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: messageInput.trim() }),
      })
      if (!res.ok) throw new Error('Failed to send')
      const created: DirectMsg = await res.json()
      setMessages((prev) => [...prev, created])
      setMessageInput('')
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeId
            ? {
                ...c,
                lastMessage: {
                  id: created.id,
                  content: created.content,
                  senderId: created.senderId,
                  createdAt: created.createdAt,
                },
                updatedAt: created.createdAt,
              }
            : c
        )
      )
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
    } catch {
      toast('Could not send message', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleStartConversation = async (usernameOrLink: string, connect = false) => {
    const clean = usernameOrLink.trim()
    if (!clean) return
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientUsername: clean, connect }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not start conversation')
      setNewChatOpen(false)
      setRecipientInput('')
      await loadConversations()
      setActiveId(data.conversationId)
      window.dispatchEvent(new CustomEvent('xwitter:refresh'))
      toast(`Chat ready with @${data.recipient?.username || clean.replace(/^@/, '')}`, 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to start chat', 'error')
    }
  }

  const handleCopyInviteLink = async () => {
    if (!session?.user?.username) return
    const inviteUrl = `${window.location.origin}/messages?add=${encodeURIComponent(session.user.username)}`
    try {
      await navigator.clipboard.writeText(inviteUrl)
      toast('Your personal add/message link copied!', 'success')
    } catch {
      toast(inviteUrl, 'info')
    }
  }

  const filteredConversations = searchTerm.trim()
    ? conversations.filter((c) =>
        c.participants.some(
          (p) =>
            p.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.username.toLowerCase().includes(searchTerm.toLowerCase())
        )
      )
    : conversations

  const activeConvo = conversations.find((c) => c.id === activeId)
  const peer = activeConvo?.participants[0]

  return (
    <MainLayout showRightSidebar={false}>
      <div className="border-2 border-black bg-white overflow-hidden shadow-[4px_4px_0_0_#0a0a0a] grid grid-cols-1 md:grid-cols-[330px_1fr] h-[calc(100vh-8rem)] min-h-[500px]">
        {/* Conversation List */}
        <div className="border-r-2 border-black flex flex-col min-h-0">
          <div className="p-3.5 border-b-2 border-black bg-[#fffbe6] flex items-center justify-between gap-2">
            <h1 className="font-head text-lg font-bold text-black">Messages</h1>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={handleCopyInviteLink}
                title="Copy your shareable add-me-to-chat link"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Invite Link</span>
              </Button>
              <Button
                variant="primary"
                size="icon"
                className="h-8 w-8"
                onClick={() => setNewChatOpen(true)}
                aria-label="New message"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="p-2.5 border-b-2 border-black">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search conversations"
                className="w-full pl-9 pr-3 py-2 text-sm border-2 border-black rounded bg-white focus:outline-none focus:bg-[#fffbe6]"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y-2 divide-black">
            {loadingConvos ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 bg-[#fbfaf5] border-2 border-black animate-pulse" />
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-sm font-medium text-black/70">
                No conversations yet. Click <strong>+</strong> to add someone by link or @username!
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const p = conv.participants[0]
                if (!p) return null
                const isSelected = conv.id === activeId
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setLoadingMsgs(true)
                      setActiveId(conv.id)
                    }}
                    className={cn(
                      'w-full text-left p-3.5 hover:bg-[#fae583]/60 transition-colors flex items-start gap-3 cursor-pointer',
                      isSelected && 'bg-[#ffdb33]'
                    )}
                  >
                    <Avatar className="h-11 w-11 border-2 border-black shrink-0">
                      <AvatarImage src={p.avatarUrl || ''} alt={p.displayName} />
                      <AvatarFallback className="bg-[#ffdb33] text-black font-bold">
                        {p.displayName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-head font-bold text-sm text-black truncate">{p.displayName}</span>
                        {conv.lastMessage && (
                          <span className="text-[11px] font-mono font-bold text-black/60 shrink-0">
                            {formatRelativeTime(conv.lastMessage.createdAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-black/75 truncate mt-0.5">
                        {conv.lastMessage ? conv.lastMessage.content : `@${p.username}`}
                      </p>
                    </div>
                    {conv.unread > 0 && <Badge variant="destructive">{conv.unread}</Badge>}
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Chat Window */}
        <div className="flex flex-col min-h-0 bg-[#fbfaf5]">
          {!activeId || !peer ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="text-center max-w-sm">
                <MessageSquare className="h-12 w-12 text-black/40 mx-auto mb-3" />
                <h2 className="font-head text-lg font-bold text-black mb-1">No conversation selected</h2>
                <p className="text-sm font-medium text-black/70 mb-4">
                  Start a direct message by typing any @username or pasting someone&apos;s invite link.
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <Button variant="outline" onClick={handleCopyInviteLink}>
                    <Link2 className="h-4 w-4" />
                    <span>Copy Invite Link</span>
                  </Button>
                  <Button variant="primary" onClick={() => setNewChatOpen(true)}>
                    <Plus className="h-4 w-4" />
                    <span>New Message</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 bg-white border-b-2 border-black flex items-center justify-between">
                <Link href={`/@${peer.username}`} className="flex items-center gap-3 group">
                  <Avatar className="h-9 w-9 border-2 border-black">
                    <AvatarImage src={peer.avatarUrl || ''} alt={peer.displayName} />
                    <AvatarFallback className="bg-[#ffdb33] text-black font-bold">
                      {peer.displayName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="flex items-center gap-1 font-head font-bold text-sm text-black group-hover:underline">
                      <span>{peer.displayName}</span>
                      {peer.isVerified && <Shield className="h-3.5 w-3.5 text-black" />}
                    </div>
                    <p className="text-xs font-mono font-bold text-black/60">@{peer.username}</p>
                  </div>
                </Link>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/@${peer.username}`}>
                    <span>Profile</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {loadingMsgs ? (
                  <p className="text-sm font-bold text-black/60 text-center py-6">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="text-sm font-bold text-black/60 text-center py-6">
                    Say hello to @{peer.username}!
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === session?.user?.id
                    return (
                      <div key={m.id} className={cn('flex', isMine ? 'justify-end' : 'justify-start')}>
                        <div
                          className={cn(
                            'max-w-[75%] border-2 border-black px-4 py-2.5 text-sm shadow-[2px_2px_0_0_#000]',
                            isMine ? 'bg-[#ffdb33] text-black' : 'bg-white text-black'
                          )}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.content}</p>
                          <p className="text-[10px] mt-1 font-mono text-neutral-600 text-right">
                            {formatRelativeTime(m.createdAt)}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="p-3 bg-white border-t-2 border-black flex gap-2">
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Message @${peer.username}...`}
                  className="flex-1 rounded border-2 border-black px-4 py-2 text-sm bg-white focus:outline-none focus:bg-[#fffbe6]"
                />
                <Button type="submit" variant="primary" disabled={!messageInput.trim()} isLoading={sending}>
                  <Send className="h-4 w-4" />
                  <span>Send</span>
                </Button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* New Message / Add via Link Dialog */}
      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Message or Add User</DialogTitle>
            <DialogDescription>
              Enter a @username, search by name, or paste a user&apos;s invite link.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const looksLikeLink = recipientInput.includes('add=') || recipientInput.includes('/@')
              handleStartConversation(recipientInput, looksLikeLink)
            }}
            className="space-y-4"
          >
            <Input
              placeholder="@username or invite link (e.g. .../messages?add=alice)"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
              leftIcon={<UserPlus className="h-4 w-4" />}
            />
            {availableUsers.length > 0 && (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                <p className="text-xs font-head font-bold text-black/70 uppercase tracking-wider">
                  {recipientInput.trim() ? 'Matching Profiles' : 'Registered Users'}
                </p>
                {availableUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 p-2 border-2 border-black bg-[#fbfaf5] hover:bg-[#fae583]/60 transition-colors"
                  >
                    <Link
                      href={`/@${u.username}`}
                      onClick={() => setNewChatOpen(false)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 group"
                    >
                      <Avatar className="h-8 w-8 border-2 border-black shrink-0">
                        <AvatarImage src={u.avatarUrl || ''} alt={u.displayName} />
                        <AvatarFallback className="text-xs bg-[#ffdb33] text-black font-bold">
                          {u.displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-sm font-head font-bold text-black truncate group-hover:underline">
                          {u.displayName}
                        </p>
                        <p className="text-xs font-mono text-black/60 truncate">@{u.username}</p>
                      </div>
                    </Link>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="h-7 px-2.5 text-xs shrink-0"
                      onClick={() => handleStartConversation(u.username)}
                    >
                      Chat
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setNewChatOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={!recipientInput.trim()}>
                Open Chat
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </MainLayout>
  )
}

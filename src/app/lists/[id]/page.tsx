'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Post, type PostTweet } from '@/components/post/Post'
import { useToast } from '@/components/ui/Toast'
import { ArrowLeft, Lock, Trash2, UserPlus, UserMinus } from 'lucide-react'

interface ListMemberUser {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  isVerified: boolean
  bio: string | null
}

interface ListDetail {
  id: string
  name: string
  description: string | null
  isPrivate: boolean
  isOwner: boolean
  owner: { id: string; username: string; displayName: string }
  members: ListMemberUser[]
}

export default function ListDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const { toast } = useToast()
  const [list, setList] = React.useState<ListDetail | null>(null)
  const [tweets, setTweets] = React.useState<PostTweet[]>([])
  const [loading, setLoading] = React.useState(true)
  const [usernameInput, setUsernameInput] = React.useState('')
  const [adding, setAdding] = React.useState(false)

  const loadList = React.useCallback(async () => {
    if (!params?.id) return
    try {
      const res = await fetch(`/api/lists/${params.id}`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setList(data.list)
        setTweets(data.tweets || [])
      }
    } finally {
      setLoading(false)
    }
  }, [params?.id])

  React.useEffect(() => {
    loadList()
  }, [loadList])

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!usernameInput.trim() || !list) return
    setAdding(true)
    try {
      const res = await fetch(`/api/lists/${list.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput.trim(), action: 'add' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not add user')
      setUsernameInput('')
      toast(`Added @${data.user.username} to list`, 'success')
      loadList()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to add member', 'error')
    } finally {
      setAdding(false)
    }
  }

  const handleRemoveMember = async (username: string) => {
    if (!list) return
    const res = await fetch(`/api/lists/${list.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, action: 'remove' }),
    })
    if (res.ok) {
      toast(`Removed @${username}`, 'info')
      loadList()
    }
  }

  const handleDeleteList = async () => {
    if (!list) return
    const res = await fetch(`/api/lists/${list.id}`, { method: 'DELETE' })
    if (res.ok) {
      toast('List deleted', 'info')
      router.push('/lists')
    }
  }

  return (
    <MainLayout>
      <div className="mb-4">
        <Link href="/lists" className="inline-flex items-center gap-1.5 text-sm font-bold text-black hover:underline">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Lists</span>
        </Link>
      </div>

      {loading ? (
        <div className="h-48 bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] animate-pulse" />
      ) : !list ? (
        <Card>
          <CardContent className="p-8 text-center font-medium text-black/70">List not found.</CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-2xl">{list.name}</CardTitle>
                  {list.isPrivate && <Lock className="h-4 w-4 text-black/70" />}
                </div>
                {list.description && <p className="text-sm font-medium text-black/80 mt-1">{list.description}</p>}
                <p className="text-xs font-mono font-bold text-black/60 mt-2">
                  Curated by @{list.owner.username} · {list.members.length} members
                </p>
              </div>
              {list.isOwner && (
                <Button variant="destructive" size="sm" onClick={handleDeleteList}>
                  <Trash2 className="h-4 w-4" />
                  <span>Delete</span>
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {list.isOwner && (
                <form onSubmit={handleAddMember} className="flex gap-2">
                  <Input
                    placeholder="Add member by @username..."
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                  />
                  <Button type="submit" variant="primary" isLoading={adding} disabled={!usernameInput.trim()}>
                    <UserPlus className="h-4 w-4" />
                    <span>Add</span>
                  </Button>
                </form>
              )}

              {list.members.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {list.members.map((m) => (
                    <div
                      key={m.id}
                      className="inline-flex items-center gap-2 border-2 border-black bg-[#fae583] shadow-[2px_2px_0_0_#000] pl-1.5 pr-2.5 py-1 text-xs"
                    >
                      <Avatar className="h-5 w-5 border border-black">
                        <AvatarImage src={m.avatarUrl || ''} alt={m.displayName} />
                        <AvatarFallback className="text-[10px] bg-white font-bold">
                          {m.displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <Link href={`/@${m.username}`} className="font-mono font-bold text-black hover:underline">
                        @{m.username}
                      </Link>
                      {list.isOwner && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.username)}
                          className="text-black/70 hover:text-[#e63946] cursor-pointer"
                          aria-label={`Remove @${m.username}`}
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <h2 className="font-head text-lg font-bold text-black">List Timeline</h2>
            {tweets.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm font-medium text-black/70">
                  No posts from members of this list yet.
                </CardContent>
              </Card>
            ) : (
              tweets.map((tweet) => (
                <Post key={tweet.id} tweet={tweet} currentUserId={session?.user?.id || ''} />
              ))
            )}
          </div>
        </div>
      )}
    </MainLayout>
  )
}

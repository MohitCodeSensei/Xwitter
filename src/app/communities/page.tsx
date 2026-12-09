'use client'

import * as React from 'react'
import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import { Users, Plus, Hash, Lock, ArrowRight } from 'lucide-react'

const CATEGORIES = ['All', 'Computer Science', 'Engineering', 'Programming', 'Web Development', 'Databases']

interface CommunityItem {
  id: string
  name: string
  description: string
  category: string
  isPrivate: boolean
  memberCount: number
  isMember: boolean
}

export default function CommunitiesPage() {
  const { toast } = useToast()
  const [communities, setCommunities] = React.useState<CommunityItem[]>([])
  const [activeCategory, setActiveCategory] = React.useState('All')
  const [loading, setLoading] = React.useState(true)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [category, setCategory] = React.useState('Computer Science')
  const [isPrivate, setIsPrivate] = React.useState(false)
  const [creating, setCreating] = React.useState(false)

  const reloadCommunities = async (cat: string) => {
    setLoading(true)
    try {
      const qs = cat !== 'All' ? `?category=${encodeURIComponent(cat)}` : ''
      const res = await fetch(`/api/communities${qs}`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setCommunities(data.communities || [])
      }
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    let active = true
    const qs = activeCategory !== 'All' ? `?category=${encodeURIComponent(activeCategory)}` : ''
    fetch(`/api/communities${qs}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setCommunities(data.communities || [])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeCategory])

  const handleJoinToggle = async (community: CommunityItem) => {
    const res = await fetch(`/api/communities/${community.id}`, { method: 'POST' })
    if (res.ok) {
      const data = await res.json()
      setCommunities((prev) =>
        prev.map((c) =>
          c.id === community.id
            ? {
                ...c,
                isMember: data.isMember,
                memberCount: Math.max(0, c.memberCount + (data.isMember ? 1 : -1)),
              }
            : c
        )
      )
      toast(data.isMember ? `Joined ${community.name}` : `Left ${community.name}`, 'success')
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !description.trim() || creating) return
    setCreating(true)
    try {
      const res = await fetch('/api/communities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          category,
          isPrivate,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not create community')
      setCreateOpen(false)
      setName('')
      setDescription('')
      toast(`Created ${data.name}`, 'success')
      reloadCommunities(activeCategory)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create community', 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <MainLayout>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center border-2 border-black bg-[#ffdb33] shadow-[2px_2px_0_0_#000]">
              <Users className="h-5 w-5 text-black" />
            </span>
            Communities
          </h1>
          <p className="text-sm font-medium text-black/70 mt-1">Topic-based engineering &amp; CS groups</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Create Community</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {CATEGORIES.map((cat) => (
          <Button
            key={cat}
            variant={activeCategory === cat ? 'primary' : 'outline'}
            size="sm"
            className="gap-1"
            onClick={() => {
              setLoading(true)
              setActiveCategory(cat)
            }}
          >
            <Hash className="h-3.5 w-3.5" />
            <span>{cat}</span>
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] animate-pulse" />
          ))}
        </div>
      ) : communities.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm font-medium text-black/70">
            No communities in this category yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {communities.map((community) => (
            <Card key={community.id} className="flex flex-col justify-between">
              <CardContent className="p-4 flex flex-col h-full">
                <Link href={`/communities/${community.id}`} className="block flex-1">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="h-11 w-11 bg-[#ffdb33] border-2 border-black shadow-[2px_2px_0_0_#000] flex items-center justify-center">
                      <Users className="h-5 w-5 text-black" />
                    </div>
                    {community.isPrivate && <Lock className="h-4 w-4 text-black mt-1" />}
                  </div>
                  <h2 className="font-head font-bold text-black mb-1 hover:underline transition-colors">
                    {community.name}
                  </h2>
                  <p className="text-sm font-medium text-black/75 mb-3 line-clamp-2">{community.description}</p>
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-black/60">
                    <span>{community.memberCount} members</span>
                    <span className="bg-[#fae583] px-1.5 py-0.5 border border-black text-black">{community.category}</span>
                  </div>
                </Link>
                <Button
                  variant={community.isMember ? 'secondary' : 'outline'}
                  size="sm"
                  className="w-full mt-4 gap-1"
                  onClick={() => handleJoinToggle(community)}
                >
                  <span>{community.isMember ? 'Joined' : 'Join'}</span>
                  {!community.isMember && <ArrowRight className="h-3.5 w-3.5" />}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Community</DialogTitle>
            <DialogDescription>Start a focused discussion space for engineers and learners.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <Input
              label="Community Name"
              placeholder="e.g. Distributed Consensus"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <div>
              <label className="block font-head text-sm font-bold text-black mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 border-2 border-black bg-white px-3 text-sm font-medium text-black shadow-[2px_2px_0_0_#000]"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-head text-sm font-bold text-black mb-1.5">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                required
                placeholder="What topics will members discuss?"
                className="w-full border-2 border-black bg-white p-2.5 text-sm shadow-[2px_2px_0_0_#000] focus:outline-none focus:bg-[#fffbe6]"
              />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-black cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="h-4 w-4 border-2 border-black accent-black"
              />
              <span>Private community</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={creating}>
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </MainLayout>
  )
}

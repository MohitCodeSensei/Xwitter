'use client'

import * as React from 'react'
import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import { List, Plus, Lock, ArrowRight } from 'lucide-react'

interface ListItem {
  id: string
  name: string
  description: string | null
  isPrivate: boolean
  memberCount: number
  isOwner: boolean
  owner: { username: string; displayName: string }
}

export default function ListsPage() {
  const { toast } = useToast()
  const [lists, setLists] = React.useState<ListItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [isPrivate, setIsPrivate] = React.useState(false)
  const [creating, setCreating] = React.useState(false)

  const loadLists = React.useCallback(async () => {
    try {
      const res = await fetch('/api/lists', { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        setLists(data.lists || [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadLists()
  }, [loadLists])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || creating) return
    setCreating(true)
    try {
      const res = await fetch('/api/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim(), isPrivate }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not create list')
      setLists((prev) => [data, ...prev])
      setCreateOpen(false)
      setName('')
      setDescription('')
      setIsPrivate(false)
      toast('List created', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create list', 'error')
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
              <List className="h-5 w-5 text-black" />
            </span>
            Lists
          </h1>
          <p className="text-sm font-medium text-black/70 mt-1">Curated groups of accounts and focused feeds</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Create List</span>
        </Button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-white border-2 border-black shadow-[3px_3px_0_0_#000] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {lists.map((list) => (
            <Card key={list.id} className="hover:bg-[#fffbe6] transition-colors">
              <CardContent className="p-4">
                <Link href={`/lists/${list.id}`} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-12 w-12 bg-[#ffdb33] border-2 border-black shadow-[2px_2px_0_0_#000] flex items-center justify-center shrink-0">
                      <List className="h-6 w-6 text-black" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="font-head font-bold text-black truncate">{list.name}</h2>
                        {list.isPrivate && <Lock className="h-3.5 w-3.5 text-black/70 shrink-0" />}
                      </div>
                      {list.description && (
                        <p className="text-sm font-medium text-black/75 truncate mt-0.5">{list.description}</p>
                      )}
                      <p className="text-xs font-mono font-bold text-black/60 mt-1">
                        {list.memberCount} {list.memberCount === 1 ? 'member' : 'members'} · by @{list.owner.username}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-black shrink-0" />
                </Link>
              </CardContent>
            </Card>
          ))}

          <Card className="border-2 border-dashed border-black bg-[#fbfaf5] hover:bg-[#fae583] transition-colors">
            <CardContent className="p-8 text-center">
              <div className="h-12 w-12 bg-white border-2 border-black shadow-[2px_2px_0_0_#000] flex items-center justify-center mx-auto mb-3">
                <Plus className="h-6 w-6 text-black" />
              </div>
              <h3 className="font-head font-bold text-black mb-1">Create a new List</h3>
              <p className="text-sm font-medium text-black/70 mb-4">Curate your own timeline of accounts</p>
              <Button variant="outline" onClick={() => setCreateOpen(true)}>
                Create List
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new List</DialogTitle>
            <DialogDescription>Group accounts into a dedicated timeline.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <Input
              label="List Name"
              placeholder="e.g. Systems Researchers"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={60}
            />
            <div>
              <label className="block font-head text-sm font-bold text-black mb-1.5">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={200}
                placeholder="What is this list about?"
                className="w-full border-2 border-black bg-white p-2.5 text-sm shadow-[2px_2px_0_0_#000] focus:outline-none focus:bg-[#fffbe6]"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-black">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="h-4 w-4 border-2 border-black accent-black"
              />
              <span>Make list private (only visible to you)</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={creating} disabled={!name.trim()}>
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </MainLayout>
  )
}

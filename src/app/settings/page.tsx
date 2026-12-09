'use client'

import * as React from 'react'
import { useSession, signOut } from 'next-auth/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/Avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs'
import { Separator } from '@/components/ui/Separator'
import { Badge } from '@/components/ui/Badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import {
  Shield,
  User,
  Bell,
  Lock,
  Palette,
  Globe,
  Trash2,
  Camera,
  Image as ImageIcon,
  Download,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const settingsTabs = [
  { value: 'account', label: 'Account', icon: User },
  { value: 'notifications', label: 'Notifications', icon: Bell },
  { value: 'privacy', label: 'Privacy', icon: Lock },
  { value: 'appearance', label: 'Appearance', icon: Palette },
  { value: 'data', label: 'Data', icon: Shield },
]

function applyDocumentAppearance(nextTheme: 'Light' | 'Dark' | 'System', nextFont: number) {
  try {
    localStorage.setItem('xwitter-theme', nextTheme)
    localStorage.setItem('xwitter-font-scale', String(nextFont))
    if (
      nextTheme === 'Dark' ||
      (nextTheme === 'System' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    ) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    document.documentElement.style.fontSize = `${nextFont}px`
  } catch {
    // ignore
  }
}

export default function SettingsPage() {
  const { update } = useSession()
  const { toast } = useToast()

  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [displayName, setDisplayName] = React.useState('')
  const [username, setUsername] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [bio, setBio] = React.useState('')
  const [location, setLocation] = React.useState('')
  const [website, setWebsite] = React.useState('')
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null)
  const [isVerified, setIsVerified] = React.useState(false)
  const [isPrivate, setIsPrivate] = React.useState(false)
  const [theme, setTheme] = React.useState<'Light' | 'Dark' | 'System'>('Light')
  const [fontScale, setFontScale] = React.useState(16)
  const [notifPrefs, setNotifPrefs] = React.useState<Record<string, boolean>>({
    likes: true,
    reposts: true,
    replies: true,
    follows: true,
    mentions: true,
    messages: true,
  })
  const [privacyPrefs, setPrivacyPrefs] = React.useState<Record<string, boolean>>({
    protectVideos: false,
    photoTagging: true,
    discoverability: true,
    personalization: false,
  })
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const avatarInputRef = React.useRef<HTMLInputElement>(null)
  const savedAccountRef = React.useRef<{
    displayName: string
    username: string
    bio: string
    location: string
    website: string
    avatarUrl: string | null
  } | null>(null)

  React.useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' })
        if (res.ok) {
          const { user } = await res.json()
          const nextDisplayName = user.displayName || ''
          const nextUsername = user.username || ''
          const nextBio = user.bio || ''
          const nextLocation = user.location || ''
          const nextWebsite = user.website || ''
          const nextAvatarUrl = user.avatarUrl || null

          setDisplayName(nextDisplayName)
          setUsername(nextUsername)
          setEmail(user.email || '')
          setBio(nextBio)
          setLocation(nextLocation)
          setWebsite(nextWebsite)
          setAvatarUrl(nextAvatarUrl)
          savedAccountRef.current = {
            displayName: nextDisplayName,
            username: nextUsername,
            bio: nextBio,
            location: nextLocation,
            website: nextWebsite,
            avatarUrl: nextAvatarUrl,
          }
          setIsVerified(Boolean(user.isVerified))
          setIsPrivate(Boolean(user.isPrivate))
          const p = user.preferences || {}
          if (p.theme) setTheme(p.theme)
          if (typeof p.fontScale === 'number') setFontScale(p.fontScale)
          if (p.notifications) setNotifPrefs((prev) => ({ ...prev, ...p.notifications }))
          if (p.privacy) setPrivacyPrefs((prev) => ({ ...prev, ...p.privacy }))
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const applyAppearance = (nextTheme: 'Light' | 'Dark' | 'System', nextFont: number) => {
    applyDocumentAppearance(nextTheme, nextFont)
  }

  const persistPreferences = async (extra?: Record<string, unknown>) => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isPrivate,
        preferences: {
          theme,
          fontScale,
          notifications: notifPrefs,
          privacy: privacyPrefs,
          ...extra,
        },
      }),
    })
    if (res.ok) {
      toast('Preferences saved', 'success')
    } else {
      toast('Could not save preferences', 'error')
    }
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    const prev = savedAccountRef.current
    const payload: Record<string, unknown> = {}
    if (!prev || displayName !== prev.displayName) payload.displayName = displayName
    if (!prev || username.toLowerCase() !== prev.username.toLowerCase()) payload.username = username
    if (!prev || bio !== prev.bio) payload.bio = bio
    if (!prev || location !== prev.location) payload.location = location
    if (!prev || website !== prev.website) payload.website = website
    if (!prev || avatarUrl !== prev.avatarUrl) payload.avatarUrl = avatarUrl

    if (Object.keys(payload).length === 0) {
      toast('Profile is already up to date', 'info')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save changes')

      savedAccountRef.current = {
        displayName: data.user.displayName || '',
        username: data.user.username || '',
        bio: data.user.bio || '',
        location: data.user.location || '',
        website: data.user.website || '',
        avatarUrl: data.user.avatarUrl || null,
      }

      const sessionDelta: Record<string, unknown> = {}
      if (payload.displayName !== undefined) sessionDelta.displayName = data.user.displayName
      if (payload.username !== undefined) sessionDelta.username = data.user.username
      if (payload.avatarUrl !== undefined) sessionDelta.avatarUrl = data.sessionAvatarUrl ?? null
      if (Object.keys(sessionDelta).length > 0) {
        void update(sessionDelta)
      }

      toast('Account settings saved', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarChange = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      toast('Please select an image under 5MB', 'error')
      return
    }

    if (file.type === 'image/gif') {
      if (file.size > 512 * 1024) {
        toast('Animated GIF avatars must be under 512KB', 'error')
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') setAvatarUrl(reader.result)
      }
      reader.readAsDataURL(file)
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const maxDim = 256
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas unavailable')
        ctx.drawImage(img, 0, 0, width, height)
        const webp = canvas.toDataURL('image/webp', 0.82)
        setAvatarUrl(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85))
      } catch {
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === 'string') setAvatarUrl(reader.result)
        }
        reader.readAsDataURL(file)
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      toast('Could not read selected image', 'error')
    }
    img.src = objectUrl
  }

  const handleRequestVerification = async () => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'request-verification' }),
    })
    if (res.ok) {
      setIsVerified(true)
      await update({ isVerified: true })
      toast('Account verified!', 'success')
    }
  }

  const handleClearCache = async () => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear-cache' }),
    })
    if (res.ok) toast('Feed LRU cache cleared', 'success')
  }

  const handleDownloadData = async () => {
    const res = await fetch('/api/settings')
    if (!res.ok) return
    const data = await res.json()
    const blob = new Blob([JSON.stringify(data.user, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `xwitter-${username || 'account'}-data.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('Downloaded account JSON export', 'success')
  }

  const handleDeactivate = async () => {
    setDeleting(true)
    try {
      const res = await fetch('/api/settings', { method: 'DELETE' })
      if (res.ok) {
        toast('Account deleted', 'info')
        await signOut({ callbackUrl: '/' })
      }
    } finally {
      setDeleting(false)
    }
  }

  return (
    <MainLayout showRightSidebar={false}>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black">Settings</h1>
          <p className="text-sm font-medium text-black/70 mt-1">Manage your account, privacy, and preferences</p>
        </div>

        {loading ? (
          <div className="h-72 bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] animate-pulse" />
        ) : (
          <Tabs defaultValue="account" className="w-full">
            <TabsList className="grid grid-cols-2 sm:grid-cols-5 gap-1 mb-6 h-auto">
              {settingsTabs.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5 px-3 py-2 text-xs sm:text-sm">
                  <tab.icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="account">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5 text-black" />
                    Account Information
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveAccount} className="space-y-4">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-20 w-20 border-2 border-black">
                        <AvatarImage src={avatarUrl || ''} alt={displayName} />
                        <AvatarFallback className="text-2xl bg-[#ffdb33] text-black font-bold">
                          {displayName.charAt(0).toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleAvatarChange(e.target.files)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => avatarInputRef.current?.click()}
                        >
                          <Camera className="h-4 w-4" />
                          <span>Change Avatar</span>
                        </Button>
                        <p className="text-xs font-medium text-black/60 mt-1.5">JPG, GIF, or PNG. Max 2MB.</p>
                      </div>
                    </div>

                    <Separator />

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Display Name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your name"
                        leftIcon={<User className="h-4 w-4" />}
                        required
                      />
                      <Input
                        label="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="username"
                        leftIcon={<span className="text-black/60 font-mono text-sm">@</span>}
                        required
                      />
                    </div>

                    <Input
                      label="Email"
                      type="email"
                      value={email}
                      disabled
                      hint="Email cannot be changed here"
                      leftIcon={<Shield className="h-4 w-4" />}
                    />

                    <div>
                      <label className="block font-head text-sm font-bold text-black mb-1.5">Bio</label>
                      <textarea
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        maxLength={280}
                        className="w-full min-h-[84px] p-3 text-sm bg-white border-2 border-black shadow-[2px_2px_0_0_#000] focus:outline-none focus:bg-[#fffbe6]"
                        placeholder="Tell people about yourself..."
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Location"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="San Francisco, CA"
                      />
                      <Input
                        label="Website"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://example.com"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {isVerified ? (
                        <Badge variant="verified" className="gap-1 py-1 px-3">
                          <Shield className="h-3.5 w-3.5" />
                          <span>Verified Account</span>
                        </Badge>
                      ) : (
                        <Button type="button" variant="outline" size="sm" onClick={handleRequestVerification}>
                          <Shield className="h-4 w-4" />
                          <span>Enable Verified Badge</span>
                        </Button>
                      )}
                    </div>

                    <div className="pt-2">
                      <Button type="submit" variant="primary" isLoading={saving}>
                        Save Changes
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="notifications">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="h-5 w-5 text-black" />
                    Notification Preferences
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {[
                    { key: 'likes', label: 'Likes', desc: 'When someone likes your posts' },
                    { key: 'reposts', label: 'Reposts', desc: 'When someone reposts your posts' },
                    { key: 'replies', label: 'Replies', desc: 'When someone replies to your posts' },
                    { key: 'follows', label: 'Follows', desc: 'When someone follows you' },
                    { key: 'mentions', label: 'Mentions', desc: 'When someone mentions you' },
                    { key: 'messages', label: 'Direct Messages', desc: 'When you receive a message' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between py-3 border-b-2 border-black/15 last:border-0"
                    >
                      <div>
                        <p className="font-head font-bold text-sm text-black">{item.label}</p>
                        <p className="text-xs font-medium text-black/60">{item.desc}</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(notifPrefs[item.key])}
                          onChange={(e) =>
                            setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                          }
                          className="sr-only peer"
                        />
                        <div className="w-12 h-6 bg-[#fbfaf5] border-2 border-black peer peer-checked:bg-[#ffdb33] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-black after:h-[14px] after:w-[14px] after:transition-all peer-checked:after:translate-x-[22px]" />
                      </label>
                    </div>
                  ))}
                  <Button variant="primary" onClick={() => persistPreferences()}>
                    Save Notification Preferences
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="privacy">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-5 w-5 text-black" />
                    Privacy &amp; Safety
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between py-3 border-b-2 border-black/15">
                    <div className="flex items-center gap-3">
                      <Lock className="h-4 w-4 text-black" />
                      <div>
                        <p className="font-head font-bold text-sm text-black">Protect your posts</p>
                        <p className="text-xs font-medium text-black/60">Mark your profile as private</p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isPrivate}
                        onChange={(e) => setIsPrivate(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-[#fbfaf5] border-2 border-black peer peer-checked:bg-[#ffdb33] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-black after:h-[14px] after:w-[14px] after:transition-all peer-checked:after:translate-x-[22px]" />
                    </label>
                  </div>

                  {[
                    { key: 'photoTagging', label: 'Photo tagging', desc: 'Allow others to mention you in media', icon: ImageIcon },
                    { key: 'discoverability', label: 'Discoverability', desc: 'Appear in BFS "Who to follow" suggestions', icon: Globe },
                    { key: 'personalization', label: 'Algorithmic ranking', desc: 'Use Skip List scoring on For You feed', icon: Shield },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between py-3 border-b-2 border-black/15 last:border-0"
                    >
                      <div className="flex items-center gap-3">
                        <item.icon className="h-4 w-4 text-black" />
                        <div>
                          <p className="font-head font-bold text-sm text-black">{item.label}</p>
                          <p className="text-xs font-medium text-black/60">{item.desc}</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(privacyPrefs[item.key])}
                          onChange={(e) =>
                            setPrivacyPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                          }
                          className="sr-only peer"
                        />
                        <div className="w-12 h-6 bg-[#fbfaf5] border-2 border-black peer peer-checked:bg-[#ffdb33] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-black after:h-[14px] after:w-[14px] after:transition-all peer-checked:after:translate-x-[22px]" />
                      </label>
                    </div>
                  ))}

                  <Button variant="primary" onClick={() => persistPreferences()}>
                    Save Privacy Settings
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="appearance">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="h-5 w-5 text-black" />
                    Appearance
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <p className="font-head font-bold text-sm text-black mb-3">Theme</p>
                    <div className="grid grid-cols-3 gap-3">
                      {(['Light', 'Dark', 'System'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setTheme(t)
                            applyAppearance(t, fontScale)
                            persistPreferences({ theme: t })
                          }}
                          className={cn(
                            'p-4 border-2 border-black text-center transition-all cursor-pointer shadow-[2px_2px_0_0_#000]',
                            theme === t
                              ? 'bg-[#ffdb33]'
                              : 'bg-white hover:bg-[#fae583]'
                          )}
                        >
                          <div className="font-head font-bold text-black">{t}</div>
                          <div className="text-xs font-medium text-black/70 mt-1">
                            {t === 'System' ? 'Match OS' : `${t} mode`}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-head font-bold text-sm text-black">Base Font Size</p>
                      <span className="text-xs font-mono font-bold text-black bg-[#ffdb33] px-2 py-0.5 border border-black">{fontScale}px</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-xs font-mono font-bold text-black/60">14px</span>
                      <input
                        type="range"
                        min={14}
                        max={18}
                        step={1}
                        value={fontScale}
                        onChange={(e) => {
                          const next = Number(e.target.value)
                          setFontScale(next)
                          applyAppearance(theme, next)
                        }}
                        className="flex-1 h-2 bg-white border border-black accent-black"
                      />
                      <span className="text-xs font-mono font-bold text-black/60">18px</span>
                    </div>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => persistPreferences()}>
                      Save Appearance
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="data" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Your Data &amp; Cache</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  <Button variant="outline" className="w-full justify-start" onClick={handleDownloadData}>
                    <Download className="h-4 w-4" />
                    <span>Download Your Data (JSON)</span>
                  </Button>
                  <Button variant="outline" className="w-full justify-start" onClick={handleClearCache}>
                    <Trash2 className="h-4 w-4" />
                    <span>Clear Timeline LRU Cache</span>
                  </Button>
                </CardContent>
              </Card>

              <Card className="bg-[#ffd2d2]">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-black">
                    <Trash2 className="h-5 w-5 text-[#e63946]" />
                    Danger Zone
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="p-4 bg-white border-2 border-black shadow-[2px_2px_0_0_#000]">
                    <p className="text-sm font-medium text-black mb-3">
                      Deleting your account permanently removes your profile, posts, and connections.
                    </p>
                    <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
                      Deactivate Account
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Account Deletion</DialogTitle>
            <DialogDescription>
              This permanently removes your account and all posts. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" isLoading={deleting} onClick={handleDeactivate}>
              Yes, Delete Account
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  )
}

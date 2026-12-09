'use client'

import * as React from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useToast } from '@/components/ui/Toast'
import { Crown, Check, Shield } from 'lucide-react'

export default function UpgradePage() {
  const { data: session, update } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [upgrading, setUpgrading] = React.useState(false)

  const isVerified = Boolean(session?.user?.isVerified)

  const handleUpgrade = async () => {
    if (!session) {
      router.push('/auth/signin?callbackUrl=/upgrade')
      return
    }
    setUpgrading(true)
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upgrade-pro' }),
      })
      if (!res.ok) throw new Error('Upgrade failed')
      await update({ isVerified: true })
      toast('Xwitter Pro activated — verified badge enabled!', 'success')
      router.refresh()
    } catch {
      toast('Could not activate Pro plan', 'error')
    } finally {
      setUpgrading(false)
    }
  }

  return (
    <MainLayout showRightSidebar={false}>
      <div className="max-w-2xl mx-auto py-4 space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 h-12 w-12 bg-[#ffdb33] border-2 border-black shadow-[3px_3px_0_0_#000] flex items-center justify-center">
            <Crown className="h-6 w-6 text-black" />
          </div>
          <h1 className="font-head text-3xl font-bold text-black">Xwitter Pro</h1>
          <p className="text-neutral-600 mt-1">
            Activate verified badge and full data-structure observability (free in this local demo)
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Pro Researcher Plan</CardTitle>
                <CardDescription>Instant local activation for your account</CardDescription>
              </div>
              <Badge variant="premium">$0 / Demo</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2.5 text-sm font-medium text-black">
              {[
                'Verified badge on your profile, posts, and replies',
                'Skip List ranking factor breakdown on every timeline card',
                'Live DB synchronization in the Data Structure Visualization Lab',
                'Priority access to Communities and curated Lists',
              ].map((perk) => (
                <li key={perk} className="flex items-center gap-2.5">
                  <span className="inline-flex h-5 w-5 items-center justify-center bg-[#c4ff83] border border-black shrink-0">
                    <Check className="h-3.5 w-3.5 text-black" />
                  </span>
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            {isVerified ? (
              <div className="p-3 bg-[#c4ff83] border-2 border-black text-sm font-bold text-black flex items-center gap-2 shadow-[2px_2px_0_0_#000]">
                <Shield className="h-4 w-4 text-black" />
                <span>Your account already has Pro verification active.</span>
              </div>
            ) : (
              <Button variant="primary" size="lg" className="w-full" onClick={handleUpgrade} isLoading={upgrading}>
                <Crown className="h-4 w-4" />
                <span>Activate Xwitter Pro</span>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  )
}

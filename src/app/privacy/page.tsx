import { Metadata } from 'next'
import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'Privacy Policy',
}

export default function PrivacyPage() {
  return (
    <MainLayout showLeftSidebar={false} showRightSidebar={false}>
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Privacy Policy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm font-medium text-black/80 leading-relaxed">
            <p>
              Your account credentials, posts, preferences, and interactions stay strictly on your local
              machine inside SQLite. Passwords are hashed with bcrypt before storage, and session tokens
              are signed with NextAuth.
            </p>
            <p>
              You can export your account data as JSON or delete your account at any time from{' '}
              <Link href="/settings" className="text-black font-bold underline">
                Settings
              </Link>
              .
            </p>
            <Link href="/" className="inline-block font-head font-bold text-black underline">
              Return Home
            </Link>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  )
}

import { Metadata } from 'next'
import { auth } from '@/lib/auth'
import { MainLayout } from '@/components/layout/MainLayout'
import { Compose } from '@/components/post/Compose'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Compose',
  description: 'Create a new post on Xwitter',
}

export default async function ComposePage() {
  const session = await auth()

  if (!session) {
    redirect('/auth/signin?callbackUrl=/compose')
  }

  return (
    <MainLayout showLeftSidebar={false} showRightSidebar={false}>
      <div className="max-w-2xl mx-auto py-8">
        <Compose />
      </div>
    </MainLayout>
  )
}

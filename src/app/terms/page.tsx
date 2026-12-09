import { Metadata } from 'next'
import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'Terms of Service',
}

export default function TermsPage() {
  return (
    <MainLayout showLeftSidebar={false} showRightSidebar={false}>
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Terms of Service</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm font-medium text-black/80 leading-relaxed">
            <p>
              Xwitter (DataStructureX) is an educational social media application built to demonstrate
              production data structures including Skip Lists, Inverted Indexes, Count-Min Sketches,
              LRU Caches, HyperLogLog, and BFS Social Graphs.
            </p>
            <p>
              All posts, messages, lists, and communities created in this workspace are stored locally
              in your SQLite database at <code className="bg-[#fae583] px-1 border border-black font-mono">prisma/dev.db</code>.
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

import { Metadata } from 'next'
import { MainLayout } from '@/components/layout/MainLayout'
import { DataStructureLab } from '@/components/visualization/DataStructureLab'

export const metadata: Metadata = {
  title: 'Data Structure Engine',
  description: 'Interactive visualizations of the core data structures powering social media platforms.',
}

export default function DataStructuresPage() {
  return (
    <MainLayout showLeftSidebar={true} showRightSidebar={false}>
      <div className="space-y-6">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black">Data Structure Engine</h1>
          <p className="text-sm font-medium text-black/70 mt-1">
            Interactive visualizations of Skip Lists, Social Graph BFS, Count-Min Sketch, Inverted Index (BM25), LRU Cache, and HyperLogLog.
          </p>
        </div>

        <DataStructureLab />
      </div>
    </MainLayout>
  )
}

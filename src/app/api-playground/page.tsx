'use client'

import * as React from 'react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Code, Play } from 'lucide-react'

const ENDPOINTS = [
  { label: 'Explore Feed', method: 'GET', path: '/api/tweets?type=explore&limit=5' },
  { label: 'For You Timeline (Skip List)', method: 'GET', path: '/api/tweets?type=for-you&limit=5' },
  { label: 'BM25 Search', method: 'GET', path: '/api/search?q=skip+list' },
  { label: 'Sidebar (Trending + BFS)', method: 'GET', path: '/api/sidebar' },
  { label: 'Platform Analytics', method: 'GET', path: '/api/analytics' },
]

async function timedGet(pathToRun: string) {
  const start = performance.now()
  const res = await fetch(pathToRun, { cache: 'no-store' })
  const elapsed = Math.round(performance.now() - start)
  const json = await res.json()
  return { status: res.status, elapsed, json }
}

export default function ApiPlaygroundPage() {
  const [selectedPath, setSelectedPath] = React.useState(ENDPOINTS[0].path)
  const [status, setStatus] = React.useState<number | null>(null)
  const [durationMs, setDurationMs] = React.useState<number | null>(null)
  const [responseText, setResponseText] = React.useState('')
  const [running, setRunning] = React.useState(false)

  const runRequest = async (pathToRun = selectedPath) => {
    setRunning(true)
    try {
      const result = await timedGet(pathToRun)
      setStatus(result.status)
      setDurationMs(result.elapsed)
      setResponseText(JSON.stringify(result.json, null, 2))
    } catch (err) {
      setStatus(0)
      setResponseText(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setRunning(false)
    }
  }

  return (
    <MainLayout showRightSidebar={false}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight text-black flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center border-2 border-black bg-[#ffdb33] shadow-[2px_2px_0_0_#000]">
              <Code className="h-5 w-5 text-black" />
            </span>
            API Playground
          </h1>
          <p className="text-sm font-medium text-black/70 mt-1">
            Inspect live JSON payloads returned by Xwitter&apos;s Next.js Route Handlers
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Request Builder</CardTitle>
            <CardDescription>Select a preset or enter any GET endpoint path</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {ENDPOINTS.map((ep) => (
                <Button
                  key={ep.path}
                  variant={selectedPath === ep.path ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setSelectedPath(ep.path)
                    runRequest(ep.path)
                  }}
                >
                  {ep.label}
                </Button>
              ))}
            </div>

            <div className="flex gap-2">
              <div className="flex items-center px-3 bg-[#ffdb33] border-2 border-black text-xs font-mono font-bold text-black">
                GET
              </div>
              <input
                type="text"
                value={selectedPath}
                onChange={(e) => setSelectedPath(e.target.value)}
                className="flex-1 bg-white border-2 border-black px-3 py-2 text-sm font-mono font-medium text-black shadow-[2px_2px_0_0_#000] focus:outline-none focus:bg-[#fffbe6]"
              />
              <Button variant="primary" onClick={() => runRequest()} isLoading={running}>
                <Play className="h-4 w-4" />
                <span>Send</span>
              </Button>
            </div>

            {status !== null && (
              <div className="flex items-center gap-2 text-xs">
                <Badge variant={status >= 200 && status < 300 ? 'success' : 'destructive'}>
                  HTTP {status}
                </Badge>
                {durationMs !== null && <Badge variant="secondary">{durationMs} ms</Badge>}
              </div>
            )}

            <pre className="p-4 border-2 border-black bg-[#1a1815] text-[#fbfaf5] text-xs font-mono overflow-auto max-h-[460px] leading-relaxed shadow-[3px_3px_0_0_#000]">
              <code>{responseText || '// Click Send or select a preset above to inspect live API output'}</code>
            </pre>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  )
}

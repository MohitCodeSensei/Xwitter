'use client'

import * as React from 'react'
import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import {
  Users,
  MessageSquare,
  Heart,
  Database,
  RefreshCw,
  ArrowUpRight,
  Download,
} from 'lucide-react'
import { formatCount, cn } from '@/lib/utils'

interface AnalyticsData {
  totals: {
    users: number
    tweets: number
    likes: number
    retweets: number
    follows: number
    views: number
  }
  hashtags: Array<{ tag: string; actualCount: number; cmsEstimate: number }>
  topTweets: Array<{
    id: string
    content: string
    authorUsername: string
    authorDisplayName: string
    viewCount: number
    likeCount: number
    retweetCount: number
  }>
  hllEstimate: number
  cacheState: {
    capacity: number
    size: number
    head: string | null
    tail: string | null
  }
}

export default function AnalyticsPage() {
  const [data, setData] = React.useState<AnalyticsData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [chartRange, setChartRange] = React.useState<'ALL' | 'TOP5' | 'EST'>('ALL')

  const refresh = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/analytics', { cache: 'no-store' })
      if (res.ok) setData(await res.json())
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    let active = true
    fetch('/api/analytics', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setData(json)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const exportJson = () => {
    if (!data) return
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'xwitter-analytics.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const bars = React.useMemo(() => {
    if (!data) return []
    const src = chartRange === 'TOP5' ? data.hashtags.slice(0, 5) : data.hashtags
    return src.map((h) => ({
      label: h.tag,
      value: chartRange === 'EST' ? h.cmsEstimate : h.actualCount,
    }))
  }, [data, chartRange])

  const maxBarValue = Math.max(1, ...bars.map((b) => b.value))
  const engagementRatio = data
    ? Math.min(100, Math.round(((data.totals.likes + data.totals.retweets + data.totals.follows) / Math.max(1, data.totals.tweets * 3)) * 100))
    : 0

  return (
    <MainLayout showRightSidebar={false}>
      <div className="space-y-6">
        {/* Page Header matching BrutAdmin */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-head text-2xl sm:text-3xl font-bold text-black tracking-tight">
              Analytics Dashboard
            </h1>
            <p className="text-sm text-neutral-600 mt-0.5">
              Live Postgres metrics + Count-Min Sketch, HyperLogLog, and LRU Cache telemetry
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="outline" size="sm" onClick={exportJson} disabled={!data}>
              <Download className="h-4 w-4" />
              <span>Export</span>
            </Button>
            <Button variant="primary" size="sm" onClick={refresh} isLoading={loading}>
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </Button>
          </div>
        </div>

        {!data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-36 bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* 4-Card KPI Row matching BrutAdmin */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  label: 'Total Posts',
                  value: data.totals.tweets,
                  pill: '+100% Live',
                  pillBg: 'bg-[#c4ff83]',
                  iconBg: 'bg-[#fae583]',
                  icon: MessageSquare,
                },
                {
                  label: 'Total Users',
                  value: data.totals.users,
                  pill: `${data.totals.follows} Follows`,
                  pillBg: 'bg-[#c4ff83]',
                  iconBg: 'bg-[#c4ff83]',
                  icon: Users,
                },
                {
                  label: 'Total Likes',
                  value: data.totals.likes,
                  pill: `${data.totals.retweets} Reposts`,
                  pillBg: 'bg-[#e63946] text-white',
                  iconBg: 'bg-[#ffd2d2]',
                  icon: Heart,
                },
                {
                  label: 'HLL Unique Est.',
                  value: data.hllEstimate,
                  pill: `${formatCount(data.totals.views)} Views`,
                  pillBg: 'bg-[#c4ff83]',
                  iconBg: 'bg-[#ffdb33]',
                  icon: Database,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="relative bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] p-5 overflow-hidden"
                >
                  <div
                    className={cn(
                      'absolute top-0 right-0 h-16 w-16 border-l-2 border-b-2 border-black flex items-center justify-center',
                      kpi.iconBg
                    )}
                  >
                    <kpi.icon className="h-6 w-6 text-black stroke-[2.2]" />
                  </div>
                  <p className="text-xs font-medium text-neutral-600 pr-16">{kpi.label}</p>
                  <p className="font-head text-3xl font-bold text-black mt-1.5 tabular-nums">
                    {kpi.value}
                  </p>
                  <span
                    className={cn(
                      'mt-3 inline-flex items-center px-2 py-0.5 text-[11px] font-head font-bold border-2 border-black rounded',
                      kpi.pillBg
                    )}
                  >
                    {kpi.pill}
                  </span>
                </div>
              ))}
            </div>

            {/* Middle 5-Column Chart Row matching BrutAdmin */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              {/* Left 3 cols: Hashtag Bar Chart */}
              <Card className="lg:col-span-3 overflow-hidden">
                <CardContent className="p-5 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                    <div>
                      <h2 className="font-head text-lg font-bold text-black">Hashtag Frequency</h2>
                      <p className="text-xs text-neutral-600">
                        Count-Min Sketch vs Postgres exact counts
                      </p>
                    </div>
                    <div className="inline-flex border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] bg-white">
                      {(['ALL', 'TOP5', 'EST'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setChartRange(mode)}
                          className={cn(
                            'px-3 py-1 text-xs font-head font-bold border-r-2 last:border-r-0 border-black transition-colors cursor-pointer',
                            chartRange === mode ? 'bg-[#ffdb33] text-black' : 'bg-white text-black hover:bg-[#fae583]/60'
                          )}
                        >
                          {mode === 'ALL' ? 'All' : mode === 'TOP5' ? 'Top 5' : 'CMS Est'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {bars.length === 0 ? (
                    <div className="h-60 flex items-center justify-center border-2 border-dashed border-black text-sm text-neutral-600">
                      No hashtags recorded yet.
                    </div>
                  ) : (
                    <div className="relative h-64 pt-4 pb-8 px-1 overflow-hidden">
                      {/* Dashed gridlines with unique Y-axis labels */}
                      <div className="absolute inset-x-1 top-4 bottom-8 flex flex-col justify-between pointer-events-none">
                        {Array.from(
                          new Set([1, 0.75, 0.5, 0.25, 0].map((r) => Math.round(maxBarValue * r)))
                        ).map((tick) => (
                          <div key={tick} className="border-b border-dashed border-black/15 flex items-center">
                            <span className="text-[10px] font-mono text-neutral-500 -translate-y-2 pr-2 bg-[#fff]/70">
                              {tick}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Bars */}
                      <div className="relative z-10 h-full pl-7 pr-1 flex items-end justify-between gap-1.5 sm:gap-2.5 overflow-hidden">
                        {bars.map((b) => {
                          const heightPct = Math.max(12, Math.round((b.value / maxBarValue) * 100))
                          return (
                            <Link
                              key={b.label}
                              href={`/search?q=${encodeURIComponent(b.label)}`}
                              className="flex-1 min-w-0 max-w-[54px] h-full flex flex-col items-center justify-end group"
                              title={`${b.label}: ${b.value}`}
                            >
                              <span className="text-[11px] font-head font-bold text-black mb-1 tabular-nums">
                                {b.value}
                              </span>
                              <div
                                className="w-full ba-bar"
                                style={{ height: `${heightPct}%` }}
                              />
                              <span className="mt-2 text-[10px] font-mono text-neutral-700 truncate w-full text-center">
                                {b.label.replace('#', '')}
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Right 2 cols: Semicircular Target Gauge + 3 Solid Black Tiles */}
              <Card className="lg:col-span-2">
                <CardContent className="p-5 pt-5 flex flex-col justify-between h-full">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="font-head text-lg font-bold text-black">Network Target</h2>
                      <p className="text-xs text-neutral-600">Engagement &amp; LRU cache efficiency</p>
                    </div>
                    <Link
                      href="/data-structures"
                      className="h-8 w-8 border-2 border-black bg-white shadow-[2px_2px_0_0_#0a0a0a] flex items-center justify-center hover:bg-[#ffdb33]"
                      aria-label="Open lab"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>

                  {/* Semicircular Gauge */}
                  <div className="my-4 flex flex-col items-center">
                    <div className="relative w-56 h-28 overflow-hidden">
                      <svg viewBox="0 0 200 105" className="w-full h-full">
                        <path
                          d="M 16 96 A 84 84 0 0 1 184 96"
                          fill="none"
                          stroke="#0a0a0a"
                          strokeWidth="22"
                          strokeLinecap="butt"
                        />
                        <path
                          d="M 16 96 A 84 84 0 0 1 184 96"
                          fill="none"
                          stroke="#efefef"
                          strokeWidth="16"
                          strokeLinecap="butt"
                        />
                        <path
                          d="M 16 96 A 84 84 0 0 1 184 96"
                          fill="none"
                          stroke="#ffdb33"
                          strokeWidth="16"
                          strokeDasharray={`${Math.round((engagementRatio / 100) * 264)} 264`}
                          strokeLinecap="butt"
                        />
                      </svg>
                      <div className="absolute inset-x-0 bottom-0 text-center">
                        <div className="font-head text-3xl font-bold text-black tabular-nums">
                          {engagementRatio}%
                        </div>
                      </div>
                    </div>
                    <span className="mt-2 inline-flex px-2 py-0.5 text-[11px] font-head font-bold border-2 border-black rounded bg-[#c4ff83]">
                      +{data.totals.likes} interactions
                    </span>
                    <p className="text-xs text-neutral-600 text-center mt-2">
                      {formatCount(data.totals.views)} total post views across {data.totals.tweets} posts.
                    </p>
                  </div>

                  {/* Linear Progress */}
                  <div className="space-y-1.5 mb-4">
                    <div className="flex justify-between text-xs font-head font-bold">
                      <span className="text-neutral-600">Goal completion</span>
                      <span>{engagementRatio}%</span>
                    </div>
                    <div className="h-3.5 w-full rounded border-2 border-black bg-[#efefef] overflow-hidden">
                      <div
                        className="h-full bg-[#ffdc58] border-r-2 border-black"
                        style={{ width: `${engagementRatio}%` }}
                      />
                    </div>
                  </div>

                  {/* 3 Solid Black Metric Tiles matching BrutAdmin */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-black text-white p-3 text-center">
                      <div className="font-head text-base font-bold tabular-nums">{data.cacheState.capacity}</div>
                      <div className="text-[11px] text-neutral-300">LRU Cap</div>
                    </div>
                    <div className="bg-black text-white p-3 text-center">
                      <div className="font-head text-base font-bold tabular-nums">{data.cacheState.size}</div>
                      <div className="text-[11px] text-neutral-300">Cached</div>
                    </div>
                    <div className="bg-black text-white p-3 text-center">
                      <div className="font-head text-base font-bold tabular-nums">{data.totals.follows}</div>
                      <div className="text-[11px] text-neutral-300">Edges</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Bottom Table matching BrutAdmin Popular Products */}
            <Card className="overflow-hidden">
              <div className="p-5 flex items-center justify-between border-b-2 border-black">
                <div>
                  <h2 className="font-head text-lg font-bold text-black">Popular Posts</h2>
                  <p className="text-xs text-neutral-600">Highest-performing posts by views &amp; engagement</p>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/explore">
                    <span>View all</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-black text-white text-left font-head text-xs uppercase tracking-wider">
                      <th className="p-3.5">Post</th>
                      <th className="p-3.5 hidden sm:table-cell">Author</th>
                      <th className="p-3.5">Views</th>
                      <th className="p-3.5">Likes</th>
                      <th className="p-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-black">
                    {data.topTweets.map((t) => {
                      const statusLabel =
                        t.viewCount >= 1000 ? 'Trending' : t.viewCount >= 300 ? 'Active' : 'Growing'
                      const statusBg =
                        t.viewCount >= 1000
                          ? 'bg-[#c4ff83] text-black'
                          : t.viewCount >= 300
                          ? 'bg-[#ffdb33] text-black'
                          : 'bg-[#ffd2d2] text-black'
                      return (
                        <tr key={t.id} className="hover:bg-[#fffbe6] transition-colors">
                          <td className="p-3.5 max-w-md">
                            <Link href={`/post/${t.id}`} className="font-medium text-black hover:underline line-clamp-1">
                              {t.content}
                            </Link>
                          </td>
                          <td className="p-3.5 hidden sm:table-cell font-mono text-xs text-neutral-600">
                            @{t.authorUsername}
                          </td>
                          <td className="p-3.5 font-head font-bold tabular-nums">{formatCount(t.viewCount)}</td>
                          <td className="p-3.5 font-head font-bold tabular-nums">{formatCount(t.likeCount)}</td>
                          <td className="p-3.5">
                            <span
                              className={cn(
                                'inline-flex px-2 py-0.5 text-xs font-head font-bold border-2 border-black rounded',
                                statusBg
                              )}
                            >
                              {statusLabel}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </MainLayout>
  )
}

'use client'

import * as React from 'react'
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Code,
  Brain,
  Database,
  Search,
  Users,
  TrendingUp,
  Layers,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs'
import { Slider } from '@/components/ui/Slider'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip'
import { useToast } from '@/components/ui/Toast'
import { cn, formatCount } from '@/lib/utils'
import {
  SkipList,
  SocialGraph,
  CountMinSketch,
  InvertedIndex,
  LRUCache,
  HyperLogLog,
} from '@/lib/data-structures'

const sampleTweets = [
  { id: '1', content: 'Just learned about Skip Lists! They are amazing for sorted data.', score: 0.95 },
  { id: '2', content: 'Count-Min Sketch is perfect for trending topics.', score: 0.87 },
  { id: '3', content: 'Inverted Index makes search so fast.', score: 0.82 },
  { id: '4', content: 'LRU Cache keeps my timeline snappy.', score: 0.78 },
  { id: '5', content: 'HyperLogLog estimates unique viewers with tiny memory.', score: 0.73 },
  { id: '6', content: 'Social Graph BFS finds friends of friends.', score: 0.68 },
]

const sampleUsers = [
  { id: 'u1', username: 'alice', displayName: 'Alice Chen' },
  { id: 'u2', username: 'bob', displayName: 'Bob Smith' },
  { id: 'u3', username: 'carol', displayName: 'Carol Davis' },
  { id: 'u4', username: 'dave', displayName: 'Dave Wilson' },
  { id: 'u5', username: 'eve', displayName: 'Eve Brown' },
]

const sampleHashtags = [
  '#datastructures',
  '#algorithms',
  '#skipList',
  '#redis',
  '#search',
  '#cache',
  '#trending',
  '#systemdesign',
]

interface LabStructures {
  skipList: SkipList<{ id: string; score: number }>
  socialGraph: SocialGraph
  countMinSketch: CountMinSketch
  invertedIndex: InvertedIndex
  lruCache: LRUCache<string, any>
  hyperLogLog: HyperLogLog
}

function createInitialStructures(): LabStructures {
  const skipList = new SkipList<{ id: string; score: number }>()
  sampleTweets.forEach((t) => skipList.insert(t))

  const socialGraph = new SocialGraph()
  sampleUsers.forEach((u) => socialGraph.addUser(u.id, u))
  socialGraph.follow('u1', 'u2')
  socialGraph.follow('u1', 'u3')
  socialGraph.follow('u2', 'u3')
  socialGraph.follow('u2', 'u4')
  socialGraph.follow('u3', 'u4')
  socialGraph.follow('u4', 'u5')
  socialGraph.getSuggestions('u1')

  const countMinSketch = new CountMinSketch(10, 5)
  sampleHashtags.forEach((tag, i) => {
    countMinSketch.increment(tag, (8 - i) * 100)
  })
  countMinSketch.query('#datastructures')

  const invertedIndex = new InvertedIndex()
  sampleTweets.forEach((t) => invertedIndex.addDocument(t.id, t.content))
  invertedIndex.addDocument('u1', 'Alice Chen software engineer')
  invertedIndex.addDocument('u2', 'Bob Smith data scientist')
  invertedIndex.search('data structures')

  const lruCache = new LRUCache<string, any>(6)
  sampleTweets.slice(0, 4).forEach((t) => lruCache.put(t.id, { content: t.content, score: t.score }))

  const hyperLogLog = new HyperLogLog(6)
  for (let i = 0; i < 200; i++) {
    hyperLogLog.add(`user-${i % 65}`)
  }

  return { skipList, socialGraph, countMinSketch, invertedIndex, lruCache, hyperLogLog }
}

type LabTab =
  | 'skip-list'
  | 'social-graph'
  | 'count-min-sketch'
  | 'inverted-index'
  | 'lru-cache'
  | 'hyperloglog'

type AllVizStates = Record<LabTab, any>

function snapshotAll(s: LabStructures): AllVizStates {
  return {
    'skip-list': s.skipList.getVisualizationState(),
    'social-graph': s.socialGraph.getVisualizationState(),
    'count-min-sketch': s.countMinSketch.getVisualizationState(),
    'inverted-index': s.invertedIndex.getVisualizationState(),
    'lru-cache': s.lruCache.getVisualizationState(),
    hyperloglog: s.hyperLogLog.getVisualizationState(),
  }
}

export function DataStructureLab() {
  const { toast } = useToast()
  const isClient = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  const structuresRef = React.useRef<LabStructures | null>(null)
  const [vizStates, setVizStates] = React.useState<AllVizStates>(() =>
    snapshotAll(createInitialStructures())
  )

  React.useEffect(() => {
    if (!structuresRef.current) {
      const initial = createInitialStructures()
      structuresRef.current = initial
    }
  }, [])

  const [activeTab, setActiveTab] = React.useState<LabTab>('skip-list')
  const [animationSpeed, setAnimationSpeed] = React.useState(1)
  const [showCode, setShowCode] = React.useState(false)
  const [step, setStep] = React.useState(0)
  const [autoPlay, setAutoPlay] = React.useState(false)
  const [indexQuery, setIndexQuery] = React.useState('data structures')
  const [syncingLive, setSyncingLive] = React.useState(false)
  const [liveSynced, setLiveSynced] = React.useState(false)

  const getStructures = () => {
    if (!structuresRef.current) {
      structuresRef.current = createInitialStructures()
    }
    return structuresRef.current
  }

  const runDemo = React.useCallback(() => {
    const s = getStructures()
    switch (activeTab) {
      case 'skip-list': {
        const nextNum = s.skipList.getLength() + 1
        s.skipList.insert({
          id: `t${nextNum}`,
          score: Number((0.4 + Math.random() * 0.59).toFixed(2)),
        })
        break
      }
      case 'social-graph':
        s.socialGraph.getSuggestions('u1')
        break
      case 'count-min-sketch': {
        const tag = sampleHashtags[Math.floor(Math.random() * sampleHashtags.length)]
        s.countMinSketch.increment(tag, 45)
        s.countMinSketch.query(tag)
        break
      }
      case 'inverted-index':
        s.invertedIndex.search(indexQuery || 'data')
        break
      case 'lru-cache': {
        const randId = String(Math.floor(Math.random() * 8) + 1)
        const hit = s.lruCache.get(randId)
        if (!hit) {
          s.lruCache.put(`post-${Date.now().toString().slice(-4)}`, { cached: true })
        }
        break
      }
      case 'hyperloglog': {
        for (let i = 0; i < 25; i++) {
          s.hyperLogLog.add(`viewer-${Math.floor(Math.random() * 500)}`)
        }
        break
      }
    }
    setVizStates(snapshotAll(s))
    setStep((prev) => prev + 1)
  }, [activeTab, indexQuery])

  React.useEffect(() => {
    if (!autoPlay) return
    const delayMs = Math.max(350, Math.round(1400 / animationSpeed))
    const timer = setInterval(() => {
      runDemo()
    }, delayMs)
    return () => clearInterval(timer)
  }, [autoPlay, animationSpeed, runDemo])

  const resetDemo = () => {
    setAutoPlay(false)
    const fresh = createInitialStructures()
    structuresRef.current = fresh
    setVizStates(snapshotAll(fresh))
    setLiveSynced(false)
    setStep((s) => s + 1)
    toast('Visualizations reset to baseline dataset', 'info')
  }

  const loadLiveData = async () => {
    setSyncingLive(true)
    try {
      const [analyticsRes, searchRes, sidebarRes] = await Promise.all([
        fetch('/api/analytics', { cache: 'no-store' }),
        fetch('/api/tweets?type=explore&limit=10', { cache: 'no-store' }),
        fetch('/api/sidebar', { cache: 'no-store' }),
      ])
      if (!analyticsRes.ok || !searchRes.ok) throw new Error('Failed to load live DB')
      const analytics = await analyticsRes.json()
      const tweetsData = await searchRes.json()
      const sidebar = sidebarRes.ok ? await sidebarRes.json() : { whoToFollow: [] }

      const s = getStructures()
      s.skipList.clear()
      s.lruCache.clear()
      const liveTweets = tweetsData.tweets || []
      liveTweets.slice(0, 6).forEach((t: any, idx: number) => {
        const score = Number(Math.max(0.1, 0.99 - idx * 0.1).toFixed(2))
        s.skipList.insert({ id: t.id.slice(-6), score })
        s.lruCache.put(t.id.slice(-6), { content: t.content.slice(0, 30) })
        s.invertedIndex.addDocument(t.id.slice(-6), t.content)
      })

      const liveHashtags = analytics.hashtags || []
      liveHashtags.forEach((h: any) => {
        s.countMinSketch.increment(h.tag, h.actualCount || 1)
        s.countMinSketch.query(h.tag)
      })

      if (sidebar.whoToFollow?.length) {
        sidebar.whoToFollow.slice(0, 4).forEach((u: any) => {
          s.socialGraph.addUser(u.id, { username: u.username, displayName: u.displayName })
          s.socialGraph.follow('u1', u.id)
        })
        s.socialGraph.getSuggestions('u1')
      }

      setVizStates(snapshotAll(s))
      setLiveSynced(true)
      setStep((prev) => prev + 1)
      toast('Synced live database records into visualizations', 'success')
    } catch {
      toast('Could not load live database records', 'error')
    } finally {
      setSyncingLive(false)
    }
  }

  const handleSearchIndex = (q: string) => {
    setIndexQuery(q)
    const s = getStructures()
    s.invertedIndex.search(q)
    setVizStates(snapshotAll(s))
    setStep((sPrev) => sPrev + 1)
  }

  const tabs = [
    { value: 'skip-list', label: 'Skip List', icon: Layers, desc: 'Timeline ranking' },
    { value: 'social-graph', label: 'Social Graph', icon: Users, desc: 'BFS suggestions' },
    { value: 'count-min-sketch', label: 'Count-Min Sketch', icon: TrendingUp, desc: 'Trending frequency' },
    { value: 'inverted-index', label: 'Inverted Index', icon: Search, desc: 'BM25 search' },
    { value: 'lru-cache', label: 'LRU Cache', icon: Database, desc: 'Feed caching' },
    { value: 'hyperloglog', label: 'HyperLogLog', icon: Brain, desc: 'Unique viewers' },
  ] as const

  return (
    <div className="space-y-6" data-step={step}>
      {/* Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={liveSynced ? 'success' : 'secondary'}>
            {liveSynced ? 'Live DB Synced' : 'Demo Dataset'}
          </Badge>
          <span className="text-xs text-slate-500 tabular-nums">Steps: {step}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadLiveData} isLoading={syncingLive}>
            <RefreshCw className="h-4 w-4" />
            <span>Sync Live DB</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowCode(!showCode)}>
            <Code className="h-4 w-4" />
            <span>{showCode ? 'Hide Code' : 'Show Code'}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={resetDemo}>
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      {/* Tab Navigation */}
      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as typeof activeTab)}
        className="w-full"
      >
        <TabsList className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1.5 bg-white p-1.5 h-auto w-full">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="flex flex-col items-start justify-start gap-0.5 px-3 py-2 text-left h-auto w-full min-w-0 whitespace-normal overflow-hidden"
            >
              <div className="flex items-center gap-1.5 w-full min-w-0">
                <tab.icon className="h-4 w-4 text-black shrink-0" />
                <span className="font-head font-bold text-xs truncate">{tab.label}</span>
              </div>
              <span className="text-[11px] text-neutral-600 font-normal truncate w-full">{tab.desc}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map((tab) => (
          <TabsContent key={tab.value} value={tab.value} className="mt-4">
            {isClient ? (
              <VisualizationPanel
                tab={tab}
                state={vizStates[tab.value]}
                showCode={showCode}
                indexQuery={indexQuery}
                onSearchIndex={handleSearchIndex}
              />
            ) : (
              <div className="h-80 bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a] animate-pulse flex items-center justify-center font-head font-bold text-sm text-black/60">
                Initializing live data structures...
              </div>
            )}
          </TabsContent>
        ))}

        {/* Playback Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 p-4 bg-white border-2 border-black shadow-[4px_4px_0_0_#0a0a0a]">
          <div className="flex items-center gap-3">
            <label className="text-sm font-head font-bold text-black">Speed</label>
            <Slider
              value={[animationSpeed]}
              max={3}
              min={0.2}
              step={0.2}
              onValueChange={([v]) => setAnimationSpeed(v)}
              className="w-40"
            />
            <span className="text-xs font-mono font-bold text-black w-10 text-right tabular-nums">
              {animationSpeed.toFixed(1)}x
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={autoPlay ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setAutoPlay((v) => !v)}
              className="gap-1.5"
            >
              {autoPlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{autoPlay ? 'Pause' : 'Auto Play'}</span>
            </Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" onClick={runDemo} className="gap-1.5">
                  <SkipForward className="h-4 w-4" />
                  <span>Step</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Run single operation</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </Tabs>
    </div>
  )
}

interface TabConfig {
  value: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  desc: string
}

function VisualizationPanel({
  tab,
  state,
  showCode,
  indexQuery,
  onSearchIndex,
}: {
  tab: TabConfig
  state: any
  showCode: boolean
  indexQuery: string
  onSearchIndex: (q: string) => void
}) {
  switch (tab.value) {
    case 'skip-list':
      return <SkipListViz state={state} showCode={showCode} />
    case 'social-graph':
      return <SocialGraphViz state={state} showCode={showCode} />
    case 'count-min-sketch':
      return <CountMinSketchViz state={state} showCode={showCode} />
    case 'inverted-index':
      return (
        <InvertedIndexViz
          state={state}
          showCode={showCode}
          query={indexQuery}
          onSearch={onSearchIndex}
        />
      )
    case 'lru-cache':
      return <LRUCacheViz state={state} showCode={showCode} />
    case 'hyperloglog':
      return <HyperLogLogViz state={state} showCode={showCode} />
    default:
      return null
  }
}

function SkipListViz({ state, showCode }: { state: any; showCode: boolean }) {
  const { nodes, operation, highlightedNodes, searchPath } = state
  const canvasWidth = Math.max(640, nodes.length * 130 + 140)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-black" />
            Skip List — Timeline Ranking
          </CardTitle>
          <CardDescription>
            Redis Sorted Sets use Skip Lists for O(log n) insertion, search, and range queries.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative h-64 bg-[#fbfaf5] border-2 border-black overflow-x-auto">
            <div className="relative h-full" style={{ minWidth: `${canvasWidth}px` }}>
              <div className="absolute inset-0 flex flex-col">
                {[3, 2, 1, 0].map((level) => (
                  <div key={level} className="flex-1 border-t border-dashed border-black/20 flex items-end px-3 pb-1.5">
                    <span className="text-[11px] font-mono font-bold text-neutral-500">L{level}</span>
                  </div>
                ))}
              </div>

              <div className="absolute left-12 bottom-6 z-20">
                <div className="px-2.5 py-1.5 text-xs font-mono font-bold bg-black text-white border-2 border-black shadow-[2px_2px_0_0_#ffdb33]">
                  HEAD
                </div>
              </div>

              {nodes.map((node: any, idx: number) => (
                <div
                  key={node.id}
                  className="absolute animate-scale-in"
                  style={{
                    left: `${idx * 108 + 100}px`,
                    bottom: `${24 + Math.min(3, node.level) * 48}px`,
                    zIndex: node.level + 10,
                  }}
                >
                  <div
                    className={cn(
                      'px-2.5 py-1.5 text-xs font-mono font-bold border-2 border-black bg-white shadow-[2px_2px_0_0_#000] transition-colors',
                      highlightedNodes.includes(node.value) && 'bg-[#ffdb33]',
                      searchPath.includes(node.value) && 'bg-[#c4ff83]'
                    )}
                  >
                    <div className="flex items-center gap-1">
                      <span className="text-black">{node.value.slice(0, 6)}</span>
                      <span className="text-black">({node.score.toFixed(2)})</span>
                    </div>
                    <div className="flex gap-1 mt-1">
                      {Array.from({ length: Math.min(4, node.level + 1) }, (_, i) => (
                        <span key={i} className="w-1.5 h-1.5 bg-black" />
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#fffbe6] border-2 border-black text-xs">
            <div className="flex items-center gap-2">
              <Badge variant={operation === 'insert' ? 'success' : operation === 'range' ? 'warning' : 'default'}>
                {operation.toUpperCase()}
              </Badge>
              <span className="font-medium text-black">
                {operation === 'insert' && 'Inserted scored post into randomized skip levels.'}
                {operation === 'range' && `Range query returned ${highlightedNodes.length} items.`}
                {operation === 'idle' && 'Click Step to insert a scored post.'}
              </span>
            </div>
            <span className="font-mono font-bold text-black">Nodes: {nodes.length}</span>
          </div>
        </CardContent>
      </Card>

      {showCode && (
        <CodeBlock
          language="typescript"
          code={`// Skip List O(log n) insertion
for (let i = this.maxLevel; i >= 0; i--) {
  while (current.forward[i] && current.forward[i].score < value.score) {
    current = current.forward[i]
  }
  update[i] = current
}`}
        />
      )}
    </div>
  )
}

function SocialGraphViz({ state, showCode }: { state: any; showCode: boolean }) {
  const { nodes, edges, bfsQueue, visited, operation } = state

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-amber-600" />
            Social Graph — Adjacency List + BFS
          </CardTitle>
          <CardDescription>
            2-hop Breadth-First Search discovers &ldquo;Who to Follow&rdquo; recommendations ranked by mutual connections.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative h-72 bg-[#fbfaf5] border-2 border-black overflow-hidden">
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 600 300" preserveAspectRatio="none">
              {edges.map((edge: any, i: number) => {
                const fromNode = nodes.find((n: any) => n.id === edge.from)
                const toNode = nodes.find((n: any) => n.id === edge.to)
                if (!fromNode || !toNode) return null
                return (
                  <line
                    key={i}
                    x1={fromNode.x}
                    y1={fromNode.y}
                    x2={toNode.x}
                    y2={toNode.y}
                    stroke={edge.type === 'mutual' ? '#000000' : '#737373'}
                    strokeWidth={edge.type === 'mutual' ? 2.5 : 1.5}
                    strokeDasharray="5,4"
                  />
                )
              })}
            </svg>

            {nodes.map((node: any) => (
              <div
                key={node.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{
                  left: `${(node.x / 600) * 100}%`,
                  top: `${(node.y / 300) * 100}%`,
                }}
              >
                <div
                  className={cn(
                    'relative w-11 h-11 rounded-full flex items-center justify-center font-head font-bold text-sm text-black shadow-[2px_2px_0_0_#000] border-2 border-black',
                    node.type === 'current' && 'bg-[#ffdb33]',
                    node.type === 'suggested' && 'bg-[#c4ff83]',
                    node.type === 'mutual' && 'bg-[#c4a1ff]',
                    node.type === 'user' && 'bg-white'
                  )}
                >
                  {node.label.charAt(0).toUpperCase()}
                  {node.distance !== undefined && (
                    <span className="absolute -top-1 -right-1 bg-black text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                      {node.distance}
                    </span>
                  )}
                </div>
                <span className="mt-1 px-1.5 py-0.5 bg-white border border-black text-[11px] font-head font-bold text-black">
                  @{node.label}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Users" value={nodes.length} icon={Users} color="slate" />
            <StatCard label="Follows" value={edges.length} icon={Layers} color="amber" />
            <StatCard
              label="Mutual"
              value={edges.filter((e: any) => e.type === 'mutual').length}
              icon={Users}
              color="emerald"
            />
            <StatCard label="BFS Visited" value={visited.length} icon={Search} color="sky" />
          </div>

          {bfsQueue.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <Badge variant="info">{operation.toUpperCase()}</Badge>
              <span className="font-medium text-slate-600">BFS Order:</span>
              {bfsQueue.slice(0, 8).map((id: string) => (
                <span key={id} className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-slate-700">
                  {id}
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showCode && (
        <CodeBlock
          language="typescript"
          code={`// 2-hop BFS for "Who to Follow"
const queue = [{ id: userId, depth: 0 }]
const visited = new Set([userId])
while (queue.length > 0) {
  const { id, depth } = queue.shift()!
  if (depth >= 2) continue
  // Explore adjacent followers and rank by mutual connections
}`}
        />
      )}
    </div>
  )
}

function CountMinSketchViz({ state, showCode }: { state: any; showCode: boolean }) {
  const { matrix, hashFunctions, queries, highlightedCells } = state

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-amber-600" />
            Count-Min Sketch — Trending Topics
          </CardTitle>
          <CardDescription>
            Sub-linear frequency estimation across independent pairwise hash functions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto border-2 border-black">
            <table className="w-full border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-black text-white">
                  <th className="p-2 text-left">Hash</th>
                  {Array.from({ length: 10 }, (_, i) => (
                    <th key={i} className="p-2 text-center">
                      C{i}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((row: number[], rowIdx: number) => (
                  <tr key={rowIdx} className="border-t-2 border-black">
                    <td className="p-2 font-bold text-black bg-[#f4f4f4]">h{rowIdx + 1}</td>
                    {row.map((cell, colIdx) => {
                      const active = highlightedCells.some(
                        (h: any) => h.row === rowIdx && h.col === colIdx
                      )
                      return (
                        <td
                          key={colIdx}
                          className={cn(
                            'p-2 text-center transition-colors tabular-nums border-l border-black/20',
                            active && 'bg-[#ffdb33] text-black font-bold',
                            !active && cell > 1000 && 'bg-[#fae583]/60 text-black font-bold'
                          )}
                        >
                          {cell}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono">
            {hashFunctions.map((fn: any, i: number) => (
              <div key={i} className="p-2.5 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000]">
                <div className="text-black/60 font-bold">h{i + 1}(x)</div>
                <div className="text-black font-bold truncate">a={fn.a}</div>
                <div className="text-black/60 truncate">b={fn.b}</div>
              </div>
            ))}
          </div>

          {queries.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-head text-sm font-bold text-black">Recent Frequency Queries</h4>
              {queries.slice(-4).map((q: any, i: number) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2.5 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000] text-xs"
                >
                  <span className="font-mono font-bold text-black">{q.item}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="bg-[#ffdb33] px-2 py-0.5 border border-black font-bold text-black">Est: {q.estimatedCount}</span>
                    <span className="text-black/70 font-semibold">Actual: {q.actualCount}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showCode && (
        <CodeBlock
          language="typescript"
          code={`// Count-Min Sketch Query = min across all hash rows
let minCount = Infinity
for (let i = 0; i < this.depth; i++) {
  minCount = Math.min(minCount, this.matrix[i][this.hash(item, i)])
}`}
        />
      )}
    </div>
  )
}

function InvertedIndexViz({
  state,
  showCode,
  query,
  onSearch,
}: {
  state: any
  showCode: boolean
  query: string
  onSearch: (q: string) => void
}) {
  const { terms, queryTerms, results } = state
  const [localQuery, setLocalQuery] = React.useState(query)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSearch(localQuery)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5 text-black" />
            Inverted Index — Full-Text Search (BM25)
          </CardTitle>
          <CardDescription>
            Maps tokens to document postings and ranks results using TF-IDF saturation and length normalization.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="flex items-center gap-2 p-3 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000]">
            <Search className="h-4 w-4 text-black shrink-0" />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Search indexed documents (e.g. skip lists, cache, search)..."
              className="flex-1 bg-white border-2 border-black px-3 py-1.5 text-sm font-medium text-black focus:outline-none focus:bg-[#fffbe6]"
            />
            <Button type="submit" size="sm" variant="primary">
              Search
            </Button>
          </form>

          {queryTerms.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-black font-bold">Tokenized query:</span>
              {queryTerms.map((term: string, i: number) => (
                <Badge key={i} variant="info">
                  {term}
                </Badge>
              ))}
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-head text-sm font-bold text-black">BM25 Ranked Matches</h4>
              {results.map((result: any) => (
                <div
                  key={result.docId}
                  className="flex items-center justify-between p-2.5 border-2 border-black bg-white shadow-[2px_2px_0_0_#000] text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-black">Doc #{result.docId}</span>
                    {result.matchedTerms.map((t: string, idx: number) => (
                      <Badge key={`${t}-${idx}`} variant="secondary">
                        {t}
                      </Badge>
                    ))}
                  </div>
                  <Badge variant="success">BM25: {result.score.toFixed(3)}</Badge>
                </div>
              ))}
            </div>
          )}

          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            <h4 className="font-head text-sm font-bold text-black">Index Terms (Top 15)</h4>
            {terms.slice(0, 15).map((term: any, i: number) => (
              <div
                key={term.term}
                className={cn(
                  'flex items-center gap-2.5 p-2 border-2 border-black text-xs bg-white',
                  queryTerms.includes(term.term) && 'bg-[#fae583]'
                )}
              >
                <span className="font-mono font-bold text-black/60 w-5 text-right">{i + 1}.</span>
                <span className="font-bold text-black w-28 truncate">{term.term}</span>
                <Badge variant="outline">DF: {term.postings.length}</Badge>
                <Badge variant="secondary">IDF: {term.idf.toFixed(2)}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {showCode && (
        <CodeBlock
          language="typescript"
          code={`// BM25 Scoring per matching term
const idf = Math.log((N - df + 0.5) / (df + 0.5)) + 1
const bm25 = idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLen / avgDocLen)))`}
        />
      )}
    </div>
  )
}

function LRUCacheViz({ state, showCode }: { state: any; showCode: boolean }) {
  const { capacity, size, nodes, head, tail, operation, highlightedKey, evictedKey } = state

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-black" />
            LRU Cache — Feed &amp; Profile Caching
          </CardTitle>
          <CardDescription>
            O(1) lookup and eviction using a Hash Map paired with a Doubly Linked List.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#fbfaf5] border-2 border-black shadow-[2px_2px_0_0_#000] text-xs">
            <div className="flex items-center gap-3 font-medium text-black">
              <span>
                Capacity: <strong>{capacity}</strong>
              </span>
              <span>
                Size: <strong>{size}</strong>
              </span>
              <div className="w-28 h-3 bg-white border-2 border-black overflow-hidden">
                <div
                  className="h-full bg-[#ffdb33] transition-all duration-300"
                  style={{ width: `${capacity > 0 ? (size / capacity) * 100 : 0}%` }}
                />
              </div>
            </div>
            <div className="font-mono font-bold text-black">
              HEAD: <span className="bg-[#c4ff83] px-1.5 py-0.5 border border-black">{head || 'null'}</span> · TAIL:{' '}
              <span className="bg-[#ffd2d2] px-1.5 py-0.5 border border-black">{tail || 'null'}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 py-2">
            {nodes.map((node: any) => (
              <div
                key={node.key}
                className={cn(
                  'w-36 border-2 border-black p-2.5 bg-white shadow-[3px_3px_0_0_#000] transition-all',
                  node.isHead && 'bg-[#c4ff83]',
                  node.isTail && !node.isHead && 'bg-[#ffd2d2]',
                  highlightedKey === node.key && 'ring-2 ring-black -translate-y-0.5 bg-[#ffdb33]'
                )}
              >
                <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                  <span className="text-black">{node.isHead ? 'HEAD' : ''}</span>
                  <span className="text-[#e63946]">{node.isTail ? 'TAIL' : ''}</span>
                </div>
                <div className="font-mono text-xs font-bold text-black truncate">{node.key}</div>
                <div className="text-[11px] font-medium text-black/70 truncate mt-0.5">{node.value}</div>
                <div className="text-[10px] font-mono font-bold text-black/60 mt-1">Hits: {node.accessCount}</div>
              </div>
            ))}
          </div>

          <div className="p-3 bg-[#fbfaf5] border-2 border-black flex items-center gap-2 text-xs">
            <Badge variant={operation === 'evict' ? 'destructive' : operation === 'get' ? 'info' : 'success'}>
              {operation.toUpperCase()}
            </Badge>
            <span className="font-medium text-black">
              {operation === 'get' && `Cache hit: "${highlightedKey}" moved to HEAD.`}
              {operation === 'put' && `Inserted "${highlightedKey}" at HEAD.`}
              {operation === 'evict' && `Inserted "${highlightedKey}", evicted LRU "${evictedKey}".`}
              {operation === 'idle' && 'Click Step to simulate cache access.'}
            </span>
          </div>
        </CardContent>
      </Card>

      {showCode && (
        <CodeBlock
          language="typescript"
          code={`// LRU Cache O(1) get/put
if (this.cache.size >= this.capacity) {
  this.evictTail()
}
this.moveToHead(key)`}
        />
      )}
    </div>
  )
}

function HyperLogLogViz({ state, showCode }: { state: any; showCode: boolean }) {
  const { registers, precision, estimatedCount, highlightedRegisters } = state

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-amber-600" />
            HyperLogLog — Unique Viewer Estimation
          </CardTitle>
          <CardDescription>
            Estimates cardinality of massive streams using harmonic mean across {2 ** precision} tiny registers.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Precision (p)" value={precision} icon={Layers} color="slate" />
            <StatCard label="Registers (m)" value={2 ** precision} icon={Database} color="amber" />
            <StatCard label="Memory" value={`${2 ** precision} B`} icon={Brain} color="emerald" />
            <StatCard label="Est. Unique" value={formatCount(Math.round(estimatedCount))} icon={Users} color="sky" />
          </div>

          <div className="h-36 flex items-end gap-1 p-3 bg-[#fbfaf5] border-2 border-black overflow-x-auto">
            {registers.map((reg: number, i: number) => (
              <div key={i} className="flex-1 min-w-[10px] flex flex-col items-center justify-end h-full">
                <div
                  className={cn(
                    'w-full border border-black transition-all duration-300',
                    highlightedRegisters.includes(i) ? 'bg-[#e63946]' : 'bg-[#ffdb33]'
                  )}
                  style={{ height: `${Math.max(8, Math.min(100, reg * 14))}%` }}
                  title={`Register ${i}: ${reg}`}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {showCode && (
        <CodeBlock
          language="typescript"
          code={`// HyperLogLog cardinality estimate
const sum = registers.reduce((acc, r) => acc + Math.pow(2, -r), 0)
const estimate = alpha * m * m / sum`}
        />
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string
  value: React.ReactNode
  icon: React.ComponentType<{ className?: string }>
  color: 'slate' | 'amber' | 'emerald' | 'sky' | 'rose'
}) {
  const colors = {
    slate: 'bg-white text-black',
    amber: 'bg-[#fae583] text-black',
    emerald: 'bg-[#c4ff83] text-black',
    sky: 'bg-[#c4a1ff] text-black',
    rose: 'bg-[#ffd2d2] text-black',
  }

  return (
    <div className={cn('p-3.5 border-2 border-black shadow-[2px_2px_0_0_#000]', colors[color])}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-head font-bold opacity-80">{label}</p>
          <p className="font-head text-xl font-bold mt-0.5 tabular-nums">{value}</p>
        </div>
        <Icon className="h-6 w-6 opacity-70" />
      </div>
    </div>
  )
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = React.useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore
    }
  }
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="flex items-center justify-between px-4 py-2.5 bg-black border-b-2 border-black">
          <span className="text-xs text-[#ffdb33] font-mono font-bold uppercase">{language}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-white hover:text-black hover:bg-[#ffdb33]"
            onClick={handleCopy}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#c4ff83]" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="text-xs font-bold">{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </div>
        <pre className="p-4 overflow-x-auto text-xs bg-[#1a1815] text-[#fbfaf5] leading-relaxed font-mono">
          <code>{code}</code>
        </pre>
      </CardContent>
    </Card>
  )
}

// ============================================
// DATA STRUCTURE ENGINE
// Real implementations of data structures used in X.com
// Each includes visualization state for the UI
// ============================================

// --------------------------------------------
// 1. SKIP LIST - Used for Timeline/Feed Ranking
// Redis Sorted Sets are implemented as Skip Lists
// O(log n) insert, search, range queries
// --------------------------------------------

export interface SkipListNode<T> {
  value: T
  score: number
  forward: (SkipListNode<T> | null)[]
  level: number
}

export interface SkipListVisualizationState {
  nodes: Array<{
    id: string
    value: string
    score: number
    level: number
    x: number
    y: number
    forward: Array<{ level: number; targetId: string | null }>
  }>
  searchPath: string[]
  operation: 'insert' | 'search' | 'range' | 'idle'
  highlightedNodes: string[]
}

export class SkipList<T extends { id: string; score: number }> {
  private head: SkipListNode<T>
  private tail: SkipListNode<T> | null = null
  private maxLevel: number
  private probability: number
  private length: number = 0
  private visualizationState: SkipListVisualizationState = {
    nodes: [],
    searchPath: [],
    operation: 'idle',
    highlightedNodes: [],
  }

  constructor(maxLevel: number = 16, probability: number = 0.5) {
    this.maxLevel = maxLevel
    this.probability = probability
    this.head = this.createNode(null as unknown as T, -Infinity, maxLevel)
  }

  private createNode(value: T | null, score: number, level: number): SkipListNode<T> {
    return {
      value: value!,
      score,
      forward: new Array(level + 1).fill(null),
      level,
    }
  }

  private randomLevel(): number {
    let level = 0
    while (Math.random() < this.probability && level < this.maxLevel) {
      level++
    }
    return level
  }

  private updateVisualization() {
    const nodes: SkipListVisualizationState['nodes'] = []
    const nodeMap = new Map<SkipListNode<T>, string>()
    let current = this.head.forward[0]
    let index = 0

    while (current) {
      const id = `node-${current.value.id}`
      nodeMap.set(current, id)
      current = current.forward[0]
    }

    current = this.head.forward[0]
    while (current) {
      const id = nodeMap.get(current)!
      const forward = current.forward.map((f, level) => ({
        level,
        targetId: f ? nodeMap.get(f) || null : null,
      }))
      nodes.push({
        id,
        value: current.value.id,
        score: current.score,
        level: current.level,
        x: index * 120 + 60,
        y: 100 - current.level * 15,
        forward,
      })
      current = current.forward[0]
      index++
    }

    this.visualizationState.nodes = nodes
  }

  insert(value: T): boolean {
    this.visualizationState.operation = 'insert'
    this.visualizationState.highlightedNodes = [value.id]

    const update = new Array(this.maxLevel + 1).fill(null).map(() => this.head)
    let current: SkipListNode<T> | null = this.head

    for (let i = this.maxLevel; i >= 0; i--) {
      let next: SkipListNode<T> | null = current?.forward[i] ?? null
      while (next && next.score < value.score) {
        current = next
        next = current?.forward[i] ?? null
      }
      update[i] = current
    }

    const nextNode = current.forward[0]
    current = nextNode

    if (current && current.value.id === value.id) {
      current.value = value
      current.score = value.score
      this.updateVisualization()
      return false
    }

    const level = this.randomLevel()
    const newNode = this.createNode(value, value.score, level)

    for (let i = 0; i <= level; i++) {
      newNode.forward[i] = update[i].forward[i]
      update[i].forward[i] = newNode
    }

    this.length++
    this.updateVisualization()
    return true
  }

  search(score: number): T | null {
    this.visualizationState.operation = 'search'
    this.visualizationState.searchPath = []
    this.visualizationState.highlightedNodes = []

    let current: SkipListNode<T> | null = this.head

    for (let i = this.maxLevel; i >= 0; i--) {
      let next: SkipListNode<T> | null = current?.forward[i] ?? null
      while (next && next.score < score) {
        this.visualizationState.searchPath.push(next.value.id)
        current = next
        next = current?.forward[i] ?? null
      }
    }

    current = current?.forward[0] ?? null

    if (current && current.score === score) {
      this.visualizationState.highlightedNodes = [current.value.id]
      this.updateVisualization()
      return current.value
    }

    this.updateVisualization()
    return null
  }

  rangeQuery(minScore: number, maxScore: number, limit: number = 50): T[] {
    this.visualizationState.operation = 'range'
    const results: T[] = []

    let current: SkipListNode<T> | null = this.head

    for (let i = this.maxLevel; i >= 0; i--) {
      let next: SkipListNode<T> | null = current?.forward[i] ?? null
      while (next && next.score < minScore) {
        current = next
        next = current?.forward[i] ?? null
      }
    }

    current = current?.forward[0] ?? null
    this.visualizationState.highlightedNodes = []

    while (current && current.score <= maxScore && results.length < limit) {
      results.push(current.value)
      this.visualizationState.highlightedNodes.push(current.value.id)
      current = current?.forward[0] ?? null
    }

    this.updateVisualization()
    return results
  }

  getVisualizationState(): SkipListVisualizationState {
    return { ...this.visualizationState }
  }

  getLength(): number {
    return this.length
  }

  clear() {
    this.head = this.createNode(null as unknown as T, -Infinity, this.maxLevel)
    this.length = 0
    this.updateVisualization()
  }
}

// --------------------------------------------
// 2. ADJACENCY LIST + BFS - Social Graph
// Used for: Followers, Following, "Who to Follow" suggestions
// --------------------------------------------

export interface SocialGraphVisualizationState {
  nodes: Array<{
    id: string
    label: string
    x: number
    y: number
    type: 'user' | 'current' | 'suggested' | 'mutual'
    connections: string[]
    distance?: number
  }>
  edges: Array<{ from: string; to: string; type: 'follows' | 'followed-by' | 'mutual' }>
  bfsQueue: string[]
  visited: string[]
  currentStep: number
  operation: 'idle' | 'bfs' | 'suggestions' | 'mutual'
}

export class SocialGraph {
  private adjacencyList: Map<string, Set<string>> = new Map()
  private reverseAdjacencyList: Map<string, Set<string>> = new Map()
  private userData: Map<string, { username: string; displayName: string; avatarUrl?: string }> = new Map()
  private visualizationState: SocialGraphVisualizationState = {
    nodes: [],
    edges: [],
    bfsQueue: [],
    visited: [],
    currentStep: 0,
    operation: 'idle',
  }

  addUser(userId: string, data: { username: string; displayName: string; avatarUrl?: string }) {
    this.userData.set(userId, data)
    if (!this.adjacencyList.has(userId)) {
      this.adjacencyList.set(userId, new Set())
    }
    if (!this.reverseAdjacencyList.has(userId)) {
      this.reverseAdjacencyList.set(userId, new Set())
    }
  }

  follow(followerId: string, followingId: string) {
    this.adjacencyList.get(followerId)?.add(followingId)
    this.reverseAdjacencyList.get(followingId)?.add(followerId)
    this.updateVisualization()
  }

  unfollow(followerId: string, followingId: string) {
    this.adjacencyList.get(followerId)?.delete(followingId)
    this.reverseAdjacencyList.get(followingId)?.delete(followerId)
    this.updateVisualization()
  }

  getFollowers(userId: string): string[] {
    return Array.from(this.reverseAdjacencyList.get(userId) || [])
  }

  getFollowing(userId: string): string[] {
    return Array.from(this.adjacencyList.get(userId) || [])
  }

  getMutualFollows(userId: string, otherId: string): string[] {
    const following = this.adjacencyList.get(userId) || new Set()
    const otherFollowers = this.reverseAdjacencyList.get(otherId) || new Set()
    return Array.from(following).filter(id => otherFollowers.has(id))
  }

  // BFS for "Who to Follow" suggestions - 2 hops max
  getSuggestions(userId: string, limit: number = 10): Array<{ userId: string; score: number; reason: string }> {
    this.visualizationState.operation = 'suggestions'
    this.visualizationState.bfsQueue = [userId]
    this.visualizationState.visited = [userId]
    this.visualizationState.currentStep = 0

    const suggestions = new Map<string, { score: number; reason: string }>()
    const queue: Array<{ id: string; depth: number }> = [{ id: userId, depth: 0 }]
    const visited = new Set([userId])

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!
      this.visualizationState.currentStep++

      if (depth >= 2) continue

      const following = this.adjacencyList.get(id) || new Set()
      for (const followedId of following) {
        if (!visited.has(followedId)) {
          visited.add(followedId)
          this.visualizationState.bfsQueue.push(followedId)
          queue.push({ id: followedId, depth: depth + 1 })

          // Their followers are potential suggestions
          const theirFollowers = this.reverseAdjacencyList.get(followedId) || new Set()
          for (const followerId of theirFollowers) {
            if (followerId !== userId && !this.isFollowing(userId, followerId)) {
              const existing = suggestions.get(followerId)
              const mutualCount = this.getMutualFollows(userId, followerId).length
              const score = mutualCount * 10 + (depth === 0 ? 5 : 2)
              if (!existing || existing.score < score) {
                suggestions.set(followerId, {
                  score,
                  reason: mutualCount > 0
                    ? `${mutualCount} mutual connection${mutualCount > 1 ? 's' : ''}`
                    : `Follows @${this.userData.get(followedId)?.username || 'user'}`,
                })
              }
            }
          }
        }
      }
    }

    this.visualizationState.visited = Array.from(visited)
    this.updateVisualization()

    return Array.from(suggestions.entries())
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, limit)
      .map(([userId, data]) => ({ userId, ...data }))
  }

  private isFollowing(followerId: string, followingId: string): boolean {
    return this.adjacencyList.get(followerId)?.has(followingId) || false
  }

  private updateVisualization() {
    const nodes: SocialGraphVisualizationState['nodes'] = []
    const edges: SocialGraphVisualizationState['edges'] = []
    const entries = Array.from(this.userData.entries())
    const total = Math.max(entries.length, 1)
    const cx = 300
    const cy = 150
    const rx = 200
    const ry = 95

    const visitedSet = new Set(this.visualizationState.visited)
    const rootId = this.visualizationState.bfsQueue[0]

    entries.forEach(([id, data], idx) => {
      const angle = (2 * Math.PI * idx) / total - Math.PI / 2
      const isRoot = id === rootId
      const isDirectFollow = rootId ? this.isFollowing(rootId, id) : false
      const isVisited = visitedSet.has(id)

      let type: 'user' | 'current' | 'suggested' | 'mutual' = 'user'
      let distance: number | undefined
      if (isRoot) {
        type = 'current'
        distance = 0
      } else if (isDirectFollow) {
        type = 'mutual'
        distance = 1
      } else if (isVisited) {
        type = 'suggested'
        distance = 2
      }

      nodes.push({
        id,
        label: data.username,
        x: Math.round(cx + (isRoot ? 0 : rx * Math.cos(angle))),
        y: Math.round(cy + (isRoot ? 0 : ry * Math.sin(angle))),
        type,
        connections: Array.from(this.adjacencyList.get(id) || []),
        distance,
      })
    })

    this.adjacencyList.forEach((following, followerId) => {
      following.forEach(followingId => {
        const isMutual = this.adjacencyList.get(followingId)?.has(followerId) ?? false
        edges.push({
          from: followerId,
          to: followingId,
          type: isMutual ? 'mutual' : 'follows',
        })
      })
    })

    this.visualizationState.nodes = nodes
    this.visualizationState.edges = edges
  }

  getVisualizationState(): SocialGraphVisualizationState {
    return { ...this.visualizationState }
  }
}

// --------------------------------------------
// 3. COUNT-MIN SKETCH - Trending Topics
// Probabilistic data structure for frequency estimation
// Used for: Real-time trending hashtags, topics
// --------------------------------------------

export interface CountMinSketchVisualizationState {
  matrix: number[][]
  hashFunctions: Array<{ a: number; b: number; prime: number }>
  queries: Array<{ item: string; estimatedCount: number; actualCount: number }>
  operation: 'idle' | 'increment' | 'query' | 'top-k'
  highlightedCells: Array<{ row: number; col: number }>
}

export class CountMinSketch {
  private matrix: number[][]
  private width: number
  private depth: number
  private hashFunctions: Array<{ a: number; b: number; prime: number }> = []
  private actualCounts: Map<string, number> = new Map()
  private visualizationState: CountMinSketchVisualizationState = {
    matrix: [],
    hashFunctions: [],
    queries: [],
    operation: 'idle',
    highlightedCells: [],
  }

  constructor(width: number = 10, depth: number = 5) {
    this.width = width
    this.depth = depth
    this.matrix = Array(depth).fill(null).map(() => Array(width).fill(0))
    this.initializeHashFunctions()
    this.visualizationState.matrix = this.matrix.map(row => [...row])
    this.visualizationState.hashFunctions = [...this.hashFunctions]
  }

  private initializeHashFunctions() {
    const primes = [999983, 999979, 999961, 999953, 999931, 999917, 999907, 999883]
    for (let i = 0; i < this.depth; i++) {
      this.hashFunctions.push({
        a: Math.floor(Math.random() * (primes[i] - 1)) + 1,
        b: Math.floor(Math.random() * primes[i]),
        prime: primes[i],
      })
    }
  }

  private hash(item: string, fnIndex: number): number {
    let hash = 0
    for (let i = 0; i < item.length; i++) {
      hash = (hash * 31 + item.charCodeAt(i)) % this.hashFunctions[fnIndex].prime
    }
    return ((this.hashFunctions[fnIndex].a * hash + this.hashFunctions[fnIndex].b) %
      this.hashFunctions[fnIndex].prime) %
      this.width
  }

  increment(item: string, count: number = 1) {
    this.visualizationState.operation = 'increment'
    this.visualizationState.highlightedCells = []

    this.actualCounts.set(item, (this.actualCounts.get(item) || 0) + count)

    for (let i = 0; i < this.depth; i++) {
      const col = this.hash(item, i)
      this.matrix[i][col] += count
      this.visualizationState.highlightedCells.push({ row: i, col })
    }

    this.visualizationState.matrix = this.matrix.map(row => [...row])
  }

  query(item: string): number {
    this.visualizationState.operation = 'query'
    this.visualizationState.highlightedCells = []

    let minCount = Infinity
    for (let i = 0; i < this.depth; i++) {
      const col = this.hash(item, i)
      minCount = Math.min(minCount, this.matrix[i][col])
      this.visualizationState.highlightedCells.push({ row: i, col })
    }

    const actualCount = this.actualCounts.get(item) || 0
    this.visualizationState.queries.push({
      item,
      estimatedCount: minCount,
      actualCount,
    })

    return minCount
  }

  topK(k: number): Array<{ item: string; estimatedCount: number }> {
    this.visualizationState.operation = 'top-k'

    const items = Array.from(this.actualCounts.keys())
    return items
      .map(item => ({ item, estimatedCount: this.query(item) }))
      .sort((a, b) => b.estimatedCount - a.estimatedCount)
      .slice(0, k)
  }

  getVisualizationState(): CountMinSketchVisualizationState {
    return { ...this.visualizationState }
  }

  getMatrix(): number[][] {
    return this.matrix.map(row => [...row])
  }
}

// --------------------------------------------
// 4. INVERTED INDEX + BM25 - Search
// Used for: Full-text search across tweets, users
// --------------------------------------------

export interface InvertedIndexVisualizationState {
  terms: Array<{
    term: string
    postings: Array<{ docId: string; frequency: number; positions: number[]; bm25Score: number }>
    idf: number
  }>
  queryTerms: string[]
  results: Array<{ docId: string; score: number; matchedTerms: string[] }>
  operation: 'idle' | 'index' | 'search'
}

export class InvertedIndex {
  private index: Map<string, Map<string, { frequency: number; positions: number[] }>> = new Map()
  private docLengths: Map<string, number> = new Map()
  private totalDocs: number = 0
  private avgDocLength: number = 0
  private k1: number = 1.2
  private b: number = 0.75
  private visualizationState: InvertedIndexVisualizationState = {
    terms: [],
    queryTerms: [],
    results: [],
    operation: 'idle',
  }

  addDocument(docId: string, text: string) {
    this.visualizationState.operation = 'index'
    const terms = this.tokenize(text)
    this.docLengths.set(docId, terms.length)
    this.totalDocs++
    this.avgDocLength = Array.from(this.docLengths.values()).reduce((a, b) => a + b, 0) / this.totalDocs

    terms.forEach((term, position) => {
      if (!this.index.has(term)) {
        this.index.set(term, new Map())
      }
      const postings = this.index.get(term)!
      if (!postings.has(docId)) {
        postings.set(docId, { frequency: 0, positions: [] })
      }
      const posting = postings.get(docId)!
      posting.frequency++
      posting.positions.push(position)
    })

    this.updateVisualization()
  }

  removeDocument(docId: string) {
    this.docLengths.delete(docId)
    this.totalDocs = this.docLengths.size
    this.avgDocLength = this.totalDocs > 0
      ? Array.from(this.docLengths.values()).reduce((a, b) => a + b, 0) / this.totalDocs
      : 0

    this.index.forEach((postings, term) => {
      postings.delete(docId)
      if (postings.size === 0) {
        this.index.delete(term)
      }
    })

    this.updateVisualization()
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s#@]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length > 0)
  }

  search(query: string, limit: number = 20): Array<{ docId: string; score: number; matchedTerms: string[] }> {
    this.visualizationState.operation = 'search'
    const queryTerms = this.tokenize(query)
    this.visualizationState.queryTerms = queryTerms

    const scores = new Map<string, { score: number; matchedTerms: string[] }>()

    queryTerms.forEach(term => {
      const postings = this.index.get(term)
      if (!postings) return

      const df = postings.size
      const idf = Math.log((this.totalDocs - df + 0.5) / (df + 0.5)) + 1

      postings.forEach((posting, docId) => {
        const tf = posting.frequency
        const docLen = this.docLengths.get(docId) || 1
        const numerator = tf * (this.k1 + 1)
        const denominator = tf + this.k1 * (1 - this.b + this.b * (docLen / this.avgDocLength))
        const bm25Score = idf * (numerator / denominator)

        const existing = scores.get(docId) || { score: 0, matchedTerms: [] }
        existing.score += bm25Score
        existing.matchedTerms.push(term)
        scores.set(docId, existing)
      })
    })

    const results = Array.from(scores.entries())
      .map(([docId, data]) => ({ docId, ...data }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)

    this.visualizationState.results = results
    this.updateVisualization()
    return results
  }

  private updateVisualization() {
    this.visualizationState.terms = Array.from(this.index.entries())
      .map(([term, postings]) => {
        const df = postings.size
        const idf = this.totalDocs > 0 ? Math.log((this.totalDocs - df + 0.5) / (df + 0.5)) + 1 : 0
        return {
          term,
          idf,
          postings: Array.from(postings.entries()).map(([docId, posting]) => ({
            docId,
            frequency: posting.frequency,
            positions: posting.positions,
            bm25Score: 0, // Computed at query time
          })),
        }
      })
      .sort((a, b) => b.postings.length - a.postings.length)
      .slice(0, 50)
  }

  getVisualizationState(): InvertedIndexVisualizationState {
    return { ...this.visualizationState }
  }

  getStats() {
    return {
      totalTerms: this.index.size,
      totalDocs: this.totalDocs,
      avgDocLength: this.avgDocLength,
    }
  }
}

// --------------------------------------------
// 5. LRU CACHE - Feed/User Profile Caching
// Used for: Timeline cache, User profile cache, Trending cache
// --------------------------------------------

export interface LRUCacheVisualizationState {
  capacity: number
  size: number
  nodes: Array<{
    key: string
    value: string
    prev: string | null
    next: string | null
    isHead: boolean
    isTail: boolean
    accessCount: number
  }>
  head: string | null
  tail: string | null
  operation: 'idle' | 'get' | 'put' | 'evict'
  highlightedKey: string | null
  evictedKey: string | null
}

export class LRUCache<K, V> {
  private capacity: number
  private cache: Map<K, { value: V; prev: K | null; next: K | null; accessCount: number }> = new Map()
  private head: K | null = null
  private tail: K | null = null
  private visualizationState: LRUCacheVisualizationState = {
    capacity: 0,
    size: 0,
    nodes: [],
    head: null,
    tail: null,
    operation: 'idle',
    highlightedKey: null,
    evictedKey: null,
  }

  constructor(capacity: number) {
    this.capacity = capacity
    this.visualizationState.capacity = capacity
  }

  get(key: K): V | undefined {
    this.visualizationState.operation = 'get'
    this.visualizationState.highlightedKey = String(key)

    const entry = this.cache.get(key)
    if (!entry) {
      this.visualizationState.operation = 'idle'
      return undefined
    }

    this.moveToHead(key)
    this.updateVisualization()
    return entry.value
  }

  put(key: K, value: V): void {
    this.visualizationState.operation = 'put'
    this.visualizationState.highlightedKey = String(key)
    this.visualizationState.evictedKey = null

    if (this.cache.has(key)) {
      this.cache.get(key)!.value = value
      this.moveToHead(key)
      this.updateVisualization()
      return
    }

    if (this.cache.size >= this.capacity) {
      this.evictTail()
    }

    const newEntry = { value, prev: null, next: this.head, accessCount: 1 }
    this.cache.set(key, newEntry)

    if (this.head !== null) {
      this.cache.get(this.head)!.prev = key
    }
    this.head = key
    if (this.tail === null) {
      this.tail = key
    }

    this.updateVisualization()
  }

  private moveToHead(key: K): void {
    const entry = this.cache.get(key)!
    entry.accessCount++

    if (key === this.head) return

    // Remove from current position
    if (entry.prev !== null) {
      this.cache.get(entry.prev)!.next = entry.next
    }
    if (entry.next !== null) {
      this.cache.get(entry.next)!.prev = entry.prev
    }
    if (key === this.tail) {
      this.tail = entry.prev
    }

    // Add to head
    entry.prev = null
    entry.next = this.head
    if (this.head !== null) {
      this.cache.get(this.head)!.prev = key
    }
    this.head = key
  }

  private evictTail(): void {
    if (this.tail === null) return

    this.visualizationState.evictedKey = String(this.tail)
    this.visualizationState.operation = 'evict'

    const tailEntry = this.cache.get(this.tail)!
    this.cache.delete(this.tail)

    if (tailEntry.prev !== null) {
      this.cache.get(tailEntry.prev)!.next = null
      this.tail = tailEntry.prev
    } else {
      this.head = null
      this.tail = null
    }
  }

  private updateVisualization() {
    const nodes: LRUCacheVisualizationState['nodes'] = []
    let current = this.head

    while (current !== null) {
      const entry = this.cache.get(current)!
      nodes.push({
        key: String(current),
        value: JSON.stringify(entry.value).slice(0, 50),
        prev: entry.prev ? String(entry.prev) : null,
        next: entry.next ? String(entry.next) : null,
        isHead: current === this.head,
        isTail: current === this.tail,
        accessCount: entry.accessCount,
      })
      current = entry.next
    }

    this.visualizationState.size = this.cache.size
    this.visualizationState.nodes = nodes
    this.visualizationState.head = this.head ? String(this.head) : null
    this.visualizationState.tail = this.tail ? String(this.tail) : null
  }

  getVisualizationState(): LRUCacheVisualizationState {
    return { ...this.visualizationState }
  }

  delete(key: K): boolean {
    const entry = this.cache.get(key)
    if (!entry) return false
    this.cache.delete(key)
    if (entry.prev !== null) {
      const prevEntry = this.cache.get(entry.prev)
      if (prevEntry) prevEntry.next = entry.next
    } else {
      this.head = entry.next
    }
    if (entry.next !== null) {
      const nextEntry = this.cache.get(entry.next)
      if (nextEntry) nextEntry.prev = entry.prev
    } else {
      this.tail = entry.prev
    }
    this.updateVisualization()
    return true
  }

  clear() {
    this.cache.clear()
    this.head = null
    this.tail = null
    this.updateVisualization()
  }
}

// --------------------------------------------
// 6. HYPERLOGLOG - Unique User Count Estimation
// Used for: Estimating unique viewers, unique engagers
// --------------------------------------------

export interface HyperLogLogVisualizationState {
  registers: number[]
  precision: number
  estimatedCount: number
  operation: 'idle' | 'add' | 'merge' | 'count'
  highlightedRegisters: number[]
}

export class HyperLogLog {
  private registers: number[]
  private precision: number
  private visualizationState: HyperLogLogVisualizationState = {
    registers: [],
    precision: 0,
    estimatedCount: 0,
    operation: 'idle',
    highlightedRegisters: [],
  }

  constructor(precision: number = 12) {
    this.precision = precision
    this.registers = new Array(1 << precision).fill(0)
    this.visualizationState.registers = [...this.registers]
    this.visualizationState.precision = precision
  }

  private hash(value: string): number {
    let hash = 0
    for (let i = 0; i < value.length; i++) {
      hash = (hash * 31 + value.charCodeAt(i)) | 0
    }
    return hash >>> 0
  }

  private rho(x: number, max: number): number {
    let leadingZeros = 1
    while (leadingZeros <= max && (x & (1 << (max - leadingZeros))) === 0) {
      leadingZeros++
    }
    return leadingZeros
  }

  add(value: string) {
    this.visualizationState.operation = 'add'
    this.visualizationState.highlightedRegisters = []

    const hash = this.hash(value)
    const registerIndex = hash & ((1 << this.precision) - 1)
    const registerValue = hash >>> this.precision
    const leadingZeros = this.rho(registerValue, 32 - this.precision)

    this.registers[registerIndex] = Math.max(this.registers[registerIndex], leadingZeros)
    this.visualizationState.highlightedRegisters = [registerIndex]
    this.visualizationState.registers = [...this.registers]
    this.updateEstimate()
  }

  private updateEstimate() {
    const m = this.registers.length
    let sum = 0
    let zeros = 0

    for (const reg of this.registers) {
      sum += Math.pow(2, -reg)
      if (reg === 0) zeros++
    }

    const alpha = m === 16 ? 0.673 : m === 32 ? 0.697 : m === 64 ? 0.709 : 0.7213 / (1 + 1.079 / m)
    let estimate = alpha * m * m / sum

    if (estimate <= 2.5 * m && zeros > 0) {
      estimate = m * Math.log(m / zeros)
    }

    this.visualizationState.estimatedCount = estimate
  }

  count(): number {
    this.visualizationState.operation = 'count'
    this.updateEstimate()
    return Math.round(this.visualizationState.estimatedCount)
  }

  merge(other: HyperLogLog) {
    this.visualizationState.operation = 'merge'
    for (let i = 0; i < this.registers.length; i++) {
      this.registers[i] = Math.max(this.registers[i], other.registers[i])
    }
    this.visualizationState.registers = [...this.registers]
    this.updateEstimate()
  }

  getVisualizationState(): HyperLogLogVisualizationState {
    return { ...this.visualizationState }
  }
}

interface CachedKvEntry {
  body: string
  contentType: string
  status: number
  freshUntil: number
  staleUntil: number
}

interface CachePolicy {
  key: string
  freshSeconds: number
  staleSeconds: number
}

const MAX_KV_CACHE_BYTES = 256 * 1024 // Keep Worker RAM comfortably inside 128MB cap
const RATE_LIMIT_WINDOW_MS = 10_000
const RATE_LIMIT_MAX_REQUESTS = 90

function hasAuthCookie(request: Request): boolean {
  const cookie = request.headers.get('cookie') || ''
  return cookie.includes('authjs.session-token') || cookie.includes('next-auth.session-token')
}

function getCachePolicy(url: URL, request: Request): CachePolicy | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return null
  }

  const path = url.pathname
  const authed = hasAuthCookie(request)

  if (path === '/api/analytics') {
    return { key: 'v1:analytics', freshSeconds: 20, staleSeconds: 120 }
  }

  if (path === '/api/sidebar' && !authed && url.searchParams.get('mode') !== 'counts') {
    return { key: 'v1:sidebar:anon', freshSeconds: 30, staleSeconds: 120 }
  }

  if (path === '/api/tweets' && url.searchParams.get('type') === 'explore' && !authed) {
    const cursor = url.searchParams.get('cursor') || 'head'
    const limit = url.searchParams.get('limit') || '20'
    return { key: `v1:tweets:explore:${limit}:${cursor}`, freshSeconds: 15, staleSeconds: 90 }
  }

  if (path === '/api/search' && !authed) {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 80)
    return { key: `v1:search:${q}`, freshSeconds: 20, staleSeconds: 120 }
  }

  if ((path === '/api/lists' || path === '/api/communities') && !authed) {
    return { key: `v1:${path}`, freshSeconds: 20, staleSeconds: 120 }
  }

  return null
}

function isImmutableAsset(url: URL, method: string): boolean {
  if (method !== 'GET' && method !== 'HEAD') return false
  const p = url.pathname
  return (
    p.startsWith('/_next/static/') ||
    p === '/icon.svg' ||
    p === '/site.webmanifest' ||
    ((p.startsWith('/api/avatar/') || p.startsWith('/api/media/')) && url.searchParams.has('v'))
  )
}

function buildEdgeCacheRequest(originUrl: string, pathWithQuery: string): Request {
  return new Request(`${originUrl}/__edge_cache${pathWithQuery}`, { method: 'GET' })
}

function buildForwardedHeaders(request: Request, incomingUrl: URL, originHost: string): Headers {
  const headers = new Headers(request.headers)
  headers.set('host', originHost)
  headers.set('x-forwarded-host', incomingUrl.host)
  headers.set('x-forwarded-proto', incomingUrl.protocol.replace(':', ''))
  return headers
}

function normalizeOriginResponseHeaders(
  originHeaders: Headers,
  incomingOrigin: string,
  originBaseUrl: string,
  edgeStatus: string
): Headers {
  const headers = new Headers(originHeaders)
  headers.delete('content-encoding')
  headers.delete('content-length')

  const location = headers.get('location')
  if (location && location.startsWith(originBaseUrl)) {
    headers.set('location', incomingOrigin + location.slice(originBaseUrl.length))
  }

  // Re-bind Set-Cookie domain attributes from Vercel origin host to Cloudflare Worker host
  const setCookies = typeof originHeaders.getSetCookie === 'function' ? originHeaders.getSetCookie() : []
  if (setCookies.length > 0) {
    headers.delete('set-cookie')
    const originHostname = new URL(originBaseUrl).hostname
    for (const cookie of setCookies) {
      const rewritten = cookie.replace(new RegExp(`;\\s*Domain=${originHostname}`, 'gi'), '')
      headers.append('set-cookie', rewritten)
    }
  }

  headers.set('x-xwitter-edge', edgeStatus)
  return headers
}

async function checkEdgeBurstLimit(request: Request, cache: Cache, url: URL): Promise<boolean> {
  const isHotEndpoint =
    url.pathname.startsWith('/api/search') ||
    url.pathname.startsWith('/api/auth/register') ||
    (request.method !== 'GET' && request.method !== 'HEAD' && url.pathname.startsWith('/api/'))
  if (!isHotEndpoint) return true

  const ip = request.headers.get('cf-connecting-ip') || 'anon'
  const bucket = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS)
  const rlReq = new Request(`${url.origin}/__rl/${bucket}/${encodeURIComponent(ip)}`, { method: 'GET' })
  const existing = await cache.match(rlReq)
  const count = existing ? Number.parseInt(await existing.text(), 10) || 0 : 0

  if (count >= RATE_LIMIT_MAX_REQUESTS) {
    return false
  }

  await cache.put(
    rlReq,
    new Response(String(count + 1), {
      headers: { 'Cache-Control': 'max-age=12' },
    })
  )
  return true
}

async function fetchAndStorePolicy(
  originRequestUrl: string,
  forwardHeaders: Headers,
  policy: CachePolicy,
  kv: KVNamespace,
  edgeCache: Cache,
  edgeCacheReq: Request
): Promise<{ body: string; contentType: string; status: number } | null> {
  const res = await fetch(originRequestUrl, {
    method: 'GET',
    headers: forwardHeaders,
    redirect: 'manual',
  })

  if (!res.ok) return null

  const lenHeader = Number.parseInt(res.headers.get('content-length') || '0', 10)
  if (Number.isFinite(lenHeader) && lenHeader > MAX_KV_CACHE_BYTES) {
    return null
  }

  const body = await res.text()
  if (body.length > MAX_KV_CACHE_BYTES) {
    return null
  }

  const contentType = res.headers.get('content-type') || 'application/json; charset=utf-8'
  const now = Date.now()
  const entry: CachedKvEntry = {
    body,
    contentType,
    status: res.status,
    freshUntil: now + policy.freshSeconds * 1000,
    staleUntil: now + policy.staleSeconds * 1000,
  }

  await Promise.all([
    kv.put(policy.key, JSON.stringify(entry), {
      expirationTtl: Math.max(60, policy.staleSeconds + 30),
    }),
    edgeCache.put(
      edgeCacheReq,
      new Response(body, {
        status: res.status,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': `public, max-age=${policy.freshSeconds}, s-maxage=${policy.freshSeconds}`,
        },
      })
    ),
  ])

  return { body, contentType, status: res.status }
}

async function purgeCachesAfterMutation(
  env: Env,
  edgeCache: Cache,
  incomingOrigin: string,
  pathname: string
): Promise<void> {
  const kvKeysToDelete = ['v1:analytics', 'v1:tweets:explore:20:head', 'v1:sidebar:anon']
  const edgePathsToDelete = ['/api/analytics', '/api/tweets?type=explore', '/api/sidebar']

  if (pathname.startsWith('/api/lists')) {
    kvKeysToDelete.push('v1:/api/lists')
    edgePathsToDelete.push('/api/lists')
  }
  if (pathname.startsWith('/api/communities')) {
    kvKeysToDelete.push('v1:/api/communities')
    edgePathsToDelete.push('/api/communities')
  }

  await Promise.allSettled([
    ...kvKeysToDelete.map((k) => env.XWITTER_CACHE.delete(k)),
    ...edgePathsToDelete.map((p) => edgeCache.delete(buildEdgeCacheRequest(incomingOrigin, p))),
  ])
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const start = Date.now()
    const url = new URL(request.url)
    const originBaseUrl = (env.ORIGIN_URL || 'https://xwitter-rho.vercel.app').replace(/\/$/, '')
    const originHost = new URL(originBaseUrl).host
    const edgeCache = await caches.open('xwitter-edge')

    // Lightweight Edge health endpoint (0 origin / Postgres cost)
    if (url.pathname === '/api/edge-health') {
      const cfInfo = (request as Request & { cf?: { colo?: string; country?: string } }).cf
      return Response.json({
        status: 'ok',
        runtime: 'cloudflare-workers',
        colo: cfInfo?.colo ?? null,
        country: cfInfo?.country ?? null,
        kvBound: Boolean(env.XWITTER_CACHE),
        timestamp: new Date().toISOString(),
      })
    }

    try {
      const allowed = await checkEdgeBurstLimit(request, edgeCache, url)
      if (!allowed) {
        console.log(
          JSON.stringify({
            message: 'edge rate limit triggered',
            method: request.method,
            path: url.pathname,
            edgeCache: 'RATE_LIMITED',
          })
        )
        return Response.json(
          { error: 'Too many requests. Please slow down briefly.' },
          { status: 429, headers: { 'Retry-After': '10', 'x-xwitter-edge': 'RATE_LIMITED' } }
        )
      }

      // 1. Immutable static assets & versioned avatars cached at Cloudflare PoP
      if (isImmutableAsset(url, request.method)) {
        const assetKey = new Request(url.toString(), { method: 'GET' })
        const cachedAsset = await edgeCache.match(assetKey)
        if (cachedAsset) {
          const headers = new Headers(cachedAsset.headers)
          headers.set('x-xwitter-edge', 'HIT-ASSET')
          return new Response(cachedAsset.body, { status: cachedAsset.status, headers })
        }

        const originUrl = `${originBaseUrl}${url.pathname}${url.search}`
        const originRes = await fetch(originUrl, {
          method: request.method,
          headers: buildForwardedHeaders(request, url, originHost),
        })

        const outHeaders = normalizeOriginResponseHeaders(originRes.headers, url.origin, originBaseUrl, 'MISS-ASSET')
        if (originRes.ok && request.method === 'GET') {
          const cacheHeaders = new Headers(outHeaders)
          cacheHeaders.delete('set-cookie')
          cacheHeaders.delete('vary')
          const [clientBody, cacheBody] = originRes.body ? originRes.body.tee() : [null, null]
          if (cacheBody) {
            ctx.waitUntil(
              edgeCache.put(
                assetKey,
                new Response(cacheBody, { status: originRes.status, headers: cacheHeaders })
              )
            )
          }
          return new Response(clientBody, { status: originRes.status, headers: outHeaders })
        }
        return new Response(originRes.body, { status: originRes.status, headers: outHeaders })
      }

      // 2. Two-tier Edge Cache + KV SWR for public/shared read routes
      const policy = getCachePolicy(url, request)
      if (policy) {
        const edgeCacheReq = buildEdgeCacheRequest(url.origin, `${url.pathname}${url.search}`)
        const popHit = await edgeCache.match(edgeCacheReq)
        if (popHit) {
          const headers = new Headers(popHit.headers)
          headers.set('x-xwitter-edge', 'HIT-POP')
          console.log(
            JSON.stringify({
              message: 'edge cache hit',
              method: request.method,
              path: url.pathname,
              edgeCache: 'HIT-POP',
              durationMs: Date.now() - start,
            })
          )
          return new Response(popHit.body, { status: popHit.status, headers })
        }

        const kvEntry = await env.XWITTER_CACHE.get<CachedKvEntry>(policy.key, { type: 'json' })
        const now = Date.now()
        const originRequestUrl = `${originBaseUrl}${url.pathname}${url.search}`

        if (kvEntry && now < kvEntry.staleUntil) {
          const isFresh = now < kvEntry.freshUntil
          const edgeTag = isFresh ? 'HIT-KV' : 'HIT-KV-STALE'

          // Hydrate PoP cache and refresh KV asynchronously if stale (with short stampede lock)
          ctx.waitUntil(
            (async () => {
              if (isFresh) {
                await edgeCache.put(
                  edgeCacheReq,
                  new Response(kvEntry.body, {
                    status: kvEntry.status,
                    headers: {
                      'Content-Type': kvEntry.contentType,
                      'Cache-Control': `public, max-age=${policy.freshSeconds}`,
                    },
                  })
                )
                return
              }

              const lockReq = buildEdgeCacheRequest(url.origin, `/__swr_lock/${policy.key}`)
              const locked = await edgeCache.match(lockReq)
              if (locked) return
              await edgeCache.put(
                lockReq,
                new Response('1', { headers: { 'Cache-Control': 'max-age=5' } })
              )
              await fetchAndStorePolicy(
                originRequestUrl,
                buildForwardedHeaders(request, url, originHost),
                policy,
                env.XWITTER_CACHE,
                edgeCache,
                edgeCacheReq
              )
            })()
          )

          console.log(
            JSON.stringify({
              message: 'kv cache hit',
              method: request.method,
              path: url.pathname,
              edgeCache: edgeTag,
              durationMs: Date.now() - start,
            })
          )
          return new Response(kvEntry.body, {
            status: kvEntry.status,
            headers: {
              'Content-Type': kvEntry.contentType,
              'Cache-Control': `public, max-age=${policy.freshSeconds}, stale-while-revalidate=${policy.staleSeconds}`,
              'x-xwitter-edge': edgeTag,
            },
          })
        }

        // Cold MISS: fetch once, populate KV + PoP cache
        const fetched = await fetchAndStorePolicy(
          originRequestUrl,
          buildForwardedHeaders(request, url, originHost),
          policy,
          env.XWITTER_CACHE,
          edgeCache,
          edgeCacheReq
        )
        if (fetched) {
          console.log(
            JSON.stringify({
              message: 'edge cache miss populated',
              method: request.method,
              path: url.pathname,
              edgeCache: 'MISS-STORED',
              durationMs: Date.now() - start,
            })
          )
          return new Response(fetched.body, {
            status: fetched.status,
            headers: {
              'Content-Type': fetched.contentType,
              'Cache-Control': `public, max-age=${policy.freshSeconds}, stale-while-revalidate=${policy.staleSeconds}`,
              'x-xwitter-edge': 'MISS-STORED',
            },
          })
        }
      }

      // 3. Streaming pass-through for authenticated reads, pages, auth, and mutations
      const originRequestUrl = `${originBaseUrl}${url.pathname}${url.search}`
      const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
      const originRes = await fetch(originRequestUrl, {
        method: request.method,
        headers: buildForwardedHeaders(request, url, originHost),
        body: hasBody ? request.body : undefined,
        redirect: 'manual',
      })

      if (hasBody && originRes.ok && url.pathname.startsWith('/api/')) {
        ctx.waitUntil(purgeCachesAfterMutation(env, edgeCache, url.origin, url.pathname))
      }

      const outHeaders = normalizeOriginResponseHeaders(originRes.headers, url.origin, originBaseUrl, 'PASS')
      console.log(
        JSON.stringify({
          message: 'origin pass-through',
          method: request.method,
          path: url.pathname,
          status: originRes.status,
          edgeCache: 'PASS',
          durationMs: Date.now() - start,
        })
      )
      return new Response(originRes.body, { status: originRes.status, headers: outHeaders })
    } catch (error) {
      console.error(
        JSON.stringify({
          message: 'worker request failed',
          method: request.method,
          path: url.pathname,
          error: error instanceof Error ? error.message : String(error),
        })
      )
      return Response.json(
        { error: 'Edge gateway error' },
        { status: 502, headers: { 'x-xwitter-edge': 'ERROR' } }
      )
    }
  },
} satisfies ExportedHandler<Env>

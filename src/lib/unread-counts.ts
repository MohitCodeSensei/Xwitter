export interface UnreadCounts {
  unreadNotifications: number
  unreadMessages: number
}

let inFlightPromise: Promise<UnreadCounts | null> | null = null
let lastResult: UnreadCounts | null = null
let lastFetchedAt = 0

/**
 * Deduplicates /api/sidebar?mode=counts across Sidebar & TopBar so concurrent
 * mounts and 5s polls share a single O(1) HTTP request.
 */
export async function fetchUnreadCounts(force = false): Promise<UnreadCounts | null> {
  const now = Date.now()
  if (!force && lastResult && now - lastFetchedAt < 1500) {
    return lastResult
  }
  if (inFlightPromise) {
    return inFlightPromise
  }

  inFlightPromise = fetch('/api/sidebar?mode=counts', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return null
      const data = await res.json()
      const next: UnreadCounts = {
        unreadNotifications: data.unreadNotifications ?? 0,
        unreadMessages: data.unreadMessages ?? 0,
      }
      lastResult = next
      lastFetchedAt = Date.now()
      return next
    })
    .catch(() => null)
    .finally(() => {
      inFlightPromise = null
    })

  return inFlightPromise
}

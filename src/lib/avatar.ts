export function shortDataHash(value: string): string {
  let hash = value.length
  const start = Math.max(0, value.length - 96)
  for (let i = start; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash.toString(36)
}

/**
 * Converts a stored avatarUrl (which may be a multi-KB/MB base64 data URI) into
 * a compact immutable URL served via /api/avatar/[id] so JSON API responses
 * and NextAuth JWT cookies stay tiny (O(1) payload overhead).
 */
export function toSafeSessionAvatarUrl(
  userId: string,
  avatarUrl: string | null | undefined
): string | null {
  if (!avatarUrl) return null
  if (!avatarUrl.startsWith('data:')) {
    return avatarUrl.length <= 512 ? avatarUrl : null
  }
  return `/api/avatar/${encodeURIComponent(userId)}?v=${shortDataHash(avatarUrl)}`
}

export const toCompactAvatarUrl = toSafeSessionAvatarUrl

/**
 * Converts base64 data: media attachments inside tweets into compact URLs
 * served cleanly with immutable Edge caching via /api/media/[tweetId]/[index].
 */
export function toCompactMediaUrl(tweetId: string, index: number, mediaUrl: string): string {
  if (!mediaUrl.startsWith('data:')) {
    return mediaUrl
  }
  return `/api/media/${encodeURIComponent(tweetId)}/${index}?v=${shortDataHash(mediaUrl)}`
}

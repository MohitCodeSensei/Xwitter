/**
 * Converts a stored avatarUrl (which may be a base64 data URI) into a tiny
 * URL safe to embed inside a NextAuth JWT cookie without triggering multi-KB
 * cookie chunking across every request.
 */
export function toSafeSessionAvatarUrl(
  userId: string,
  avatarUrl: string | null | undefined
): string | null {
  if (!avatarUrl) return null
  if (!avatarUrl.startsWith('data:')) {
    return avatarUrl.length <= 512 ? avatarUrl : null
  }

  // Deterministic short hash from length + tail characters for automatic cache busting
  let hash = avatarUrl.length
  const start = Math.max(0, avatarUrl.length - 96)
  for (let i = start; i < avatarUrl.length; i++) {
    hash = (hash * 31 + avatarUrl.charCodeAt(i)) >>> 0
  }
  return `/api/avatar/${encodeURIComponent(userId)}?v=${hash.toString(36)}`
}

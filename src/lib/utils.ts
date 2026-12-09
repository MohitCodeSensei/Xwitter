import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Matches X.com's long-form post limit (25,000 characters; standard preview folds after 280). */
export const MAX_POST_LENGTH = 25_000
export const STANDARD_POST_PREVIEW_LENGTH = 280

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatRelativeTime(date: Date | string): string {
  const now = new Date()
  const then = new Date(date)
  const diffMs = now.getTime() - then.getTime()
  const diffSecs = Math.floor(diffMs / 1000)
  const diffMins = Math.floor(diffSecs / 60)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSecs < 60) return `${diffSecs}s`
  if (diffMins < 60) return `${diffMins}m`
  if (diffHours < 24) return `${diffHours}h`
  if (diffDays < 7) return `${diffDays}d`
  return then.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`
  return count.toString()
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export function extractHashtags(text: string): string[] {
  const regex = /#(\w+)/g
  const matches = text.match(regex)
  return matches ? matches.map(m => m.slice(1).toLowerCase()) : []
}

export function extractMentions(text: string): string[] {
  const regex = /@(\w+)/g
  const matches = text.match(regex)
  return matches ? matches.map(m => m.slice(1).toLowerCase()) : []
}

export function highlightHashtags(text: string): string {
  return text.replace(/#(\w+)/g, '<span class="text-amber-600 hover:text-amber-700 font-medium">#$1</span>')
}

export function highlightMentions(text: string): string {
  return text.replace(/@(\w+)/g, '<span class="text-rose-600 hover:text-rose-700 font-medium">@$1</span>')
}

export function highlightUrls(text: string): string {
  const urlRegex = /(https?:\/\/[^\s]+)/g
  return text.replace(urlRegex, '<a href="$1" class="text-amber-600 hover:text-amber-700 underline" target="_blank" rel="noopener noreferrer">$1</a>')
}

export function sanitizeHtml(html: string): string {
  const div = document.createElement('div')
  div.textContent = html
  return div.innerHTML
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return text.slice(0, length).trim() + '...'
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => fn(...args), delay)
  }
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args)
      inThrottle = true
      setTimeout(() => (inThrottle = false), limit)
    }
  }
}

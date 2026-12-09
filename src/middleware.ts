import NextAuth from 'next-auth'
import { NextResponse } from 'next/server'
import { authConfig } from '@/lib/auth.config'

const { auth } = NextAuth(authConfig)

const publicPrefixes = [
  '/auth/',
  '/api/',
  '/explore',
  '/search',
  '/data-structures',
  '/analytics',
  '/api-playground',
  '/terms',
  '/privacy',
  '/@',
  '/user/',
  '/post/',
]

export default auth((req) => {
  const isLoggedIn = !!req.auth
  const path = req.nextUrl.pathname

  const isPublicPath =
    path === '/' || publicPrefixes.some((prefix) => path.startsWith(prefix))

  if (!isLoggedIn && !isPublicPath) {
    const callbackUrl = encodeURIComponent(path + req.nextUrl.search)
    return NextResponse.redirect(
      new URL(`/auth/signin?callbackUrl=${callbackUrl}`, req.url)
    )
  }

  return NextResponse.next()
})

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|site.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}

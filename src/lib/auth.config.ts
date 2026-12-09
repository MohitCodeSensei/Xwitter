import type { NextAuthConfig } from 'next-auth'
import { toSafeSessionAvatarUrl } from './avatar'

export const authConfig: NextAuthConfig = {
  providers: [],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.username = user.username
        token.displayName = user.displayName
        token.avatarUrl = user.id ? toSafeSessionAvatarUrl(user.id, user.avatarUrl) : null
        token.isVerified = user.isVerified
      }
      if (trigger === 'update' && session) {
        if (typeof session.username === 'string') token.username = session.username
        if (typeof session.displayName === 'string') token.displayName = session.displayName
        if (session.avatarUrl !== undefined) {
          token.avatarUrl =
            typeof token.id === 'string'
              ? toSafeSessionAvatarUrl(token.id, session.avatarUrl)
              : null
        }
        if (typeof session.isVerified === 'boolean') token.isVerified = session.isVerified
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.username = token.username as string
        session.user.displayName = token.displayName as string
        session.user.avatarUrl = (token.avatarUrl as string | null) ?? null
        session.user.isVerified = Boolean(token.isVerified)
      }
      return session
    },
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/signin',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
}

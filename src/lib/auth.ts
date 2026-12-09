import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import prisma from './prisma'
import { authConfig } from './auth.config'
import { toSafeSessionAvatarUrl } from './avatar'

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        username: { label: 'Username or Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const rawIdentifier = credentials?.username
        const rawPassword = credentials?.password
        if (typeof rawIdentifier !== 'string' || typeof rawPassword !== 'string') {
          return null
        }

        const identifier = rawIdentifier.trim().toLowerCase()
        const handle = identifier.replace(/^@/, '')
        if (!handle || !rawPassword) {
          return null
        }

        const user = await prisma.user.findFirst({
          where: {
            OR: [{ email: identifier }, { username: handle }, { email: handle }],
          },
        })

        if (!user || !user.passwordHash) {
          return null
        }

        const isValid = await bcrypt.compare(rawPassword, user.passwordHash)
        if (!isValid) {
          return null
        }

        return {
          id: user.id,
          username: user.username,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: toSafeSessionAvatarUrl(user.id, user.avatarUrl),
          isVerified: user.isVerified,
        }
      },
    }),
  ],
})

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export const getServerSession = auth

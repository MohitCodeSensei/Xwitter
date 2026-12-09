import { PrismaClient } from '@/generated/prisma'

function resolveDatabaseUrl(): string | undefined {
  const candidates = [
    process.env.XWITTER_DATABASE_URL_POOLED,
    process.env.DATABASE_URL_POOLED,
    process.env.XWITTER_POSTGRES_URL,
    process.env.POSTGRES_URL,
    process.env.XWITTER_DATABASE_URL,
    process.env.DIRECT_URL,
    process.env.DATABASE_URL,
  ]
  for (const candidate of candidates) {
    if (candidate && !candidate.startsWith('file:')) {
      return candidate
    }
  }
  return undefined
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const runtimeUrl = resolveDatabaseUrl()

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(runtimeUrl ? { datasources: { db: { url: runtimeUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export default prisma

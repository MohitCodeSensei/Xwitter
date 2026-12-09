import fs from 'fs'
import path from 'path'
import { PrismaClient } from '@/generated/prisma'

const TMP_DB_PATH = '/tmp/dev.db'

function ensureVercelSqliteDatabase(): string | undefined {
  if (process.env.VERCEL !== '1') return undefined
  const envUrl = process.env.DATABASE_URL || ''
  if (envUrl && !envUrl.startsWith('file:')) return undefined

  if (!fs.existsSync(TMP_DB_PATH)) {
    const templatePath = path.join(process.cwd(), 'prisma', 'template.db')
    if (fs.existsSync(templatePath)) {
      fs.copyFileSync(templatePath, TMP_DB_PATH)
    }
  }
  return `file:${TMP_DB_PATH}`
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const runtimeUrl = ensureVercelSqliteDatabase()

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(runtimeUrl ? { datasources: { db: { url: runtimeUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export default prisma

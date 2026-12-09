import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { z } from 'zod'

const registerSchema = z.object({
  displayName: z.string().trim().max(50).optional(),
  username: z.string().trim().max(20).optional(),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

async function buildUniqueUsername(seed: string): Promise<string> {
  let base = seed
    .toLowerCase()
    .replace(/^@/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 15)

  if (base.length < 3) {
    base = `user_${base || 'xw'}`.slice(0, 15)
  }

  let candidate = base
  let suffix = 1
  while (await prisma.user.findUnique({ where: { username: candidate }, select: { id: true } })) {
    const suffixStr = `_${suffix}`
    candidate = `${base.slice(0, Math.max(3, 15 - suffixStr.length))}${suffixStr}`
    suffix++
  }
  return candidate
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = registerSchema.parse(body)

    const normalizedEmail = parsed.email.trim().toLowerCase()
    const requestedUsername = (parsed.username || '').trim().replace(/^@/, '').toLowerCase()

    if (requestedUsername && (requestedUsername.length < 3 || requestedUsername.length > 15 || !/^[a-z0-9_]+$/.test(requestedUsername))) {
      return NextResponse.json(
        { error: 'Username must be 3-15 characters using letters, numbers, or underscores' },
        { status: 400 }
      )
    }

    const existingEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    })
    if (existingEmail) {
      return NextResponse.json({ error: 'Email already registered. Please sign in instead.' }, { status: 400 })
    }

    if (requestedUsername) {
      const existingUsername = await prisma.user.findUnique({
        where: { username: requestedUsername },
        select: { id: true },
      })
      if (existingUsername) {
        return NextResponse.json({ error: 'Username already taken' }, { status: 400 })
      }
    }

    const emailLocal = normalizedEmail.split('@')[0] || 'member'
    const finalUsername = requestedUsername || (await buildUniqueUsername(emailLocal))
    const finalDisplayName = parsed.displayName?.trim() || emailLocal.slice(0, 30) || finalUsername

    const passwordHash = await hashPassword(parsed.password)

    const user = await prisma.user.create({
      data: {
        displayName: finalDisplayName,
        username: finalUsername,
        email: normalizedEmail,
        passwordHash,
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        joinedAt: true,
      },
    })

    return NextResponse.json(user, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || 'Invalid registration details', details: error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    console.error('Registration error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

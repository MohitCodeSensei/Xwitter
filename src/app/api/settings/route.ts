import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { getFeedAlgorithm } from '@/lib/feed-algorithm'
import { toSafeSessionAvatarUrl } from '@/lib/avatar'
import { Prisma } from '@/generated/prisma'
import { z } from 'zod'

const updateSettingsSchema = z.object({
  displayName: z.string().trim().min(1).max(50).optional(),
  username: z.string().trim().min(3).max(15).regex(/^[a-zA-Z0-9_]+$/).optional(),
  bio: z.string().max(280).optional(),
  location: z.string().max(80).optional(),
  website: z.string().max(200).optional(),
  avatarUrl: z.string().nullable().optional(),
  isPrivate: z.boolean().optional(),
  isVerified: z.boolean().optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  action: z.enum(['clear-cache', 'request-verification', 'upgrade-pro']).optional(),
})

export async function GET() {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        bio: true,
        location: true,
        website: true,
        avatarUrl: true,
        isVerified: true,
        isPrivate: true,
        preferences: true,
        joinedAt: true,
      },
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    let parsedPrefs = {}
    try {
      parsedPrefs = JSON.parse(user.preferences || '{}')
    } catch {
      parsedPrefs = {}
    }

    return NextResponse.json({ user: { ...user, preferences: parsedPrefs } })
  } catch (error) {
    console.error('Settings GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const data = updateSettingsSchema.parse(body)

    if (data.action === 'clear-cache') {
      getFeedAlgorithm().invalidateCache(userId)
      return NextResponse.json({ success: true, message: 'Timeline LRU cache cleared' })
    }

    const needsPrefsMerge = data.preferences !== undefined || data.action === 'upgrade-pro'
    let nextPrefs: Record<string, unknown> | undefined
    if (needsPrefsMerge) {
      const current = await prisma.user.findUnique({
        where: { id: userId },
        select: { preferences: true },
      })
      if (!current) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }
      let currentPrefs: Record<string, unknown> = {}
      try {
        currentPrefs = JSON.parse(current.preferences || '{}')
      } catch {
        currentPrefs = {}
      }
      nextPrefs = {
        ...currentPrefs,
        ...(data.preferences || {}),
        ...(data.action === 'upgrade-pro' ? { plan: 'pro' } : {}),
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
        ...(data.username !== undefined ? { username: data.username.toLowerCase() } : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
        ...(data.website !== undefined ? { website: data.website } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        ...(data.isPrivate !== undefined ? { isPrivate: data.isPrivate } : {}),
        ...(data.action === 'request-verification' || data.action === 'upgrade-pro'
          ? { isVerified: true }
          : {}),
        ...(nextPrefs !== undefined ? { preferences: JSON.stringify(nextPrefs) } : {}),
      },
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        bio: true,
        location: true,
        website: true,
        avatarUrl: true,
        isVerified: true,
        isPrivate: true,
        ...(needsPrefsMerge ? { preferences: true } : {}),
      },
    })

    const sessionAvatarUrl = toSafeSessionAvatarUrl(updated.id, updated.avatarUrl)

    return NextResponse.json({
      user: {
        ...updated,
        ...(nextPrefs !== undefined ? { preferences: nextPrefs } : {}),
      },
      sessionAvatarUrl,
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ error: 'Username is already taken' }, { status: 400 })
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      )
    }
    console.error('Settings PATCH error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await prisma.user.delete({ where: { id: userId } })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error('Settings DELETE error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

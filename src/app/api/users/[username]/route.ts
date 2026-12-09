import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const session = await auth()
    const currentUserId = session?.user?.id
    const { username } = await params
    const clean = username.replace(/^@/, '').toLowerCase()

    const user = await prisma.user.findUnique({
      where: { username: clean },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        location: true,
        website: true,
        joinedAt: true,
        isVerified: true,
        followers: {
          include: {
            follower: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true, bio: true },
            },
          },
          take: 50,
        },
        following: {
          include: {
            following: {
              select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true, bio: true },
            },
          },
          take: 50,
        },
      },
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const isFollowing = currentUserId
      ? user.followers.some((f) => f.follower.id === currentUserId)
      : false

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        location: user.location,
        website: user.website,
        joinedAt: user.joinedAt.toISOString(),
        isVerified: user.isVerified,
        isFollowing,
      },
      followers: user.followers.map((f) => f.follower),
      following: user.following.map((f) => f.following),
    })
  } catch (error) {
    console.error('User GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

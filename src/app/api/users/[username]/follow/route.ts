import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { username } = await params
    const targetUser = await prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: { id: true },
    })

    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (targetUser.id === userId) {
      return NextResponse.json({ error: 'Cannot follow yourself' }, { status: 400 })
    }

    // Check if already following
    const existingFollow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: userId,
          followingId: targetUser.id,
        },
      },
    })

    if (existingFollow) {
      return NextResponse.json({ error: 'Already following' }, { status: 400 })
    }

    // Create follow
    await prisma.$transaction(async (tx) => {
      await tx.follow.create({
        data: {
          followerId: userId,
          followingId: targetUser.id,
        },
      })

      // Update counts
      await tx.user.update({
        where: { id: userId },
        data: { followingCount: { increment: 1 } },
      })

      await tx.user.update({
        where: { id: targetUser.id },
        data: { followersCount: { increment: 1 } },
      })

      // Create notification
      await tx.notification.create({
        data: {
          userId: targetUser.id,
          type: 'follow',
          actorId: userId,
          entityId: userId,
          entityType: 'user',
        },
      })
    })

    return NextResponse.json({ success: true, following: true })
  } catch (error) {
    console.error('Follow error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { username } = await params
    const targetUser = await prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: { id: true },
    })

    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const existingFollow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: userId,
          followingId: targetUser.id,
        },
      },
    })

    if (!existingFollow) {
      return NextResponse.json({ success: true, following: false })
    }

    // Delete follow
    await prisma.$transaction(async (tx) => {
      await tx.follow.delete({
        where: {
          followerId_followingId: {
            followerId: userId,
            followingId: targetUser.id,
          },
        },
      })

      // Update counts
      await tx.user.update({
        where: { id: userId },
        data: { followingCount: { decrement: 1 } },
      })

      await tx.user.update({
        where: { id: targetUser.id },
        data: { followersCount: { decrement: 1 } },
      })
    })

    return NextResponse.json({ success: true, following: false })
  } catch (error) {
    console.error('Unfollow error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
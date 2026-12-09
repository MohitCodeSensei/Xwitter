import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const tweet = await prisma.tweet.findUnique({
      where: { id },
      select: { id: true },
    })

    if (!tweet) {
      return NextResponse.json({ error: 'Tweet not found' }, { status: 404 })
    }

    const existingBookmark = await prisma.bookmark.findUnique({
      where: {
        userId_tweetId: {
          userId,
          tweetId: id,
        },
      },
    })

    if (existingBookmark) {
      await prisma.bookmark.delete({
        where: { userId_tweetId: { userId, tweetId: id } },
      })
      return NextResponse.json({ bookmarked: false })
    }

    await prisma.bookmark.create({
      data: {
        userId,
        tweetId: id,
      },
    })

    return NextResponse.json({ bookmarked: true })
  } catch (error) {
    console.error('Bookmark error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return POST(request, { params })
}
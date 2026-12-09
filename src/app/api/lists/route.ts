import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { z } from 'zod'

const createListSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200).optional(),
  isPrivate: z.boolean().optional(),
})

export async function GET() {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const lists = await prisma.list.findMany({
      where: {
        OR: [{ ownerId: userId }, { isPrivate: false }],
      },
      include: {
        owner: { select: { id: true, username: true, displayName: true } },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({
      lists: lists.map((l) => ({
        id: l.id,
        name: l.name,
        description: l.description,
        isPrivate: l.isPrivate,
        ownerId: l.ownerId,
        owner: l.owner,
        memberCount: l._count.members,
        isOwner: l.ownerId === userId,
      })),
    })
  } catch (error) {
    console.error('Lists GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, description, isPrivate = false } = createListSchema.parse(body)

    const list = await prisma.list.create({
      data: {
        name,
        description: description || null,
        isPrivate,
        ownerId: userId,
      },
      include: {
        owner: { select: { id: true, username: true, displayName: true } },
        _count: { select: { members: true } },
      },
    })

    return NextResponse.json(
      {
        id: list.id,
        name: list.name,
        description: list.description,
        isPrivate: list.isPrivate,
        ownerId: list.ownerId,
        owner: list.owner,
        memberCount: list._count.members,
        isOwner: true,
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }
    console.error('Lists POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

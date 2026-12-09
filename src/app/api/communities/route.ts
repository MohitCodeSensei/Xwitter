import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

const createCommunitySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(4).max(300),
  category: z.string().trim().min(2).max(40).default('Computer Science'),
  isPrivate: z.boolean().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')

    const communities = await prisma.community.findMany({
      where: category && category !== 'All' ? { category } : undefined,
      include: {
        _count: { select: { members: true } },
        members: userId ? { where: { userId }, select: { id: true, role: true } } : false,
      },
      orderBy: [{ memberCount: 'desc' }, { createdAt: 'desc' }],
    })

    return NextResponse.json({
      communities: communities.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        category: c.category,
        isPrivate: c.isPrivate,
        memberCount: c._count.members,
        isMember: Array.isArray(c.members) && c.members.length > 0,
      })),
    })
  } catch (error) {
    console.error('Communities GET error:', error)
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
    const { name, description, category, isPrivate = false } = createCommunitySchema.parse(body)

    const existing = await prisma.community.findUnique({ where: { name } })
    if (existing) {
      return NextResponse.json({ error: 'Community name already exists' }, { status: 400 })
    }

    const community = await prisma.$transaction(async (tx) => {
      const created = await tx.community.create({
        data: {
          name,
          description,
          category,
          isPrivate,
          creatorId: userId,
          memberCount: 1,
        },
      })
      await tx.communityMember.create({
        data: { communityId: created.id, userId, role: 'admin' },
      })
      return created
    })

    return NextResponse.json(
      {
        id: community.id,
        name: community.name,
        description: community.description,
        category: community.category,
        isPrivate: community.isPrivate,
        memberCount: 1,
        isMember: true,
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }
    console.error('Communities POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

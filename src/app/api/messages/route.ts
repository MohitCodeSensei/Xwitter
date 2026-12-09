import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { getUnreadCountsByConversation } from '@/lib/unread-messages'
import { toCompactAvatarUrl } from '@/lib/avatar'
import { z } from 'zod'

const startConversationSchema = z.object({
  recipientUsername: z.string().trim().min(1),
  message: z.string().trim().max(2000).optional(),
  connect: z.boolean().optional(),
})

function extractUsernameInput(raw: string): string {
  const trimmed = raw.trim()
  try {
    if (trimmed.includes('http://') || trimmed.includes('https://')) {
      const parsed = new URL(trimmed)
      const addParam = parsed.searchParams.get('add') || parsed.searchParams.get('to')
      if (addParam) return addParam.replace(/^@/, '').trim().toLowerCase()
      const atSegment = parsed.pathname.split('/').find((s) => s.startsWith('@'))
      if (atSegment) return atSegment.slice(1).trim().toLowerCase()
    }
  } catch {
    // fallback to normal username extraction
  }
  const queryMatch = trimmed.match(/[?&](?:add|to)=([a-zA-Z0-9_]+)/i)
  if (queryMatch) return queryMatch[1].toLowerCase()
  const pathMatch = trimmed.match(/\/@([a-zA-Z0-9_]+)/)
  if (pathMatch) return pathMatch[1].toLowerCase()
  return trimmed.replace(/^@/, '').toLowerCase()
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim().replace(/^@/, '').toLowerCase()
    const includeUsers = searchParams.get('includeUsers') === '1' || q.length > 0

    const [participations, unreadMap, availableUsers] = await Promise.all([
      prisma.conversationParticipant.findMany({
        where: { userId },
        include: {
          conversation: {
            include: {
              participants: {
                include: {
                  user: {
                    select: {
                      id: true,
                      username: true,
                      displayName: true,
                      avatarUrl: true,
                      isVerified: true,
                    },
                  },
                },
              },
              messages: {
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
          },
        },
        orderBy: { conversation: { updatedAt: 'desc' } },
      }),
      getUnreadCountsByConversation(userId),
      includeUsers
        ? prisma.user.findMany({
            where: {
              id: { not: userId },
              ...(q
                ? {
                    OR: [
                      { username: { contains: q, mode: 'insensitive' } },
                      { displayName: { contains: q, mode: 'insensitive' } },
                    ],
                  }
                : {}),
            },
            select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
            orderBy: { joinedAt: 'desc' },
            take: 30,
          })
        : Promise.resolve([]),
    ])

    const conversations = participations.map((p) => {
      const otherParticipants = p.conversation.participants
        .filter((cp) => cp.userId !== userId)
        .map((cp) => ({
          ...cp.user,
          avatarUrl: toCompactAvatarUrl(cp.user.id, cp.user.avatarUrl),
        }))

      const lastMsg = p.conversation.messages[0] || null
      return {
        id: p.conversationId,
        participants: otherParticipants,
        lastMessage: lastMsg
          ? {
              id: lastMsg.id,
              content: lastMsg.content,
              senderId: lastMsg.senderId,
              createdAt: lastMsg.createdAt.toISOString(),
            }
          : null,
        unread: unreadMap.get(p.conversationId) ?? 0,
        updatedAt: p.conversation.updatedAt.toISOString(),
      }
    })

    return NextResponse.json({
      conversations,
      availableUsers: availableUsers.map((u) => ({
        ...u,
        avatarUrl: toCompactAvatarUrl(u.id, u.avatarUrl),
      })),
    })
  } catch (error) {
    console.error('Messages GET error:', error)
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
    const { recipientUsername, message, connect } = startConversationSchema.parse(body)
    const cleanUsername = extractUsernameInput(recipientUsername)

    const recipient = await prisma.user.findUnique({
      where: { username: cleanUsername },
      select: { id: true, username: true, displayName: true, avatarUrl: true, isVerified: true },
    })

    if (!recipient) {
      return NextResponse.json({ error: `User @${cleanUsername} not found` }, { status: 404 })
    }
    if (recipient.id === userId) {
      return NextResponse.json({ error: 'Cannot start a conversation with yourself' }, { status: 400 })
    }

    if (connect) {
      const existingFollow = await prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: userId, followingId: recipient.id } },
        select: { id: true },
      })
      if (!existingFollow) {
        await prisma.$transaction([
          prisma.follow.create({
            data: { followerId: userId, followingId: recipient.id },
          }),
          prisma.user.update({
            where: { id: userId },
            data: { followingCount: { increment: 1 } },
          }),
          prisma.user.update({
            where: { id: recipient.id },
            data: { followersCount: { increment: 1 } },
          }),
          prisma.notification.create({
            data: {
              userId: recipient.id,
              type: 'follow',
              actorId: userId,
              entityId: userId,
              entityType: 'user',
            },
          }),
        ])
      }
    }

    // Check if 1:1 conversation already exists
    const existing = await prisma.conversation.findFirst({
      where: {
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: recipient.id } } },
        ],
      },
    })

    const conversationId = existing
      ? existing.id
      : (
          await prisma.conversation.create({
            data: {
              participants: {
                create: [{ userId }, { userId: recipient.id }],
              },
            },
          })
        ).id

    if (message) {
      await prisma.$transaction([
        prisma.directMessage.create({
          data: {
            conversationId,
            senderId: userId,
            content: message,
          },
        }),
        prisma.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        }),
        prisma.notification.create({
          data: {
            userId: recipient.id,
            type: 'message',
            actorId: userId,
            entityId: conversationId,
            entityType: 'conversation',
          },
        }),
      ])
    }

    return NextResponse.json({ conversationId, recipient }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }
    console.error('Messages POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

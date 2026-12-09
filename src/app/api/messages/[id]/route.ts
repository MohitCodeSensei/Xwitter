import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { toCompactAvatarUrl } from '@/lib/avatar'
import { z } from 'zod'

const sendMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
})

export async function GET(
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
    const afterParam = new URL(request.url).searchParams.get('after')
    const afterDate = afterParam ? new Date(afterParam) : null
    const hasValidAfter = Boolean(afterDate && !Number.isNaN(afterDate.getTime()))

    const [participant, rawMessages] = await Promise.all([
      prisma.conversationParticipant.findUnique({
        where: { conversationId_userId: { conversationId: id, userId } },
        select: { id: true, lastReadAt: true },
      }),
      hasValidAfter && afterDate
        ? prisma.directMessage.findMany({
            where: { conversationId: id, createdAt: { gt: afterDate } },
            include: {
              sender: {
                select: { id: true, username: true, displayName: true, avatarUrl: true },
              },
            },
            orderBy: { createdAt: 'asc' },
            take: 100,
          })
        : prisma.directMessage.findMany({
            where: { conversationId: id },
            include: {
              sender: {
                select: { id: true, username: true, displayName: true, avatarUrl: true },
              },
            },
            orderBy: { createdAt: 'desc' },
            take: 100,
          }),
    ])

    if (!participant) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    const messages = hasValidAfter ? rawMessages : [...rawMessages].reverse()

    // Only write lastReadAt / clear notifications when there are actually unread incoming messages
    // or on initial thread open without lastReadAt set (avoids write transactions on idle 3.5s polls)
    const hasIncomingUnread = messages.some(
      (m) => m.senderId !== userId && (!participant.lastReadAt || m.createdAt > participant.lastReadAt)
    )
    let clearedUnread = false
    if (hasIncomingUnread || (!hasValidAfter && !participant.lastReadAt)) {
      const [, notifResult] = await prisma.$transaction([
        prisma.conversationParticipant.update({
          where: { id: participant.id },
          data: { lastReadAt: new Date() },
        }),
        prisma.notification.updateMany({
          where: {
            userId,
            type: 'message',
            entityId: id,
            read: false,
          },
          data: { read: true },
        }),
      ])
      clearedUnread = hasIncomingUnread || notifResult.count > 0
    }

    return NextResponse.json({
      incremental: hasValidAfter,
      clearedUnread,
      messages: messages.map((m) => ({
        id: m.id,
        content: m.content,
        senderId: m.senderId,
        sender: {
          ...m.sender,
          avatarUrl: toCompactAvatarUrl(m.sender.id, m.sender.avatarUrl),
        },
        createdAt: m.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('Conversation GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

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
    const [participants, body] = await Promise.all([
      prisma.conversationParticipant.findMany({
        where: { conversationId: id },
        select: { id: true, userId: true },
      }),
      request.json(),
    ])

    const participant = participants.find((p) => p.userId === userId)
    if (!participant) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    const { content } = sendMessageSchema.parse(body)
    const otherUserIds = participants.filter((p) => p.userId !== userId).map((p) => p.userId)
    const now = new Date()

    const [created] = await prisma.$transaction([
      prisma.directMessage.create({
        data: { conversationId: id, senderId: userId, content },
        include: {
          sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        },
      }),
      prisma.conversation.update({
        where: { id },
        data: { updatedAt: now },
      }),
      prisma.conversationParticipant.update({
        where: { id: participant.id },
        data: { lastReadAt: now },
      }),
      ...(otherUserIds.length > 0
        ? [
            prisma.notification.createMany({
              data: otherUserIds.map((recipientId) => ({
                userId: recipientId,
                type: 'message',
                actorId: userId,
                entityId: id,
                entityType: 'conversation',
              })),
            }),
          ]
        : []),
    ])

    return NextResponse.json(
      {
        id: created.id,
        content: created.content,
        senderId: created.senderId,
        sender: created.sender,
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid message' }, { status: 400 })
    }
    console.error('Conversation POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

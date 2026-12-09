import prisma from '@/lib/prisma'

/**
 * Returns unread direct message counts keyed by conversationId for a user
 * in a single O(1)-roundtrip aggregated PostgreSQL query.
 */
export async function getUnreadCountsByConversation(userId: string): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<Array<{ conversationId: string; unread: number }>>`
    SELECT dm."conversationId", COUNT(*)::int AS unread
    FROM "DirectMessage" dm
    INNER JOIN "ConversationParticipant" cp
      ON cp."conversationId" = dm."conversationId"
    WHERE cp."userId" = ${userId}
      AND dm."senderId" <> ${userId}
      AND (cp."lastReadAt" IS NULL OR dm."createdAt" > cp."lastReadAt")
    GROUP BY dm."conversationId"
  `
  const map = new Map<string, number>()
  for (const row of rows) {
    map.set(row.conversationId, Number(row.unread) || 0)
  }
  return map
}

/**
 * Returns total unread direct messages across all conversations for a user
 * in a single O(1)-roundtrip PostgreSQL query.
 */
export async function getTotalUnreadMessages(userId: string): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ total: number }>>`
    SELECT COUNT(*)::int AS total
    FROM "DirectMessage" dm
    INNER JOIN "ConversationParticipant" cp
      ON cp."conversationId" = dm."conversationId"
    WHERE cp."userId" = ${userId}
      AND dm."senderId" <> ${userId}
      AND (cp."lastReadAt" IS NULL OR dm."createdAt" > cp."lastReadAt")
  `
  return Number(rows[0]?.total) || 0
}

import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { z } from 'zod'

const resetSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  username: z.string().trim().min(1, 'Username is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = resetSchema.parse(body)

    const email = parsed.email.toLowerCase()
    const username = parsed.username.replace(/^@/, '').toLowerCase()

    const user = await prisma.user.findFirst({
      where: { email, username },
      select: { id: true },
    })

    if (!user) {
      return NextResponse.json(
        { error: 'No account matched both that email and username' },
        { status: 404 }
      )
    }

    const passwordHash = await hashPassword(parsed.newPassword)
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      )
    }
    console.error('Password reset error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

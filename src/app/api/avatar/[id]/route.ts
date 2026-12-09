import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

const DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await prisma.user.findUnique({
      where: { id },
      select: { avatarUrl: true },
    })

    const avatarUrl = user?.avatarUrl
    if (!avatarUrl) {
      return new NextResponse(null, { status: 404 })
    }

    if (!avatarUrl.startsWith('data:')) {
      return NextResponse.redirect(avatarUrl, 307)
    }

    const match = DATA_URL_RE.exec(avatarUrl)
    if (!match) {
      return new NextResponse(null, { status: 404 })
    }

    const mimeType = match[1]
    const buffer = Buffer.from(match[2], 'base64')
    const hasVersion = new URL(request.url).searchParams.has('v')

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': hasVersion
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300, stale-while-revalidate=600',
      },
    })
  } catch (error) {
    console.error('Avatar GET error:', error)
    return new NextResponse(null, { status: 500 })
  }
}

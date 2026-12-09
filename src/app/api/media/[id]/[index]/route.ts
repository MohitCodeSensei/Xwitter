import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { safeParseMediaUrls } from '@/lib/tweet-serializer'

const DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; index: string }> }
) {
  try {
    const { id, index } = await params
    const idx = Number.parseInt(index, 10)
    if (!Number.isFinite(idx) || idx < 0 || idx > 10) {
      return new NextResponse(null, { status: 400 })
    }

    const tweet = await prisma.tweet.findUnique({
      where: { id },
      select: { mediaUrls: true },
    })

    const urls = safeParseMediaUrls(tweet?.mediaUrls)
    const target = urls[idx]
    if (!target) {
      return new NextResponse(null, { status: 404 })
    }

    if (!target.startsWith('data:')) {
      return NextResponse.redirect(target, 307)
    }

    const match = DATA_URL_RE.exec(target)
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
    console.error('Tweet media GET error:', error)
    return new NextResponse(null, { status: 500 })
  }
}

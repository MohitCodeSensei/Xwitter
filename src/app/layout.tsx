import type { Metadata, Viewport } from 'next'
import { Space_Grotesk, Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-head',
  weight: ['500', '600', '700'],
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
})

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: 'Xwitter — NeoBrutalist Social & Data Structure Engine',
    template: '%s | Xwitter',
  },
  description:
    'A NeoBrutalist X.com platform showcasing Skip Lists, Count-Min Sketch, Inverted Index, LRU Cache, HyperLogLog, and BFS Social Graphs.',
  keywords: [
    'data structures',
    'algorithms',
    'neobrutalism',
    'skip list',
    'count-min sketch',
    'inverted index',
    'LRU cache',
    'HyperLogLog',
  ],
  authors: [{ name: 'Xwitter Team' }],
  creator: 'Xwitter',
  publisher: 'Xwitter',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: appUrl,
    siteName: 'Xwitter',
    title: 'Xwitter — NeoBrutalist Social & Data Structure Engine',
    description:
      'Explore how social media works under the hood with interactive data structure visualizations.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Xwitter',
    description:
      'A NeoBrutalist X.com clone showcasing data structure internals.',
  },
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  manifest: '/site.webmanifest',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfaf5' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1815' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable} antialiased`}
    >
      <body className="min-h-screen bg-[#fbfaf5] text-black font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

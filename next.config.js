/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    outputFileTracingIncludes: {
      '/**': ['./prisma/template.db', './src/generated/prisma/**/*'],
    },
  },
  onDemandEntries: {
    maxInactiveAge: 60 * 60 * 1000,
    pagesBufferLength: 50,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/@:username/status/:id',
        destination: '/post/:id',
      },
      {
        source: '/@:username',
        destination: '/user/:username',
      },
      {
        source: '/@:username/:tab(following|followers|likes|lists)',
        destination: '/user/:username?tab=:tab',
      },
    ]
  },
}

module.exports = nextConfig

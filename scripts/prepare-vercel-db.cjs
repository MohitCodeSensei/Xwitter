const { execSync } = require('child_process')
const bcrypt = require('bcryptjs')

async function main() {
  const directUrl =
    process.env.XWITTER_DATABASE_URL ||
    process.env.DIRECT_URL ||
    process.env.XWITTER_POSTGRES_URL ||
    process.env.POSTGRES_URL ||
    (process.env.DATABASE_URL && !process.env.DATABASE_URL.startsWith('file:')
      ? process.env.DATABASE_URL
      : '')

  const pooledUrl =
    process.env.XWITTER_DATABASE_URL_POOLED ||
    process.env.DATABASE_URL_POOLED ||
    directUrl

  if (!directUrl) {
    console.log('No PostgreSQL connection URL present at build time; skipping db push & seed.')
    return
  }

  console.log('Pushing Prisma schema to PostgreSQL...')
  execSync('npx prisma db push --skip-generate', {
    stdio: 'inherit',
    env: {
      ...process.env,
      XWITTER_DATABASE_URL: directUrl,
      XWITTER_DATABASE_URL_POOLED: pooledUrl,
    },
  })

  const { PrismaClient } = require('../src/generated/prisma')
  const prisma = new PrismaClient({
    datasources: { db: { url: directUrl } },
  })

  try {
    const existingUsers = await prisma.user.count()
    if (existingUsers > 0) {
      console.log(`PostgreSQL already seeded (${existingUsers} users found); skipping seed.`)
      return
    }

    const passwordHash = await bcrypt.hash('password123', 12)
    const seedUsers = [
      {
        username: 'demo',
        email: 'demo@xwitter.dev',
        displayName: 'Demo User',
        bio: 'Exploring social media internals powered by classic computer science data structures.',
        location: 'San Francisco, CA',
        website: 'https://xwitter.dev',
        isVerified: true,
      },
      {
        username: 'dralgorithm',
        email: 'dralgorithm@xwitter.dev',
        displayName: 'Dr. Algorithm',
        bio: 'CS Professor | Teaching Skip Lists, Graphs, and Probabilistic Data Structures.',
        location: 'Cambridge, MA',
        website: 'https://algorithms.edu',
        isVerified: true,
      },
      {
        username: 'codemaster',
        email: 'codemaster@xwitter.dev',
        displayName: 'CodeMaster',
        bio: 'Staff Systems Engineer | Distributed caches, BM25 search, and low-latency feeds.',
        location: 'Seattle, WA',
        website: 'https://codemaster.dev',
        isVerified: true,
      },
      {
        username: 'datadiva',
        email: 'datadiva@xwitter.dev',
        displayName: 'DataDiva',
        bio: 'ML & Streaming Analytics | Count-Min Sketch, HyperLogLog, and real-time trends.',
        location: 'New York, NY',
        isVerified: false,
      },
      {
        username: 'frontendfred',
        email: 'frontendfred@xwitter.dev',
        displayName: 'FrontendFred',
        bio: 'React, Next.js & TypeScript | Building interactive algorithm visualizers.',
        location: 'Austin, TX',
        isVerified: false,
      },
    ]

    const usersByUsername = {}
    for (const u of seedUsers) {
      usersByUsername[u.username] = await prisma.user.create({
        data: { ...u, passwordHash },
      })
    }

    const followPairs = [
      ['demo', 'dralgorithm'],
      ['demo', 'codemaster'],
      ['dralgorithm', 'codemaster'],
      ['dralgorithm', 'datadiva'],
      ['codemaster', 'demo'],
      ['codemaster', 'frontendfred'],
      ['datadiva', 'dralgorithm'],
      ['frontendfred', 'demo'],
    ]
    for (const [f1, f2] of followPairs) {
      await prisma.follow.create({
        data: { followerId: usersByUsername[f1].id, followingId: usersByUsername[f2].id },
      })
    }

    const samplePosts = [
      {
        author: 'dralgorithm',
        content:
          'Skip Lists power Redis Sorted Sets with O(log n) search and range queries. Unlike balanced trees, they use randomized level promotion for lock-friendly concurrency! #DataStructures #Algorithms',
        viewCount: 1420,
      },
      {
        author: 'codemaster',
        content:
          'Just shipped BM25 scoring on our Inverted Index! Combining term frequency saturation with document length normalization gives way sharper search relevance than plain TF-IDF. #Search #SystemDesign',
        viewCount: 980,
      },
      {
        author: 'datadiva',
        content:
          'Tracking real-time #Trending hashtags across millions of events with a Count-Min Sketch takes kilobytes instead of gigabytes. Sub-linear space with mathematical error bounds! #Algorithms #DataStructures',
        viewCount: 1150,
      },
      {
        author: 'frontendfred',
        content:
          'Interactive visualizations are live in the Lab! Check out how HyperLogLog estimates 1M+ unique viewers using tiny 5-bit registers. @demo #NextJS #TypeScript #React',
        viewCount: 740,
      },
      {
        author: 'demo',
        content:
          'Welcome to Xwitter! Every timeline, search query, and "Who to follow" suggestion here demonstrates a real production data structure. #DataStructures #OpenSource',
        viewCount: 1680,
      },
    ]

    for (const post of samplePosts) {
      const author = usersByUsername[post.author]
      const tweet = await prisma.tweet.create({
        data: {
          content: post.content,
          authorId: author.id,
          conversationId: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          viewCount: post.viewCount,
        },
      })
      const hashtags = post.content.match(/#(\w+)/g)?.map((h) => h.slice(1).toLowerCase()) || []
      for (const tag of hashtags) {
        const hashtag = await prisma.hashtag.upsert({
          where: { tag },
          update: { tweetCount: { increment: 1 } },
          create: { tag, tweetCount: 1 },
        })
        await prisma.tweet.update({
          where: { id: tweet.id },
          data: { hashtags: { connect: { id: hashtag.id } } },
        })
      }
    }

    for (const u of Object.values(usersByUsername)) {
      const [followersCount, followingCount, tweetsCount, likesCount] = await Promise.all([
        prisma.follow.count({ where: { followingId: u.id } }),
        prisma.follow.count({ where: { followerId: u.id } }),
        prisma.tweet.count({ where: { authorId: u.id } }),
        prisma.like.count({ where: { userId: u.id } }),
      ])
      await prisma.user.update({
        where: { id: u.id },
        data: { followersCount, followingCount, tweetsCount, likesCount },
      })
    }

    const communitiesData = [
      {
        name: 'Data Structures',
        description: 'All about trees, skip lists, graphs, and probabilistic sketches.',
        category: 'Computer Science',
        isPrivate: false,
        creatorId: usersByUsername.dralgorithm.id,
      },
      {
        name: 'System Design',
        description: 'Scalable architecture, caching layers, and distributed storage.',
        category: 'Engineering',
        isPrivate: false,
        creatorId: usersByUsername.codemaster.id,
      },
      {
        name: 'Frontend Masters',
        description: 'React, Next.js, TypeScript, and modern accessible UI engineering.',
        category: 'Web Development',
        isPrivate: false,
        creatorId: usersByUsername.frontendfred.id,
      },
      {
        name: 'Database Internals',
        description: 'B-Trees, LSM trees, indexing, and query optimization.',
        category: 'Databases',
        isPrivate: false,
        creatorId: usersByUsername.demo.id,
      },
    ]
    for (const c of communitiesData) {
      const created = await prisma.community.create({ data: { ...c, memberCount: 1 } })
      await prisma.communityMember.create({
        data: { communityId: created.id, userId: c.creatorId, role: 'admin' },
      })
    }

    const list1 = await prisma.list.create({
      data: {
        name: 'Data Structure Experts',
        description: 'Top researchers and engineers sharing algorithm internals.',
        ownerId: usersByUsername.demo.id,
        isPrivate: false,
        memberCount: 2,
      },
    })
    await prisma.listMember.createMany({
      data: [
        { listId: list1.id, userId: usersByUsername.dralgorithm.id },
        { listId: list1.id, userId: usersByUsername.codemaster.id },
      ],
    })

    const convo = await prisma.conversation.create({ data: {} })
    await prisma.conversationParticipant.createMany({
      data: [
        { conversationId: convo.id, userId: usersByUsername.demo.id },
        { conversationId: convo.id, userId: usersByUsername.dralgorithm.id },
      ],
    })
    await prisma.directMessage.create({
      data: {
        conversationId: convo.id,
        senderId: usersByUsername.dralgorithm.id,
        content: 'Hey! Have you tried running the Skip List and Count-Min Sketch demos in the Visualization Lab?',
      },
    })

    console.log('PostgreSQL database seeded successfully.')
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  console.error('Failed to prepare PostgreSQL database:', err)
  process.exit(1)
})

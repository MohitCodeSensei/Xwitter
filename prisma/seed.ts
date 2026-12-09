import { PrismaClient } from '../src/generated/prisma'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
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

  const usersByUsername: Record<string, { id: string; username: string }> = {}

  for (const u of seedUsers) {
    const user = await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        ...u,
        passwordHash,
      },
    })
    usersByUsername[u.username] = user
  }

  // Ensure demo follows dralgorithm and codemaster so home timeline has content
  const followPairs: Array<[string, string]> = [
    ['demo', 'dralgorithm'],
    ['demo', 'codemaster'],
    ['dralgorithm', 'codemaster'],
    ['dralgorithm', 'datadiva'],
    ['codemaster', 'demo'],
    ['codemaster', 'frontendfred'],
    ['datadiva', 'dralgorithm'],
    ['frontendfred', 'demo'],
  ]

  for (const [followerName, followingName] of followPairs) {
    const follower = usersByUsername[followerName]
    const following = usersByUsername[followingName]
    if (!follower || !following) continue
    const exists = await prisma.follow.findUnique({
      where: {
        followerId_followingId: { followerId: follower.id, followingId: following.id },
      },
    })
    if (!exists) {
      await prisma.follow.create({
        data: { followerId: follower.id, followingId: following.id },
      })
    }
  }

  // Seed rich tweets only if we have <= 4 tweets (so re-running doesn't duplicate)
  const existingTweetCount = await prisma.tweet.count()
  if (existingTweetCount <= 4) {
    const samplePosts = [
      {
        author: 'dralgorithm',
        content: 'Skip Lists power Redis Sorted Sets with O(log n) search and range queries. Unlike balanced trees, they use randomized level promotion for lock-friendly concurrency! #DataStructures #Algorithms',
        viewCount: 1420,
      },
      {
        author: 'codemaster',
        content: 'Just shipped BM25 scoring on our Inverted Index! Combining term frequency saturation with document length normalization gives way sharper search relevance than plain TF-IDF. #Search #SystemDesign',
        viewCount: 980,
      },
      {
        author: 'datadiva',
        content: 'Tracking real-time #Trending hashtags across millions of events with a Count-Min Sketch takes kilobytes instead of gigabytes. Sub-linear space with mathematical error bounds! #Algorithms #DataStructures',
        viewCount: 1150,
      },
      {
        author: 'frontendfred',
        content: 'Interactive visualizations are live in the Lab! Check out how HyperLogLog estimates 1M+ unique viewers using tiny 5-bit registers. @demo #NextJS #TypeScript #React',
        viewCount: 740,
      },
      {
        author: 'demo',
        content: 'Welcome to Xwitter! Every timeline, search query, and "Who to follow" suggestion here demonstrates a real production data structure. #DataStructures #OpenSource',
        viewCount: 1680,
      },
    ]

    for (const post of samplePosts) {
      const author = usersByUsername[post.author]
      if (!author) continue
      const tweet = await prisma.tweet.create({
        data: {
          content: post.content,
          authorId: author.id,
          conversationId: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          viewCount: post.viewCount,
        },
      })

      const hashtags = post.content.match(/#(\w+)/g)?.map(h => h.slice(1).toLowerCase()) || []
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
  }

  // Sync user counts accurately
  const allUsers = await prisma.user.findMany({ select: { id: true } })
  for (const u of allUsers) {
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

  // Seed default communities if none exist
  const communityCount = await prisma.community.count()
  if (communityCount === 0) {
    const demo = usersByUsername['demo']
    const dralgo = usersByUsername['dralgorithm']
    const communitiesData = [
      { name: 'Data Structures', description: 'All about trees, skip lists, graphs, and probabilistic sketches.', category: 'Computer Science', isPrivate: false, creatorId: dralgo.id },
      { name: 'System Design', description: 'Scalable architecture, caching layers, and distributed storage.', category: 'Engineering', isPrivate: false, creatorId: usersByUsername['codemaster'].id },
      { name: 'Frontend Masters', description: 'React, Next.js, TypeScript, and modern accessible UI engineering.', category: 'Web Development', isPrivate: false, creatorId: usersByUsername['frontendfred'].id },
      { name: 'Database Internals', description: 'B-Trees, LSM trees, indexing, and query optimization.', category: 'Databases', isPrivate: false, creatorId: demo.id },
      { name: 'Competitive Programming', description: 'Algorithmic problem solving, complexity proofs, and weekly contests.', category: 'Programming', isPrivate: true, creatorId: dralgo.id },
    ]
    for (const c of communitiesData) {
      const created = await prisma.community.create({
        data: { ...c, memberCount: 1 },
      })
      await prisma.communityMember.create({
        data: { communityId: created.id, userId: c.creatorId, role: 'admin' },
      })
    }
  }

  // Seed default lists if none exist
  const listCount = await prisma.list.count()
  if (listCount === 0) {
    const demo = usersByUsername['demo']
    const list1 = await prisma.list.create({
      data: {
        name: 'Data Structure Experts',
        description: 'Top researchers and engineers sharing algorithm internals.',
        ownerId: demo.id,
        isPrivate: false,
        memberCount: 2,
      },
    })
    await prisma.listMember.createMany({
      data: [
        { listId: list1.id, userId: usersByUsername['dralgorithm'].id },
        { listId: list1.id, userId: usersByUsername['codemaster'].id },
      ],
    })
  }

  // Seed a welcome notification and DM conversation for demo if none exist
  const demoUser = usersByUsername['demo']
  const drAlgo = usersByUsername['dralgorithm']
  const notifCount = await prisma.notification.count()
  if (notifCount === 0 && demoUser && drAlgo) {
    const firstTweet = await prisma.tweet.findFirst({ where: { authorId: demoUser.id } })
    await prisma.notification.create({
      data: {
        userId: demoUser.id,
        type: 'follow',
        actorId: usersByUsername['codemaster'].id,
        entityId: usersByUsername['codemaster'].id,
        entityType: 'user',
      },
    })
    if (firstTweet) {
      await prisma.notification.create({
        data: {
          userId: demoUser.id,
          type: 'like',
          actorId: drAlgo.id,
          entityId: firstTweet.id,
          entityType: 'tweet',
        },
      })
    }
  }

  const convoCount = await prisma.conversation.count()
  if (convoCount === 0 && demoUser && drAlgo) {
    const convo = await prisma.conversation.create({ data: {} })
    await prisma.conversationParticipant.createMany({
      data: [
        { conversationId: convo.id, userId: demoUser.id },
        { conversationId: convo.id, userId: drAlgo.id },
      ],
    })
    await prisma.directMessage.create({
      data: {
        conversationId: convo.id,
        senderId: drAlgo.id,
        content: 'Hey! Have you tried running the Skip List and Count-Min Sketch demos in the Visualization Lab?',
      },
    })
  }

  console.log('Seed completed successfully.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

import Redis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

export let isRedisAvailable = false;

export const redisConnection = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
  retryStrategy(times) {
    if (times > 3) {
      // Stop retrying if Redis is not installed locally
      return null;
    }
    return 1000;
  },
});

redisConnection.on('connect', () => {
  isRedisAvailable = true;
  console.log('✅ Redis connected successfully (BullMQ Active)');
});

redisConnection.on('error', (err) => {
  isRedisAvailable = false;
  console.warn('⚠️  Redis connection warning:', err.message, '| Operating in Standalone In-Memory Queue Mode.');
});

// Attempt initial connection asynchronously
redisConnection.connect().catch((err) => {
  isRedisAvailable = false;
  console.warn('⚠️  Redis not detected on localhost:6379. Using In-Memory Queue Fallback for local development.');
});

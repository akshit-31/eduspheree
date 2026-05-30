const Redis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// Configure Redis client
const redisClient = new Redis(REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: null, // Good for BullMQ but acceptable for cache too, or we can use default
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  }
});

redisClient.on('error', (err) => {
  console.error('[Redis Error]:', err.message);
});

redisClient.on('connect', () => {
  console.log('[Redis] Connected successfully');
});

// Create a wrapper for Safe Operations (fail-open caching)
// If Redis is down, we want caching to just bypass, not crash the app.
const safeRedis = {
  async get(key) {
    if (redisClient.status !== 'ready') return null;
    try {
      return await redisClient.get(key);
    } catch (e) {
      return null;
    }
  },
  async set(key, value, mode, duration) {
    if (redisClient.status !== 'ready') return;
    try {
      await redisClient.set(key, value, mode, duration);
    } catch (e) {}
  },
  async del(key) {
    if (redisClient.status !== 'ready') return;
    try {
      await redisClient.del(key);
    } catch (e) {}
  },
  async keys(pattern) {
    if (redisClient.status !== 'ready') return [];
    try {
      return await redisClient.keys(pattern);
    } catch (e) {
      return [];
    }
  },
  async flushdb() {
    if (redisClient.status !== 'ready') return;
    try {
      await redisClient.flushdb();
    } catch (e) {}
  },
  client: redisClient
};

// Initiate connection lazily or immediately
redisClient.connect().catch(() => {
  console.warn('[Redis] Initial connection failed. Cache will gracefully bypass until Redis is up.');
});

module.exports = safeRedis;

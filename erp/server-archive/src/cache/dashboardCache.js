const redis = require('../config/redis');

/**
 * Dashboard Cache — Distributed cache for dashboard stats using Redis
 * 
 * Reduces 40+ DB queries per dashboard load to 0 on cache hit.
 * TTL: 30 seconds — stats are reasonably fresh while avoiding DB storms.
 * 
 * Cache keys are per-role and per-user to ensure correct data isolation.
 */
const TTL_SECONDS = 30;

/**
 * Get cached dashboard stats
 * @param {string} role - User role
 * @param {string} userId - User ID (for student/teacher-specific stats)
 * @returns {Promise<object|undefined>} Cached stats or undefined
 */
async function getCachedStats(role, userId) {
  const key = `dashboard:${role}:${userId}`;
  const data = await redis.get(key);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      return undefined;
    }
  }
  return undefined;
}

/**
 * Set dashboard stats in cache
 * @param {string} role - User role
 * @param {string} userId - User ID
 * @param {object} stats - Stats object to cache
 */
async function setCachedStats(role, userId, stats) {
  const key = `dashboard:${role}:${userId}`;
  await redis.set(key, JSON.stringify(stats), 'EX', TTL_SECONDS);
}

/**
 * Invalidate dashboard cache for a specific user
 * @param {string} userId - User ID to invalidate
 */
async function invalidateDashboardCache(userId) {
  const keys = await redis.keys(`dashboard:*:${userId}*`);
  for (const key of keys) {
    await redis.del(key);
  }
}

/**
 * Invalidate all dashboard caches (e.g., after bulk operations)
 */
async function invalidateAllDashboardCaches() {
  const keys = await redis.keys(`dashboard:*`);
  for (const key of keys) {
    await redis.del(key);
  }
}

module.exports = {
  getCachedStats,
  setCachedStats,
  invalidateDashboardCache,
  invalidateAllDashboardCaches,
};

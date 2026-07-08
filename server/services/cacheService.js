/**
 * Cache Management Abstraction Layer.
 * In-memory caching with TTL (Time-To-Live) support.
 * Designed to easily interface with Redis if REDIS_URL is provided in environment variables.
 */
class CacheService {
  constructor() {
    this.cache = new Map();
    this.ttlMap = new Map();
    this.redisClient = null; // Future S3/Redis ready binding hook
  }

  /**
   * Write data into cache.
   * @param {string} key - Cache coordinate lookup
   * @param {any} value - Data to cache
   * @param {number} ttlSeconds - Time-To-Live in seconds (default 300)
   */
  async set(key, value, ttlSeconds = 300) {
    const expiresAt = Date.now() + (ttlSeconds * 1000);
    this.cache.set(key, JSON.stringify(value));
    this.ttlMap.set(key, expiresAt);
  }

  /**
   * Fetch data from cache.
   */
  async get(key) {
    const expiresAt = this.ttlMap.get(key);
    if (!expiresAt) return null;

    if (Date.now() > expiresAt) {
      // Lazy cache eviction
      this.delete(key);
      return null;
    }

    const value = this.cache.get(key);
    return value ? JSON.parse(value) : null;
  }

  /**
   * Delete data from cache.
   */
  async delete(key) {
    this.cache.delete(key);
    this.ttlMap.delete(key);
  }

  /**
   * Flush all cached items.
   */
  async flush() {
    this.cache.clear();
    this.ttlMap.clear();
  }
}

module.exports = new CacheService();

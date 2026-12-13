import IORedis from 'ioredis';
import { env } from '../../config/env';
import { logger } from '../observability/logger';

let sharedClient: IORedis | null = null;

export function getRedisClient(): IORedis | null {
  if (!env.redisUrl) {
    return null;
  }
  if (sharedClient) {
    return sharedClient;
  }

  sharedClient = new IORedis(env.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  });

  sharedClient.on('error', (err) => {
    logger.warn({ err: err.message }, 'Redis connection error (degraded to DB fallback)');
  });

  return sharedClient;
}

export const cacheService = {
  async getJson<T>(key: string): Promise<T | null> {
    const client = getRedisClient();
    if (!client) return null;
    try {
      const raw = await client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  async setJson(key: string, value: unknown, ttlSeconds = 30): Promise<void> {
    const client = getRedisClient();
    if (!client) return;
    try {
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      // Cache write failures must never break authoritative database flows
    }
  },

  async del(key: string): Promise<void> {
    const client = getRedisClient();
    if (!client) return;
    try {
      await client.del(key);
    } catch {
      // Non-fatal
    }
  },

  async close(): Promise<void> {
    if (sharedClient) {
      await sharedClient.quit().catch(() => {});
      sharedClient = null;
    }
  },
};

import { redisConnection, isRedisAvailable } from '../config/redis';

// In-memory fallback map for rate limits if Redis is not running
const inMemoryRateLimits = new Map<string, number>();

export function getHourlyRateLimitKey(senderId: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const hour = String(now.getUTCHours()).padStart(2, '0');
  return `email_limit:${senderId}:${year}-${month}-${day}-${hour}`;
}

export function getMsUntilNextHour(): number {
  const now = new Date();
  const nextHour = new Date(now);
  nextHour.setUTCHours(now.getUTCHours() + 1, 0, 0, 0);
  return nextHour.getTime() - now.getTime();
}

export async function checkAndIncrementRateLimit(
  senderId: string,
  hourlyLimit: number
): Promise<{ allowed: boolean; resetInMs: number; currentCount: number }> {
  const key = getHourlyRateLimitKey(senderId);

  if (isRedisAvailable) {
    try {
      const rawCount = await redisConnection.get(key);
      const currentCount = rawCount ? parseInt(rawCount, 10) : 0;

      if (currentCount >= hourlyLimit) {
        return { allowed: false, resetInMs: getMsUntilNextHour(), currentCount };
      }

      const newCount = await redisConnection.incr(key);
      if (newCount === 1) {
        await redisConnection.expire(key, 7200);
      }
      return { allowed: true, resetInMs: 0, currentCount: newCount };
    } catch (err) {
      console.warn('Redis rate limit query failed, falling back to memory counter.');
    }
  }

  // In-Memory Fallback
  const currentCount = inMemoryRateLimits.get(key) || 0;
  if (currentCount >= hourlyLimit) {
    return { allowed: false, resetInMs: getMsUntilNextHour(), currentCount };
  }

  const newCount = currentCount + 1;
  inMemoryRateLimits.set(key, newCount);
  return { allowed: true, resetInMs: 0, currentCount: newCount };
}

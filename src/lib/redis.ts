import { Redis } from "@upstash/redis";
import type { RedisHealth } from "./types";

const globalForRedis = globalThis as unknown as {
  upstashRedis?: Redis;
  memRateLimits?: Map<string, { count: number; resetAt: number }>;
  memLocks?: Map<string, number>;
};

const SPIN_RATE_LIMIT_MAX = 15;
const SPIN_RATE_LIMIT_WINDOW_SEC = 60;
const SEAT_LOCK_TTL_SEC = 10;

function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL &&
      process.env.UPSTASH_REDIS_REST_URL.trim().length > 0 &&
      process.env.UPSTASH_REDIS_REST_TOKEN &&
      process.env.UPSTASH_REDIS_REST_TOKEN.trim().length > 0
  );
}

function getUpstashClient(): Redis | null {
  if (!isUpstashConfigured()) return null;
  if (!globalForRedis.upstashRedis) {
    globalForRedis.upstashRedis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return globalForRedis.upstashRedis;
}

function getMemRateLimits() {
  if (!globalForRedis.memRateLimits) {
    globalForRedis.memRateLimits = new Map();
  }
  return globalForRedis.memRateLimits;
}

function getMemLocks() {
  if (!globalForRedis.memLocks) {
    globalForRedis.memLocks = new Map();
  }
  return globalForRedis.memLocks;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInSeconds: number;
}

export async function checkSpinRateLimit(userId: string): Promise<RateLimitResult> {
  const key = `makanwheel:rl:spin:${userId}`;
  const client = getUpstashClient();

  if (client) {
    try {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, SPIN_RATE_LIMIT_WINDOW_SEC);
      }
      const ttl = await client.ttl(key);
      const resetInSeconds = ttl > 0 ? ttl : SPIN_RATE_LIMIT_WINDOW_SEC;
      return {
        allowed: count <= SPIN_RATE_LIMIT_MAX,
        remaining: Math.max(0, SPIN_RATE_LIMIT_MAX - count),
        resetInSeconds,
      };
    } catch {
      // Fall through to memory fallback if Upstash is temporarily unreachable
    }
  }

  const now = Date.now();
  const map = getMemRateLimits();
  const existing = map.get(key);
  if (!existing || existing.resetAt <= now) {
    map.set(key, {
      count: 1,
      resetAt: now + SPIN_RATE_LIMIT_WINDOW_SEC * 1000,
    });
    return {
      allowed: true,
      remaining: SPIN_RATE_LIMIT_MAX - 1,
      resetInSeconds: SPIN_RATE_LIMIT_WINDOW_SEC,
    };
  }

  existing.count += 1;
  map.set(key, existing);
  return {
    allowed: existing.count <= SPIN_RATE_LIMIT_MAX,
    remaining: Math.max(0, SPIN_RATE_LIMIT_MAX - existing.count),
    resetInSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export async function acquireSeatLock(
  vendorId: string,
  mealSlot: string
): Promise<boolean> {
  const key = `makanwheel:lock:seat:${vendorId}:${mealSlot}`;
  const client = getUpstashClient();

  if (client) {
    try {
      const result = await client.set(key, "1", {
        nx: true,
        ex: SEAT_LOCK_TTL_SEC,
      });
      return result === "OK";
    } catch {
      // Fall through to memory fallback
    }
  }

  const now = Date.now();
  const locks = getMemLocks();
  const expiresAt = locks.get(key);
  if (expiresAt && expiresAt > now) {
    return false;
  }
  locks.set(key, now + SEAT_LOCK_TTL_SEC * 1000);
  return true;
}

export async function releaseSeatLock(
  vendorId: string,
  mealSlot: string
): Promise<void> {
  const key = `makanwheel:lock:seat:${vendorId}:${mealSlot}`;
  const client = getUpstashClient();

  if (client) {
    try {
      await client.del(key);
      return;
    } catch {
      // Fall through
    }
  }

  getMemLocks().delete(key);
}

export async function getRedisHealth(): Promise<RedisHealth> {
  const client = getUpstashClient();
  if (!client) {
    return {
      mode: "memory-fallback",
      connected: true,
      latencyMs: 0,
    };
  }

  const start = Date.now();
  try {
    await client.ping();
    return {
      mode: "upstash",
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      mode: "upstash",
      connected: false,
      latencyMs: null,
    };
  }
}

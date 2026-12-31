import { isIP } from "node:net";
import { NextRequest } from "next/server";
import { MemoryCache } from "@/lib/cache";

// ─────────────────────────────────────────────────────────────────────────────
// Bounded in-memory store — replaces the previous raw Map which grew unbounded.
//
// MemoryCache provides:
//   • Automatic TTL expiry checked on every read
//   • A background sweep every 120s to reclaim memory from stale entries
//   • LRU eviction when the 2,000-entry or 1 MB memory cap is reached
//
// This is used as a fallback when Upstash Redis is not configured.
// ─────────────────────────────────────────────────────────────────────────────

interface RateLimitRecord {
  count: number;
  expiresAt: number;
}

const memoryStore = new MemoryCache({
  maxEntries: 2_000,           // Bounded rate-limit bucket count for low RAM usage
  maxBytes: 1024 * 1024,       // 1 MB memory cap
  defaultTtlSeconds: 60,       // matches the default rate-limit window
  cleanupIntervalSeconds: 120, // sweep expired entries every 2 minutes
  disableL2: true,             // Upstash rate-limit pipeline runs explicitly via checkRedisRateLimit
});

export interface RateLimitOptions {
  limit?: number;    // max requests per window
  windowMs?: number; // duration window in ms
}

function getClientIp(req: NextRequest): string {
  // Enable only behind an ingress that overwrites the selected header.
  const header = process.env.TRUSTED_CLIENT_IP_HEADER;
  if (header === "x-real-ip" || header === "cf-connecting-ip") {
    const ip = req.headers.get(header)?.trim();
    if (ip && isIP(ip)) return isIP(ip) === 6 ? new URL("http://[" + ip + "]").hostname : ip;
  }
  return "shared";
}

function isRedisRateLimitConfigured(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return Boolean(
    url &&
      token &&
      (url.startsWith("http://") || url.startsWith("https://")) &&
      !token.includes("replace_with")
  );
}

async function checkRedisRateLimit(
  key: string,
  limit: number,
  windowSec: number
): Promise<{ success: boolean; limit: number; remaining: number } | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const redisKey = `ratelimit:${key}`;
    const res = await fetch(`${url.replace(/\/+$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, String(windowSec), "NX"],
      ]),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: number; error?: string }>;
    if (!Array.isArray(data) || data[0]?.error || data[1]?.error) return null;
    const count = typeof data[0]?.result === "number" ? data[0].result : null;
    if (count === null) return null;
    return {
      success: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
    };
  } catch {
    return null;
  }
}

export async function checkRateLimit(
  req: NextRequest,
  keyPrefix = "global",
  options: RateLimitOptions = {}
): Promise<{ success: boolean; limit: number; remaining: number }> {
  return checkKeyLimit(keyPrefix + ":" + getClientIp(req), options);
}

export async function checkKeyLimit(key: string, options: RateLimitOptions) {
  const limit = options.limit ?? 10;
  const windowMs = options.windowMs ?? 60 * 1000; // default 1 minute
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));

  if (isRedisRateLimitConfigured()) {
    const distributed = await checkRedisRateLimit(key, limit, windowSec);
    if (distributed) return distributed;
  }

  // Process-local counters cannot protect a multi-instance production deployment.
  if (process.env.NODE_ENV === "production") {
    return { success: false, limit, remaining: 0 };
  }

  const now = Date.now();
  const record = memoryStore.get<RateLimitRecord>(key);

  // No record or previous window has expired — start a fresh window
  if (!record || now > record.expiresAt) {
    memoryStore.set(key, { count: 1, expiresAt: now + windowMs }, windowSec);
    return { success: true, limit, remaining: limit - 1 };
  }

  // Window still active but limit exceeded
  if (record.count >= limit) {
    return { success: false, limit, remaining: 0 };
  }

  // Increment in-place and re-store with remaining TTL
  const remainingWindowSec = Math.max(1, Math.ceil((record.expiresAt - now) / 1000));
  record.count += 1;
  memoryStore.set(key, record, remainingWindowSec);

  return { success: true, limit, remaining: limit - record.count };
}

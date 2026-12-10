/**
 * lib/cache.ts
 *
 * Dual-Tier Distributed Cache Engine (L1 Fast In-Memory + L2 Distributed Redis / Upstash)
 * 
 * Architecture:
 * 1. L1 (In-Memory LRU Cache): Sub-millisecond reads (<0.1ms), local to the current process.
 * 2. L2 (Distributed Cache via Upstash REST / Redis): Shared across all serverless instances,
 *    lambdas, and containers. Works with zero extra native dependencies via HTTP REST API.
 * 3. Graceful Fallback: If Redis/Upstash is not configured, silently operates in pure L1 mode.
 * 4. 100% Backward Compatible: Existing synchronous `serverCache.get()`, `serverCache.set()`,
 *    `serverCache.invalidate()`, and `serverCache.invalidatePrefix()` work seamlessly with
 *    automatic background write-through and invalidation.
 */

import crypto from "crypto";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  createdAt: number;
  sizeBytes: number;
}

export interface CacheStats {
  size: number;
  maxEntries: number;
  bytesUsed: number;
  maxBytes: number;
  oversizedSkipped: number;
  hits: number;
  misses: number;
  evictions: number;
  expiredCleaned: number;
  l2Enabled: boolean;
  l2Hits: number;
  l2Misses: number;
  l2Sets: number;
  l2Errors: number;
}

export interface MemoryCacheOptions {
  maxEntries?: number;
  maxBytes?: number;
  maxEntryBytes?: number;
  defaultTtlSeconds?: number;
  cleanupIntervalSeconds?: number;
  upstashUrl?: string;
  upstashToken?: string;
  disableL2?: boolean;
}

export class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private maxEntries: number;
  private maxBytes: number;
  private maxEntryBytes: number;
  private totalBytes = 0;
  private oversizedSkipped = 0;
  private defaultTtlSeconds: number;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  // L1 Metrics
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private expiredCleaned = 0;

  // L2 Distributed Config & Metrics
  private disableL2 = false;
  private upstashUrl: string | null = null;
  private upstashToken: string | null = null;
  private l2Hits = 0;
  private l2Misses = 0;
  private l2Sets = 0;
  private l2Errors = 0;
  private inflight = new Map<string, Promise<unknown>>();

  constructor(options: number | MemoryCacheOptions = 1000) {
    if (typeof options === "number") {
      this.maxEntries = Number.isFinite(options) && options > 0 ? Math.floor(options) : 1000;
      this.maxBytes = 32 * 1024 * 1024;
      this.maxEntryBytes = 512 * 1024;
      this.defaultTtlSeconds = 60;
    } else {
      const rawMax = options.maxEntries ?? 1000;
      const rawMaxBytes = options.maxBytes ?? 32 * 1024 * 1024;
      const rawMaxEntryBytes = options.maxEntryBytes ?? 512 * 1024;
      const rawTtl = options.defaultTtlSeconds ?? 60;
      this.maxEntries = Number.isFinite(rawMax) && rawMax > 0 ? Math.floor(rawMax) : 1000;
      this.maxBytes = Number.isFinite(rawMaxBytes) && rawMaxBytes > 0 ? Math.floor(rawMaxBytes) : 0;
      this.maxEntryBytes = Number.isFinite(rawMaxEntryBytes) && rawMaxEntryBytes > 0 ? Math.floor(rawMaxEntryBytes) : 0;
      this.defaultTtlSeconds = Number.isFinite(rawTtl) && rawTtl > 0 ? rawTtl : 60;
      this.disableL2 = Boolean(options.disableL2);
      this.upstashUrl = options.upstashUrl || process.env.UPSTASH_REDIS_REST_URL || null;
      this.upstashToken = options.upstashToken || process.env.UPSTASH_REDIS_REST_TOKEN || null;
    }

    const cleanupInterval =
      typeof options === "object" && options.cleanupIntervalSeconds !== undefined
        ? options.cleanupIntervalSeconds
        : 60;

    if (cleanupInterval > 0 && typeof setInterval !== "undefined") {
      this.cleanupTimer = setInterval(() => {
        this.cleanExpired();
      }, cleanupInterval * 1000);

      // Prevent background timer from blocking process exit
      if (this.cleanupTimer && typeof (this.cleanupTimer as NodeJS.Timeout).unref === "function") {
        (this.cleanupTimer as NodeJS.Timeout).unref();
      }
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // L2 Upstash / Redis REST Driver
  // ───────────────────────────────────────────────────────────────────────────

  private getL2Credentials(): { url: string; token: string } | null {
    if (this.disableL2) return null;
    const rawUrl = (this.upstashUrl || process.env.UPSTASH_REDIS_REST_URL || "")
      .trim()
      .replace(/^["']|["']$/g, "");
    const token = (this.upstashToken || process.env.UPSTASH_REDIS_REST_TOKEN || "")
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!rawUrl || !token || rawUrl.includes("replace_with") || token.includes("replace_with")) {
      return null;
    }
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
    } catch {
      return null;
    }
    return { url: rawUrl.replace(/\/+$/, ""), token };
  }

  private isL2Configured(): boolean {
    return this.getL2Credentials() !== null;
  }

  private async callL2<T = unknown>(command: string[]): Promise<T | null> {
    const creds = this.getL2Credentials();
    if (!creds) return null;

    try {
      const res = await fetch(creds.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(command),
        signal: AbortSignal.timeout(3000),
      });

      if (!res.ok) {
        this.l2Errors++;
        return null;
      }

      const json = (await res.json()) as { result?: T; error?: string };
      if (json?.error) {
        this.l2Errors++;
        return null;
      }
      return json.result ?? null;
    } catch {
      this.l2Errors++;
      return null;
    }
  }

  private async callL2Pipeline(
    commands: string[][]
  ): Promise<Array<{ result?: unknown; error?: string }> | null> {
    const creds = this.getL2Credentials();
    if (!creds) return null;

    try {
      const res = await fetch(`${creds.url}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(3000),
      });

      if (!res.ok) {
        this.l2Errors++;
        return null;
      }

      const json = await res.json();
      if (!Array.isArray(json)) {
        this.l2Errors++;
        return null;
      }
      return json as Array<{ result?: unknown; error?: string }>;
    } catch {
      this.l2Errors++;
      return null;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Core L1 Operations (Synchronous, Sub-Millisecond)
  // ───────────────────────────────────────────────────────────────────────────

  private estimateValueBytes(value: unknown, depth = 0, seen?: Set<object>): number {
    if (value === null || value === undefined) return 8;
    const t = typeof value;
    if (t === "string") return (value as string).length * 2 + 24;
    if (t === "number" || t === "boolean") return 8;
    if (value instanceof Date) return 32;
    if (t !== "object" || depth >= 6) return 64;

    const obj = value as object;
    const visited = seen ?? new Set<object>();
    if (visited.has(obj)) return 16;
    visited.add(obj);

    if (Array.isArray(obj)) {
      const sampleCount = Math.min(obj.length, 100);
      let sum = 32;
      for (let i = 0; i < sampleCount; i++) {
        sum += this.estimateValueBytes(obj[i], depth + 1, visited);
      }
      if (obj.length > sampleCount && sampleCount > 0) {
        sum = Math.round((sum / sampleCount) * obj.length);
      }
      return sum;
    }

    const keys = Object.keys(obj as Record<string, unknown>);
    const sampleCount = Math.min(keys.length, 60);
    let sum = 48;
    for (let i = 0; i < sampleCount; i++) {
      const k = keys[i];
      sum += k.length * 2 + 16 + this.estimateValueBytes((obj as Record<string, unknown>)[k], depth + 1, visited);
    }
    if (keys.length > sampleCount && sampleCount > 0) {
      sum = Math.round((sum / sampleCount) * keys.length);
    }
    return sum;
  }

  private estimateEntryBytes(key: string, value: unknown): number {
    return key.length * 2 + 64 + this.estimateValueBytes(value);
  }

  private deleteEntry(key: string): boolean {
    const existing = this.store.get(key);
    if (!existing) return false;
    this.store.delete(key);
    this.totalBytes = Math.max(0, this.totalBytes - existing.sizeBytes);
    return true;
  }

  private writeL1(key: string, value: unknown, expiresAt: number, createdAt: number): boolean {
    const sizeBytes = this.estimateEntryBytes(key, value);
    if (this.maxEntryBytes > 0 && sizeBytes > this.maxEntryBytes) {
      this.deleteEntry(key);
      this.oversizedSkipped++;
      return false;
    }

    this.deleteEntry(key);

    if (
      this.store.size >= this.maxEntries ||
      (this.maxBytes > 0 && this.totalBytes + sizeBytes > this.maxBytes)
    ) {
      this.cleanExpired();
      while (
        this.store.size > 0 &&
        (this.store.size >= this.maxEntries ||
          (this.maxBytes > 0 && this.totalBytes + sizeBytes > this.maxBytes))
      ) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey === undefined) break;
        this.deleteEntry(oldestKey);
        this.evictions++;
      }
    }

    this.store.set(key, {
      value,
      expiresAt,
      createdAt,
      sizeBytes,
    });
    this.totalBytes += sizeBytes;
    return true;
  }

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.deleteEntry(key);
      this.expiredCleaned++;
      this.misses++;
      return null;
    }

    // Refresh order in Map for LRU semantics
    this.store.delete(key);
    this.store.set(key, entry);

    this.hits++;
    return entry.value as T;
  }

  has(key: string): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;

    if (Date.now() > entry.expiresAt) {
      this.deleteEntry(key);
      this.expiredCleaned++;
      return false;
    }

    // Bump LRU order
    this.store.delete(key);
    this.store.set(key, entry);

    return true;
  }

  set<T>(key: string, value: T, ttlSeconds?: number): void {
    const ttl = ttlSeconds !== undefined ? ttlSeconds : this.defaultTtlSeconds;
    if (!Number.isFinite(ttl) || ttl <= 0) {
      this.invalidate(key);
      return;
    }

    this.inflight.delete(key);

    // 1. Write to L1 Memory (respecting maxEntries and maxBytes caps)
    const now = Date.now();
    this.writeL1(key, value, now + ttl * 1000, now);

    // 2. Asynchronous write-through to L2 Distributed Redis
    if (this.isL2Configured()) {
      void this.setL2Async(key, value, Math.ceil(ttl));
    }
  }

  private async setL2Async<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      const payload = JSON.stringify(value);
      if (payload === undefined) return;
      const result = await this.callL2(["SET", `notion:${key}`, payload, "EX", String(ttlSeconds)]);
      if (result !== null) {
        this.l2Sets++;
      }
    } catch {
      this.l2Errors++;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Dual-Tier Asynchronous Distributed Read / Fetch
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Reads from L1 Memory first (<0.1ms). If missed, checks L2 Distributed Redis (~5-15ms).
   * If found in L2, warms L1 and returns the value.
   */
  async getDistributed<T>(key: string): Promise<T | null> {
    // 1. L1 Check
    const l1Value = this.get<T>(key);
    if (l1Value !== null) {
      return l1Value;
    }

    // 2. L2 Distributed Check (fetch value + remaining PTTL in one round-trip)
    if (this.isL2Configured()) {
      try {
        const redisKey = `notion:${key}`;
        const pipeline = await this.callL2Pipeline([
          ["GET", redisKey],
          ["PTTL", redisKey],
        ]);
        if (!pipeline) {
          return null;
        }

        const getRes = pipeline[0];
        const pttlRes = pipeline[1];
        if (getRes?.error || pttlRes?.error) {
          this.l2Errors++;
          return null;
        }

        const l2Raw = getRes?.result ?? null;
        if (l2Raw !== null && l2Raw !== undefined) {
          const pttl = typeof pttlRes?.result === "number" ? pttlRes.result : -1;
          if (pttl === -2) {
            this.l2Misses++;
            return null;
          }

          let parsed: T;
          if (typeof l2Raw === "string") {
            try {
              parsed = JSON.parse(l2Raw) as T;
            } catch {
              parsed = l2Raw as unknown as T;
            }
          } else {
            parsed = l2Raw as T;
          }

          const ttlMs = pttl > 0 ? pttl : this.defaultTtlSeconds * 1000;
          const now = Date.now();
          this.writeL1(key, parsed, now + ttlMs, now);
          this.l2Hits++;
          return parsed;
        } else {
          this.l2Misses++;
        }
      } catch {
        this.l2Errors++;
      }
    }

    return null;
  }

  /**
   * Dual-tier Stale-While-Revalidate Helper with in-flight deduplication:
   * Checks L1 -> L2 -> calls fetcher() once across concurrent callers -> writes through to L1 + L2.
   */
  async getOrSet<T>(key: string, fetcher: () => Promise<T>, ttlSeconds?: number): Promise<T> {
    const l1Cached = this.get<T>(key);
    if (l1Cached !== null) {
      return l1Cached;
    }

    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }

    const holder: { promise?: Promise<T> } = {};
    const pending = (async () => {
      try {
        const cached = await this.getDistributed<T>(key);
        if (cached !== null) {
          return cached;
        }

        const fresh = await fetcher();
        if (holder.promise && this.inflight.get(key) === holder.promise) {
          this.set(key, fresh, ttlSeconds);
        }
        return fresh;
      } finally {
        if (holder.promise && this.inflight.get(key) === holder.promise) {
          this.inflight.delete(key);
        }
      }
    })();

    holder.promise = pending;
    this.inflight.set(key, pending);
    return pending;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Dual Invalidation (L1 + L2)
  // ───────────────────────────────────────────────────────────────────────────

  invalidate(key: string): boolean {
    this.inflight.delete(key);
    const deleted = this.deleteEntry(key);

    // Asynchronous L2 invalidation
    if (this.isL2Configured()) {
      void this.callL2(["DEL", `notion:${key}`]);
    }

    return deleted;
  }

  invalidatePrefix(prefix: string): number {
    let count = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.deleteEntry(key);
        count++;
      }
    }
    for (const key of this.inflight.keys()) {
      if (key.startsWith(prefix)) {
        this.inflight.delete(key);
      }
    }

    // Purge prefix from L2 if configured (escape glob metacharacters & loop SCAN until cursor "0")
    if (this.isL2Configured()) {
      const escapedPrefix = prefix.replace(/[\\*?\[\]]/g, "\\$&");
      void (async () => {
        try {
          let cursor = "0";
          let iterations = 0;
          do {
            const scanRes = await this.callL2<[string, string[]]>([
              "SCAN",
              cursor,
              "MATCH",
              `notion:${escapedPrefix}*`,
              "COUNT",
              "100",
            ]);
            if (!scanRes || !Array.isArray(scanRes)) break;
            cursor = String(scanRes[0] ?? "0");
            const keys = Array.isArray(scanRes[1]) ? scanRes[1] : [];
            for (let i = 0; i < keys.length; i += 500) {
              const batch = keys.slice(i, i + 500);
              if (batch.length > 0) {
                await this.callL2(["DEL", ...batch]);
              }
            }
            iterations++;
          } while (cursor !== "0" && iterations < 50);
        } catch {
          // Graceful ignore
        }
      })();
    }

    return count;
  }

  getRemainingTtl(key: string): number {
    const entry = this.store.get(key);
    if (!entry) return -1;

    const now = Date.now();
    if (now > entry.expiresAt) {
      this.deleteEntry(key);
      this.expiredCleaned++;
      return -1;
    }

    return Math.max(0, Math.ceil((entry.expiresAt - now) / 1000));
  }

  cleanExpired(): number {
    const now = Date.now();
    let cleaned = 0;
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.expiresAt) {
        this.deleteEntry(key);
        cleaned++;
      }
    }
    this.expiredCleaned += cleaned;
    return cleaned;
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
    this.totalBytes = 0;
  }

  size(): number {
    return this.store.size;
  }

  getStats(): CacheStats {
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
      bytesUsed: this.totalBytes,
      maxBytes: this.maxBytes,
      oversizedSkipped: this.oversizedSkipped,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      expiredCleaned: this.expiredCleaned,
      l2Enabled: this.isL2Configured(),
      l2Hits: this.l2Hits,
      l2Misses: this.l2Misses,
      l2Sets: this.l2Sets,
      l2Errors: this.l2Errors,
    };
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.store.clear();
    this.inflight.clear();
    this.totalBytes = 0;
  }
}

/** Generate deterministic hash for queries, prompt text, and payloads */
export function hashQuery(input: string, preserveCase = false): string {
  const normalized = preserveCase ? input.trim() : input.trim().toLowerCase();
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

// Global Singleton Cache Instance
declare global {
  var __appServerCache: MemoryCache | undefined;
}

const existingCache = global.__appServerCache as Partial<MemoryCache> | undefined;
let serverCacheInstance: MemoryCache;
if (existingCache && existingCache instanceof MemoryCache) {
  serverCacheInstance = existingCache;
} else {
  if (typeof existingCache?.destroy === "function") {
    existingCache.destroy();
  }
  serverCacheInstance = new MemoryCache({
    maxEntries: 1000,
    maxBytes: 32 * 1024 * 1024, // 32 MB L1 heap cap
    maxEntryBytes: 512 * 1024,  // Skip >512 KB entries in L1 RAM
    defaultTtlSeconds: 60,
    cleanupIntervalSeconds: 60,
  });
  global.__appServerCache = serverCacheInstance;
}

// Always export the global singleton
export const serverCache: MemoryCache = serverCacheInstance;

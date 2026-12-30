import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { checkRateLimit } from "@/lib/ratelimit";
import {
  buildIconifySvgUrl,
  CURATED_LANGUAGE_LOGOS,
  mapIconifySearchResults,
  type RemoteLogoItem,
} from "@/lib/icon-api";

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const searchCache = new Map<string, { results: RemoteLogoItem[]; expiresAt: number }>();

function setCachedResults(key: string, results: RemoteLogoItem[]) {
  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of searchCache.entries()) {
      if (v.expiresAt <= now) searchCache.delete(k);
    }
    while (searchCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = searchCache.keys().next().value;
      if (!oldest) break;
      searchCache.delete(oldest);
    }
  }
  searchCache.set(key, { results, expiresAt: Date.now() + CACHE_TTL_MS });
}

function getCuratedFallback(query: string): RemoteLogoItem[] {
  const q = query.toLowerCase();
  const filtered = q
    ? CURATED_LANGUAGE_LOGOS.filter(
        (logo) =>
          logo.name.toLowerCase().includes(q) ||
          logo.slug.toLowerCase().includes(q) ||
          logo.tags.some((t) => t.toLowerCase().includes(q))
      )
    : CURATED_LANGUAGE_LOGOS;

  return filtered
    .map((logo) => {
      const url = buildIconifySvgUrl(logo.prefix, logo.slug);
      if (!url) return null;
      return {
        id: logo.id,
        name: logo.name,
        prefix: logo.prefix,
        slug: logo.slug,
        url,
      };
    })
    .filter((item): item is RemoteLogoItem => item !== null);
}

/**
 * GET /api/icons/search?q=<query>
 * Proxies the free, keyless Iconify API (`devicon`, `logos`, `simple-icons`)
 * to search thousands of coding language, framework, and brand SVG logos.
 */
export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(request, "icon_search", { limit: 40, windowMs: 60_000 });
  if (!rl.success) {
    return NextResponse.json({ error: "Too many icon searches. Please wait a moment." }, { status: 429 });
  }

  const rawQuery = request.nextUrl.searchParams.get("q") ?? "";
  const query = rawQuery.trim().replace(/[^\w\s+#.-]/g, "").slice(0, 50);

  if (!query) {
    return NextResponse.json({ results: getCuratedFallback(""), source: "curated" });
  }

  const cacheKey = query.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ results: cached.results, source: "iconify-cache" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const apiUrl = `https://api.iconify.design/search?query=${encodeURIComponent(
      query
    )}&prefixes=devicon,logos,simple-icons&limit=42`;

    const res = await fetch(apiUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return NextResponse.json({ results: getCuratedFallback(query), source: "curated" });
    }

    const data = (await res.json()) as { icons?: unknown };
    const results = mapIconifySearchResults(data.icons, 28);
    setCachedResults(cacheKey, results);

    return NextResponse.json({ results, source: "iconify" });
  } catch {
    return NextResponse.json({ results: getCuratedFallback(query), source: "curated" });
  } finally {
    clearTimeout(timeout);
  }
}

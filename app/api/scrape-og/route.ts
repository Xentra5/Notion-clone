import dns from "dns/promises";
import net from "net";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { checkRateLimit } from "@/lib/ratelimit";

// ─── SSRF Protection: Block private/internal IP ranges & DNS rebinding ───────

function isPrivateIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (normalized.startsWith("::ffff:")) {
    return isPrivateIpAddress(normalized.slice(7));
  }

  const version = net.isIP(normalized);
  if (version === 4) {
    const parts = normalized.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
    if (a === 169 && b === 254) return true;            // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true;   // 172.16.0.0/12
    if (a === 192 && b === 168) return true;            // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true;  // 100.64.0.0/10 (CGNAT)
    if (a >= 224) return true;                          // Multicast / reserved
    return false;
  }

  if (version === 6) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("ff")) return true;
    return false;
  }

  return true;
}

async function assertSafePublicUrl(urlStr: string): Promise<URL> {
  const parsed = new URL(urlStr);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are allowed");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!hostname || hostname.toLowerCase() === "localhost" || !hostname.includes(".")) {
    if (net.isIP(hostname) === 0) {
      throw new Error("URL not allowed");
    }
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateIpAddress(hostname)) throw new Error("URL not allowed");
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error("DNS resolution failed");
  }
  for (const rec of records) {
    if (isPrivateIpAddress(rec.address)) {
      throw new Error("URL not allowed");
    }
  }
  return parsed;
}

async function readBodyCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(slice);
      total += slice.byteLength;
      if (total >= maxBytes) break;
    }
  } finally {
    await reader.cancel().catch(() => null);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

// ─── Handler ──────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  // 1. Authentication — only logged-in users can proxy external URLs
  const session = await getSession(request);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Rate limit — 30 scrapes per minute per IP
  const rl = await checkRateLimit(request, "scrape_og", { limit: 30, windowMs: 60_000 });
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ error: "URL parameter required" }, { status: 400 });
  }

  let formattedUrl = targetUrl.trim();
  if (!/^https?:\/\//i.test(formattedUrl)) {
    formattedUrl = `https://${formattedUrl}`;
  }

  try {
    await assertSafePublicUrl(formattedUrl);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || "URL not allowed" }, { status: 400 });
  }

  try {
    let currentUrl = formattedUrl;
    let res: Response | null = null;

    // Manually follow at most 3 redirects, validating every hop against SSRF
    for (let hop = 0; hop <= 3; hop++) {
      await assertSafePublicUrl(currentUrl);
      res = await fetch(currentUrl, {
        signal: AbortSignal.timeout(5000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        redirect: "manual",
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) break;
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      return NextResponse.json(getFallbackMetadata(formattedUrl));
    }

    const html = await readBodyCapped(res, 1_000_000);
    const metadata = parseOgMetadata(html, currentUrl);

    return NextResponse.json(metadata);
  } catch (error) {
    console.error("OpenGraph scrape error:", error);
    return NextResponse.json(getFallbackMetadata(formattedUrl));
  }
}

function parseOgMetadata(html: string, urlStr: string) {
  const urlObj = new URL(urlStr);
  const domain = urlObj.hostname.replace(/^www\./, "");

  const getMeta = (prop: string): string => {
    const regexes = [
      new RegExp(`<meta[^>]*property=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i"),
      new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*property=["']${prop}["']`, "i"),
      new RegExp(`<meta[^>]*name=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i"),
      new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*name=["']${prop}["']`, "i"),
    ];

    for (const r of regexes) {
      const match = html.match(r);
      if (match && match[1]) return decodeHtmlEntities(match[1].trim());
    }
    return "";
  };

  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const docTitle = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()) : "";

  const title = getMeta("og:title") || getMeta("twitter:title") || docTitle || domain;
  const description =
    getMeta("og:description") || getMeta("description") || getMeta("twitter:description") || "";
  const rawImage = getMeta("og:image") || getMeta("twitter:image") || "";
  const image = /^https?:\/\//i.test(rawImage) ? rawImage : "";
  const siteName = getMeta("og:site_name") || domain;
  const favicon = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

  return {
    url: urlStr,
    title,
    description,
    image,
    siteName,
    favicon,
    domain,
  };
}

function getFallbackMetadata(urlStr: string) {
  try {
    const urlObj = new URL(urlStr);
    const domain = urlObj.hostname.replace(/^www\./, "");
    return {
      url: urlStr,
      title: domain,
      description: `Link to ${domain}`,
      image: "",
      siteName: domain,
      favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
      domain,
    };
  } catch {
    return {
      url: urlStr,
      title: urlStr,
      description: "External link",
      image: "",
      siteName: "Web",
      favicon: "",
      domain: "web",
    };
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { checkRateLimit } from "@/lib/ratelimit";
import { fetchPreview } from "@/lib/preview";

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
    const preview = await fetchPreview(formattedUrl);
    if (!preview) return NextResponse.json(getFallbackMetadata(formattedUrl));
    return NextResponse.json(parseOgMetadata(preview.html, preview.url));
  } catch (error) {
    if (error instanceof RangeError || error instanceof TypeError) {
      return NextResponse.json({ error: "URL not allowed" }, { status: 400 });
    }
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

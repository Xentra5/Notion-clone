import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSession } from "@/lib/server-session";
import AiChat from "@/lib/models/ai-chat";
import { serverCache } from "@/lib/cache";

const pageKey = (value: unknown) => typeof value === "string" && value.trim() ? value.trim().slice(0, 128) : "workspace";

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userEmail = session.user.email.toLowerCase();
  const pageId = pageKey(new URL(request.url).searchParams.get("pageId"));
  const cacheKey = `ai:chat:${userEmail}:${pageId}`;

  // 1. Check L1/L2 cache
  const cachedMessages = await serverCache.getDistributed(cacheKey);
  if (cachedMessages) {
    return NextResponse.json({ messages: cachedMessages });
  }

  // 2. Fetch from MongoDB
  await connectToDatabase();
  const chat = await AiChat.findOne({ userId: userEmail, pageId }).lean();
  const messages = chat?.messages || [];

  // 3. Cache for 3 minutes (180 seconds)
  serverCache.set(cacheKey, messages, 180);

  return NextResponse.json({ messages });
}

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 1_000_000) return NextResponse.json({ error: "Request too large" }, { status: 413 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || !Array.isArray(body.messages)) return NextResponse.json({ error: "messages is required" }, { status: 400 });
  if (body.messages.length > 100) return NextResponse.json({ error: "Too many messages" }, { status: 400 });
  if (body.pageId !== undefined && (typeof body.pageId !== "string" || body.pageId.length > 128)) {
    return NextResponse.json({ error: "Invalid pageId" }, { status: 400 });
  }
  if (body.messages.some((message: unknown) => !message || typeof message !== "object" || Array.isArray(message))) {
    return NextResponse.json({ error: "Each message must be an object" }, { status: 400 });
  }
  if (body.messages.some((message: { role?: unknown; text?: unknown }) =>
    (message.role !== "user" && message.role !== "assistant") || typeof message.text !== "string"
  )) {
    return NextResponse.json({ error: "Each message needs a valid role and text" }, { status: 400 });
  }
  const messages = body.messages.slice(-50).map((m: { id?: unknown; role: "user" | "assistant"; text: string; citations?: unknown; source?: unknown }) => ({
    id: typeof m.id === "string" && m.id.length <= 128 ? m.id : crypto.randomUUID(),
    role: m.role,
    text: m.text.slice(0, 12000),
    citations: Array.isArray(m.citations) ? m.citations.slice(0, 8) : [],
    source: typeof m.source === "string" ? m.source.slice(0, 100) : "",
  }));

  const userEmail = session.user.email.toLowerCase();
  const targetPageId = pageKey(body.pageId);
  const cacheKey = `ai:chat:${userEmail}:${targetPageId}`;

  // Write-through cache: immediately update cache
  serverCache.set(cacheKey, messages, 180);

  await connectToDatabase();
  await AiChat.findOneAndUpdate(
    { userId: userEmail, pageId: targetPageId },
    { $set: { messages } }, { upsert: true, returnDocument: "after" }
  );
  return NextResponse.json({ ok: true, messages });
}


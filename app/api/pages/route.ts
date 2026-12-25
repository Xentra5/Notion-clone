import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import Page, { removeLegacyTitleIndex, resolveAncestors } from "@/lib/models/page";
import { serverCache } from "@/lib/cache";
import { ragQueue } from "@/lib/rag-queue";

// GET /api/pages — fetch all pages for the logged-in user
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userEmail = session.user.email.toLowerCase();
    const cacheKey = `pages:list:${userEmail}`;
    const cachedPages = await serverCache.getDistributed(cacheKey);
    if (cachedPages) {
      return NextResponse.json({ pages: cachedPages });
    }

    await connectToDatabase();
    const pages = await Page.find({
      userId: userEmail,
      $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }],
    })
      .select("_id userId title icon font coverImage category parentPageId isAiMeetingNote isStarred permission workspaceMeta createdAt updatedAt deletedAt")
      .sort({ updatedAt: -1 })
      .lean();

    serverCache.set(cacheKey, pages, 60); // 60s TTL

    return NextResponse.json({ pages });
  } catch (error) {
    console.error("Error fetching pages:", error);
    return NextResponse.json({ error: "Failed to fetch pages" }, { status: 500 });
  }
}

// POST /api/pages — create a new page (creation only — use PATCH /api/pages/[id] to update)
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 5_000_000) return NextResponse.json({ error: "Request too large" }, { status: 413 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { title, category, parentPageId, isAiMeetingNote, blocks, icon, font, coverImage, isStarred, permission, workspaceMeta } = body as {
      title?: unknown;
      category?: unknown;
      parentPageId?: unknown;
      isAiMeetingNote?: unknown;
      blocks?: unknown;
      icon?: unknown;
      font?: unknown;
      coverImage?: unknown;
      isStarred?: unknown;
      permission?: unknown;
      workspaceMeta?: unknown;
    };
    const userEmail = session.user.email.toLowerCase();
    const pageTitle = typeof title === "string" && title.trim() ? title.trim() : "Untitled";
    const pageCategory = category === "Private" || category === "Shared" || category === "Meetings" ? category : "Private";
    const parentId = typeof parentPageId === "string" && parentPageId.trim() ? parentPageId.trim() : null;

    if (parentId && !mongoose.Types.ObjectId.isValid(parentId)) {
      return NextResponse.json({ error: "Invalid parentPageId" }, { status: 400 });
    }
    if (blocks !== undefined && !Array.isArray(blocks)) {
      return NextResponse.json({ error: "Blocks must be an array" }, { status: 400 });
    }
    if (Array.isArray(blocks) && blocks.length > 2_000) {
      return NextResponse.json({ error: "Too many blocks" }, { status: 413 });
    }
    if (workspaceMeta !== undefined && (!workspaceMeta || typeof workspaceMeta !== "object" || Array.isArray(workspaceMeta))) {
      return NextResponse.json({ error: "workspaceMeta must be an object" }, { status: 400 });
    }

    const pageBlocks: Array<{
      id: string;
      type: string;
      properties: Record<string, unknown>;
      content?: string[];
      parent?: string;
    }> = [];
    for (let index = 0; index < (blocks ?? []).length; index++) {
      const block = (blocks ?? [])[index];
      if (!block || typeof block !== "object" || Array.isArray(block)) {
        return NextResponse.json({ error: `Invalid block at index ${index}` }, { status: 400 });
      }
      const candidate = block as Record<string, unknown>;
      const properties = candidate.properties;
      if (!properties || typeof properties !== "object" || Array.isArray(properties)) {
        return NextResponse.json({ error: `Invalid block properties at index ${index}` }, { status: 400 });
      }
      pageBlocks.push({
        id: typeof candidate.id === "string" && candidate.id.trim() ? candidate.id : crypto.randomUUID(),
        type: typeof candidate.type === "string" && candidate.type.trim() ? candidate.type : "paragraph",
        properties: properties as Record<string, unknown>,
        ...(Array.isArray(candidate.content) ? { content: candidate.content.filter((item): item is string => typeof item === "string") } : {}),
        ...(typeof candidate.parent === "string" ? { parent: candidate.parent } : {}),
      });
    }

    await connectToDatabase();
    await removeLegacyTitleIndex();

    if (parentId) {
      const parentExists = await Page.findOne({ _id: parentId, userId: userEmail })
        .select("_id")
        .lean();
      if (!parentExists) {
        return NextResponse.json({ error: "Parent page not found" }, { status: 404 });
      }
    }

    // Resolve materialized ancestor path in a single DB read
    const ancestors = await resolveAncestors(parentId);

    const page = await Page.create({
      userId: userEmail,
      title: pageTitle,
      icon: typeof icon === "string" && icon.trim() ? icon : "📄",
      font: font === "serif" || font === "mono" || font === "readable" ? font : "sans",
      coverImage: typeof coverImage === "string" ? coverImage : "",
      category: pageCategory,
      parentPageId: parentId,
      ancestors,
      isAiMeetingNote: !!isAiMeetingNote,
      isStarred: Boolean(isStarred),
      permission: permission === "Workspace" || permission === "Public" ? permission : "Private",
      ...(workspaceMeta ? { workspaceMeta } : {}),
      blocks: pageBlocks,
    });

    // Asynchronous, resilient background indexing to RAG microservice
    ragQueue.enqueueIndex({
      workspaceId: userEmail,
      pageId: page._id.toString(),
      title: page.title,
      blocks: pageBlocks.map((b) => ({
        id: b.id,
        type: b.type,
        text: typeof b.properties?.text === "string" ? b.properties.text : "",
      })),
    });

    // Invalidate cached workspace pages and AI responses
    serverCache.invalidate(`pages:list:${userEmail}`);
    serverCache.invalidate(`pages:trash:${userEmail}`);
    serverCache.invalidatePrefix(`pages:workspace:${userEmail}`);
    serverCache.invalidatePrefix(`ai:res:${userEmail}`);

    return NextResponse.json({ page: page.toObject() }, { status: 201 });
  } catch (error) {
    const err = error as Error & { code?: number; errors?: Record<string, unknown> };
    console.error("Error creating page:", err.message, err.errors ?? "");
    const detail = process.env.NODE_ENV !== "production" ? err.message : "Database operation failed. Check the server logs.";
    const status = err.name === "ValidationError" ? 400 : 500;
    return NextResponse.json({ error: "Failed to create page", detail }, { status });
  }
}

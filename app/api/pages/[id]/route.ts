import { hasVerifiedEmail } from "@/lib/verified-email";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import Page, { resolveAncestors } from "@/lib/models/page";
import User from "@/lib/models/user";
import { checkPageAccess, invalidateSharedPageCaches } from "@/lib/page-access";
import {
  normalizeBlockTree,
  sanitizeBlockProperties,
  sanitizePageIcon,
  validateBlocksPayloadSize,
} from "@/lib/page-schema-utils";
import { serverCache } from "@/lib/cache";
import { ragQueue } from "@/lib/rag-queue";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const VALID_CATEGORIES = new Set(["Private", "Shared", "Meetings"]);
const VALID_PERMISSIONS = new Set(["Private", "Workspace", "Public"]);
const VALID_FONTS = new Set(["sans", "serif", "mono", "readable"]);

// GET /api/pages/[id] — fetch a single page by its MongoDB _id
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const userEmail = session.user.email.toLowerCase();

    await connectToDatabase();
    const access = await checkPageAccess(id, userEmail, "view");
    if (!access.allowed || !access.page || (session.agent && !access.isOwner)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const ownerEmail = access.page.userId.toLowerCase();
    const cacheKey = `page:doc:${id}:${ownerEmail}`;
    const cachedPage = await serverCache.getDistributed(cacheKey);
    if (cachedPage) {
      return NextResponse.json({ page: cachedPage, accessRole: access.role });
    }

    const page = await Page.findOne({
      _id: id,
      $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }],
    }).lean();

    if (!page) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    serverCache.set(cacheKey, page, 120); // 2 minutes TTL

    return NextResponse.json({ page, accessRole: access.role });
  } catch (error) {
    console.error("Error fetching page:", error);
    return NextResponse.json({ error: "Failed to fetch page" }, { status: 500 });
  }
}

// PATCH /api/pages/[id] — update title, blocks, category, or icon
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 5_000_000) return NextResponse.json({ error: "Request too large" }, { status: 413 });
    const userEmail = session.user.email.toLowerCase();
    const body = await request.json().catch(() => null);
    if (session.agent && body && Object.keys(body).some(key => !["title", "blocks"].includes(key))) {
      return NextResponse.json({ error: "Unsupported agent fields" }, { status: 403 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    await connectToDatabase();
    const access = await checkPageAccess(id, userEmail, "edit");
    if (!access.allowed || !access.page || (session.agent && !access.isOwner)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const ownerEmail = access.page.userId.toLowerCase();
    const {
      title,
      blocks,
      category,
      icon,
      font,
      coverImage,
      parentPageId,
      isStarred,
      permission,
      workspaceMeta,
      expectedVersion,
    } = body as Record<string, unknown>;

    // Build update payload from only the allowed & validated fields
    const $set: Record<string, unknown> = {};
    const $inc: Record<string, number> = {};
    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return NextResponse.json({ error: "Page title cannot be empty" }, { status: 400 });
      }
      $set.title = title.trim().slice(0, 300);
    }
    if (blocks !== undefined) {
      if (!Array.isArray(blocks)) {
        return NextResponse.json({ error: "Blocks must be an array" }, { status: 400 });
      }
      if (blocks.length > 2_000) return NextResponse.json({ error: "Too many blocks" }, { status: 413 });
      let invalidBlock = false;
      const normalizedBlocks = blocks.map((block, index) => {
        if (!block || typeof block !== "object" || Array.isArray(block)) {
          invalidBlock = true;
          return { id: `invalid-${index}`, type: "paragraph", properties: {} };
        }
        const candidate = block as Record<string, unknown>;
        const properties = candidate.properties;
        if (!properties || typeof properties !== "object" || Array.isArray(properties)) {
          invalidBlock = true;
          return { id: `invalid-${index}`, type: "paragraph", properties: {} };
        }
        const blockType =
          typeof candidate.type === "string" && candidate.type.trim()
            ? candidate.type.trim().slice(0, 64)
            : "paragraph";
        return {
          id: typeof candidate.id === "string" && candidate.id.trim() ? candidate.id.slice(0, 128) : crypto.randomUUID(),
          type: blockType,
          properties: sanitizeBlockProperties(properties as Record<string, unknown>, blockType),
          ...(Array.isArray(candidate.content)
            ? { content: candidate.content.filter((item): item is string => typeof item === "string").slice(0, 500) }
            : {}),
          ...(typeof candidate.parent === "string" ? { parent: candidate.parent.slice(0, 128) } : {}),
        };
      });
      if (invalidBlock) {
        return NextResponse.json({ error: "Invalid block data" }, { status: 400 });
      }
      const treeBlocks = normalizeBlockTree(normalizedBlocks);
      if (!validateBlocksPayloadSize(treeBlocks).ok) {
        return NextResponse.json({ error: "Page content exceeds safe 12 MB document limit" }, { status: 413 });
      }
      $set.blocks = treeBlocks;
      $inc.version = 1;
    }
    if (category !== undefined) {
      if (typeof category !== "string" || !VALID_CATEGORIES.has(category)) {
        return NextResponse.json({ error: "Invalid category" }, { status: 400 });
      }
      $set.category = category;
    }
    if (icon !== undefined) {
      const safeIcon = sanitizePageIcon(icon);
      if (!safeIcon) {
        return NextResponse.json(
          { error: "Invalid page icon format or size (max 256 KB raster image)" },
          { status: 400 }
        );
      }
      $set.icon = safeIcon;
    }
    if (font !== undefined) {
      if (typeof font !== "string" || !VALID_FONTS.has(font)) {
        return NextResponse.json({ error: "Invalid font" }, { status: 400 });
      }
      $set.font = font;
    }
    if (coverImage !== undefined && typeof coverImage === "string") {
      $set.coverImage = coverImage.slice(0, 2048);
    }
    if (isStarred !== undefined) {
      if (!access.isOwner) {
        return NextResponse.json({ error: "Only the owner can star/unstar this page" }, { status: 403 });
      }
      $set.isStarred = Boolean(isStarred);
    }
    if (permission !== undefined) {
      if (!access.isOwner) {
        return NextResponse.json({ error: "Only the owner can change page permissions" }, { status: 403 });
      }
      if (typeof permission !== "string" || !VALID_PERMISSIONS.has(permission)) {
        return NextResponse.json({ error: "Invalid permission" }, { status: 400 });
      }
      if ((permission !== "Private" && permission !== access.page.permission) && !(await hasVerifiedEmail(userEmail))) {
        return NextResponse.json({ error: "verification_required" }, { status: 403 });
      }
      $set.permission = permission;
    }
    if (workspaceMeta !== undefined) {
      if (!workspaceMeta || typeof workspaceMeta !== "object" || Array.isArray(workspaceMeta)) {
        return NextResponse.json({ error: "workspaceMeta must be an object" }, { status: 400 });
      }
      $set.workspaceMeta = workspaceMeta;
    }
    if (parentPageId !== undefined) {
      if (!access.isOwner) {
        return NextResponse.json({ error: "Only the owner can move this page" }, { status: 403 });
      }
      if (parentPageId === id) {
        return NextResponse.json({ error: "A page cannot be its own parent" }, { status: 400 });
      }
      if (parentPageId !== null && (typeof parentPageId !== "string" || !mongoose.Types.ObjectId.isValid(parentPageId))) {
        return NextResponse.json({ error: "Invalid parentPageId" }, { status: 400 });
      }
      $set.parentPageId = parentPageId || null;
    }

    if (Object.keys($set).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    // Circular Reference Validation (O(1) via materialized ancestors)
    if ($set.parentPageId && typeof $set.parentPageId === "string") {
      const proposedParent = (await Page.findOne({
        _id: $set.parentPageId,
        userId: ownerEmail,
        $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }],
      })
        .select("_id ancestors")
        .lean()) as { _id: mongoose.Types.ObjectId; ancestors?: string[] } | null;

      if (!proposedParent) {
        return NextResponse.json({ error: "Parent page not found" }, { status: 400 });
      }
      if (Array.isArray(proposedParent.ancestors) && proposedParent.ancestors.includes(id)) {
        return NextResponse.json({ error: "Circular parent reference detected" }, { status: 400 });
      }
    }

    // If the parent is being changed, recompute ancestors for this page and
    // cascade the update to every descendant in a single bulkWrite.
    if ($set.parentPageId !== undefined) {
      const newParentId = $set.parentPageId as string | null;
      const newAncestors = await resolveAncestors(newParentId);
      $set.ancestors = newAncestors;

      const descendants = (await Page.find({ ancestors: id, userId: ownerEmail })
        .select("_id ancestors parentPageId")
        .lean()) as { _id: mongoose.Types.ObjectId; ancestors: string[]; parentPageId?: string | null }[];

      if (descendants.length > 0) {
        const ops = descendants.map((d) => {
          const cutAt = d.ancestors.indexOf(id);
          const suffix = cutAt >= 0 ? d.ancestors.slice(cutAt + 1) : [];
          return {
            updateOne: {
              filter: { _id: d._id },
              update: { $set: { ancestors: [...newAncestors, id, ...suffix] } },
            },
          };
        });
        await Page.bulkWrite(ops);
        for (const d of descendants) {
          serverCache.invalidate(`page:doc:${d._id.toString()}:${ownerEmail}`);
        }
      }
    }

    // Lazily backfill ownerUserId (ObjectId ref) on legacy pages that only have email userId.
    if (!(access.page as { ownerUserId?: unknown }).ownerUserId) {
      const ownerDoc = (await User.findOne({ email: ownerEmail }).select("_id").lean()) as { _id: mongoose.Types.ObjectId } | null;
      if (ownerDoc?._id) {
        $set.ownerUserId = ownerDoc._id;
      }
    }

    const updateFilter: Record<string, unknown> = {
      _id: id,
      userId: ownerEmail,
      $and: [{ $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }] }],
    };

    const enforceVersion =
      $set.blocks !== undefined &&
      typeof expectedVersion === "number" &&
      Number.isInteger(expectedVersion) &&
      expectedVersion >= 1;

    if (enforceVersion) {
      (updateFilter.$and as Record<string, unknown>[]).push(
        expectedVersion === 1
          ? { $or: [{ version: 1 }, { version: { $exists: false } }] }
          : { version: expectedVersion }
      );
    }

    const updateDoc: Record<string, unknown> = { $set };
    if (Object.keys($inc).length > 0) updateDoc.$inc = $inc;

    const page = await Page.findOneAndUpdate(
      updateFilter,
      updateDoc,
      { returnDocument: "after", lean: true, runValidators: true }
    );

    if (!page) {
      if (enforceVersion) {
        const latest = (await Page.findOne({
          _id: id,
          userId: ownerEmail,
          $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }],
        }).lean()) as { version?: number } | null;
        if (latest) {
          return NextResponse.json(
            {
              error: "This page was updated in another tab or session. Reload to avoid overwriting newer changes.",
              code: "VERSION_CONFLICT",
              currentVersion: latest.version ?? 1,
              serverPage: latest,
            },
            { status: 409 }
          );
        }
      }
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    // Debounced, asynchronous background indexing to RAG microservice
    if ($set.title !== undefined || $set.blocks !== undefined) {
      ragQueue.enqueueIndex({
        workspaceId: ownerEmail,
        pageId: id,
        title: page.title || "Untitled",
        blocks: (page.blocks || []).map((b: { id: string; type: string; properties?: { text?: string } }) => ({
          id: b.id,
          type: b.type,
          text: b.properties?.text || "",
        })),
      });
    }

    // Invalidate cached document, list, and AI responses
    serverCache.invalidate(`page:doc:${id}:${ownerEmail}`);
    serverCache.invalidate(`pages:list:${ownerEmail}`);
    serverCache.invalidate(`pages:trash:${ownerEmail}`);
    serverCache.invalidatePrefix(`pages:workspace:${ownerEmail}`);
    serverCache.invalidatePrefix(`ai:res:${ownerEmail}`);
    void invalidateSharedPageCaches(id);

    return NextResponse.json({ page });
  } catch (error) {
    console.error("Error updating page:", error);
    return NextResponse.json({ error: "Failed to update page" }, { status: 500 });
  }
}

/**
 * Fetch all descendant page IDs using the materialized `ancestors` index.
 */
async function getDescendantPageIds(pageId: string, userId: string): Promise<string[]> {
  const descendants = (await Page.find({ ancestors: pageId, userId })
    .select("_id")
    .lean()) as { _id: mongoose.Types.ObjectId }[];
  return descendants.map((d) => d._id.toString());
}

// DELETE /api/pages/[id] — move a page and all its sub-tree child pages to Trash, or permanently delete them.
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const userEmail = session.user.email.toLowerCase();
    const isPermanent = new URL(request.url).searchParams.get("permanent") === "true";
    await connectToDatabase();

    const descendantIds = await getDescendantPageIds(id, userEmail);
    const targetIds = [id, ...descendantIds];

    if (isPermanent) {
      const result = await Page.deleteMany({ _id: { $in: targetIds }, userId: userEmail });
      if (result.deletedCount === 0) return NextResponse.json({ error: "Page not found" }, { status: 404 });

      // Clear dangling `subPageId` links in surviving parent pages after permanent deletion.
      const affectedParents = (await Page.find({
        userId: userEmail,
        "blocks.properties.subPageId": { $in: targetIds },
      })
        .select("_id")
        .lean()) as { _id: mongoose.Types.ObjectId }[];

      if (affectedParents.length > 0) {
        await Page.updateMany(
          { userId: userEmail, "blocks.properties.subPageId": { $in: targetIds } },
          { $set: { "blocks.$[elem].properties.subPageId": "" } },
          { arrayFilters: [{ "elem.properties.subPageId": { $in: targetIds } }] }
        );
        for (const p of affectedParents) {
          serverCache.invalidate(`page:doc:${p._id.toString()}:${userEmail}`);
        }
      }
    } else {
      const now = new Date();
      const result = await Page.updateMany(
        { _id: { $in: targetIds }, userId: userEmail },
        { $set: { deletedAt: now } }
      );
      if (result.matchedCount === 0) return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    // Clean up deleted chunks in RAG microservice via background queue
    ragQueue.enqueueDelete(
      targetIds.map((deletedId) => ({
        workspaceId: userEmail,
        pageId: deletedId,
      }))
    );

    // Invalidate cached documents, list, and AI responses
    for (const tid of targetIds) {
      serverCache.invalidate(`page:doc:${tid}:${userEmail}`);
    }
    serverCache.invalidate(`pages:list:${userEmail}`);
    serverCache.invalidate(`pages:trash:${userEmail}`);
    serverCache.invalidatePrefix(`pages:workspace:${userEmail}`);
    serverCache.invalidatePrefix(`ai:res:${userEmail}`);
    void invalidateSharedPageCaches(targetIds);

    return NextResponse.json({ success: true, permanent: isPermanent, deletedCount: targetIds.length });
  } catch (error) {
    console.error("Error deleting page:", error);
    return NextResponse.json({ error: "Failed to delete page" }, { status: 500 });
  }
}

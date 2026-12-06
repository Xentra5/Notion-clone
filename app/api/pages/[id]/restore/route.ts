import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import Page from "@/lib/models/page";
import { serverCache } from "@/lib/cache";
import { ragQueue } from "@/lib/rag-queue";
import { invalidateSharedPageCaches } from "@/lib/page-access";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const userEmail = session.user.email.toLowerCase();
    await connectToDatabase();

    const page = await Page.findOne({ _id: id, userId: userEmail });
    if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });

    // 1. Verify parent status: if parent was trashed or doesn't exist, promote to root
    //    to prevent orphaned, unreachable nodes in the sidebar tree.
    let newParentPageId = page.parentPageId;
    let newAncestors = page.ancestors || [];
    let parentChanged = false;
    if (page.parentPageId) {
      const parent = await Page.findOne({ _id: page.parentPageId, userId: userEmail }).lean();
      if (!parent || parent.deletedAt) {
        newParentPageId = null;
        newAncestors = [];
        parentChanged = true;
      }
    }

    // 2. Restore this page
    page.deletedAt = null;
    page.parentPageId = newParentPageId;
    page.ancestors = newAncestors;
    await page.save();

    // 3. Cascade restore any descendant pages that were trashed with this parent
    const descendantPages = await Page.find({
      ancestors: id,
      userId: userEmail,
      deletedAt: { $ne: null },
    });

    if (descendantPages.length > 0) {
      if (parentChanged) {
        const ops = descendantPages.map((d) => {
          const cutAt = (d.ancestors || []).indexOf(id);
          const suffix = cutAt >= 0 ? (d.ancestors || []).slice(cutAt + 1) : [];
          return {
            updateOne: {
              filter: { _id: d._id, userId: userEmail },
              update: { $set: { deletedAt: null, ancestors: [id, ...suffix] } },
            },
          };
        });
        await Page.bulkWrite(ops);
      } else {
        await Page.updateMany(
          { _id: { $in: descendantPages.map((d) => d._id) }, userId: userEmail },
          { $set: { deletedAt: null } }
        );
      }
    }

    const allRestoredPages = [page, ...descendantPages];

    // 4. Re-index all restored pages into the RAG vector store
    for (const p of allRestoredPages) {
      ragQueue.enqueueIndex({
        workspaceId: userEmail,
        pageId: p._id.toString(),
        title: p.title || "Untitled",
        blocks: (p.blocks || []).map((b: { id: string; type: string; properties?: { text?: string } }) => ({
          id: b.id,
          type: b.type,
          text: b.properties?.text || "",
        })),
      });
    }

    // 5. Invalidate cached documents, lists, and AI responses
    for (const p of allRestoredPages) {
      serverCache.invalidate(`page:doc:${p._id.toString()}:${userEmail}`);
    }
    serverCache.invalidate(`pages:list:${userEmail}`);
    serverCache.invalidate(`pages:trash:${userEmail}`);
    serverCache.invalidatePrefix(`pages:workspace:${userEmail}`);
    serverCache.invalidatePrefix(`ai:res:${userEmail}`);
    void invalidateSharedPageCaches(allRestoredPages.map((p) => p._id.toString()));

    return NextResponse.json({ page, restoredCount: allRestoredPages.length });
  } catch (error) {
    console.error("Error restoring page:", error);
    return NextResponse.json({ error: "Failed to restore page" }, { status: 500 });
  }
}
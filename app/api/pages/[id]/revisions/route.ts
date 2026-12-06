import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import Revision from "@/lib/models/revision";
import Page from "@/lib/models/page";
import { checkPageAccess, invalidateSharedPageCaches } from "@/lib/page-access";
import { serverCache } from "@/lib/cache";
import { ragQueue } from "@/lib/rag-queue";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: pageId } = await params;
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!mongoose.Types.ObjectId.isValid(pageId)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    await connectToDatabase();
    const access = await checkPageAccess(pageId, session.user.email, "view");
    if (!access.allowed) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const revisions = await Revision.find({ pageId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    return NextResponse.json({ revisions });
  } catch (error) {
    console.error("Fetch revisions error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: pageId } = await params;
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!mongoose.Types.ObjectId.isValid(pageId)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    const { action, revisionId } = (body && typeof body === "object" ? body : {}) as {
      action?: string;
      revisionId?: string;
    };

    await connectToDatabase();
    const access = await checkPageAccess(pageId, session.user.email, "edit");
    if (!access.allowed || !access.page) {
      return NextResponse.json({ error: "Page not found or access denied" }, { status: 404 });
    }

    const ownerEmail = access.page.userId.toLowerCase();

    if (action === "createSnapshot") {
      const page = await Page.findById(pageId).select("title blocks").lean();
      if (!page) {
        return NextResponse.json({ error: "Page not found" }, { status: 404 });
      }

      const revision = await Revision.create({
        pageId,
        title: page.title,
        blocks: page.blocks,
        createdBy: session.user.email.toLowerCase(),
      });

      return NextResponse.json({ success: true, revision });
    }

    if (action === "restoreSnapshot" && typeof revisionId === "string") {
      if (!mongoose.Types.ObjectId.isValid(revisionId)) {
        return NextResponse.json({ error: "Revision not found" }, { status: 404 });
      }

      const revision = await Revision.findOne({ _id: revisionId, pageId }).lean();
      if (!revision) {
        return NextResponse.json({ error: "Revision not found" }, { status: 404 });
      }

      const updatedPage = await Page.findByIdAndUpdate(
        pageId,
        {
          title: revision.title,
          blocks: revision.blocks,
        },
        { returnDocument: "after", lean: true }
      );

      if (updatedPage) {
        serverCache.invalidate(`page:doc:${pageId}:${ownerEmail}`);
        serverCache.invalidate(`page:doc:${pageId}:${session.user.email.toLowerCase()}`);
        serverCache.invalidate(`pages:list:${ownerEmail}`);
        serverCache.invalidatePrefix(`pages:workspace:${ownerEmail}`);
        serverCache.invalidatePrefix(`ai:res:${ownerEmail}`);
        void invalidateSharedPageCaches(pageId);

        ragQueue.enqueueIndex({
          workspaceId: ownerEmail,
          pageId,
          title: updatedPage.title || "Untitled",
          blocks: (updatedPage.blocks || []).map(
            (b: { id: string; type: string; properties?: { text?: string } }) => ({
              id: b.id,
              type: b.type,
              text: b.properties?.text || "",
            })
          ),
        });
      }

      return NextResponse.json({ success: true, page: updatedPage });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Revision action error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

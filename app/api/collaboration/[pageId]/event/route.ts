import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import { checkPageAccess } from "@/lib/page-access";
import { collaborationHub } from "@/lib/collaboration/hub";

interface RouteParams {
  params: Promise<{ pageId: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { pageId } = await params;
    if (!pageId || !mongoose.Types.ObjectId.isValid(pageId)) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { action, x, y, blockId, title, connectionId } = body as {
      action?: unknown;
      x?: unknown;
      y?: unknown;
      blockId?: unknown;
      title?: unknown;
      connectionId?: unknown;
    };

    await connectToDatabase();
    const requiredRole = action === "page-updated" ? "edit" : "view";
    const access = await checkPageAccess(pageId, session.user.email, requiredRole);
    if (!access.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const userEmail = session.user.email.toLowerCase();

    if (action === "cursor") {
      const payload = {
        x: typeof x === "number" ? x : undefined,
        y: typeof y === "number" ? y : undefined,
        blockId: typeof blockId === "string" ? blockId.slice(0, 128) : undefined,
      };
      // Only allow updating a specific connectionId if it is owned by the authenticated user
      if (typeof connectionId === "string" && connectionId.startsWith(`${userEmail}-`)) {
        collaborationHub.updatePresence(pageId, connectionId, payload);
      } else {
        collaborationHub.updatePresenceByEmail(pageId, userEmail, payload);
      }
      return NextResponse.json({ success: true });
    }

    if (action === "page-updated") {
      collaborationHub.notifyPageUpdated(
        pageId,
        userEmail,
        typeof title === "string" ? title.slice(0, 200) : undefined
      );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Collaboration event error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import Comment from "@/lib/models/comment";
import { checkPageAccess } from "@/lib/page-access";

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

    const comments = await Comment.find({ pageId }).sort({ createdAt: 1 }).lean();
    return NextResponse.json({ comments });
  } catch (error) {
    console.error("Fetch comments error:", error);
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
    const { blockId, content } = (body && typeof body === "object" ? body : {}) as {
      blockId?: unknown;
      content?: unknown;
    };
    if (typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "Comment content cannot be empty" }, { status: 400 });
    }
    if (content.length > 4000) {
      return NextResponse.json({ error: "Comment too long (max 4000 characters)" }, { status: 400 });
    }

    await connectToDatabase();
    const access = await checkPageAccess(pageId, session.user.email, "comment");
    if (!access.allowed) {
      return NextResponse.json({ error: "Page not found or access denied" }, { status: 404 });
    }

    const newComment = await Comment.create({
      pageId,
      blockId: typeof blockId === "string" ? blockId.slice(0, 128) : "",
      userId: session.user.id || session.user.email.toLowerCase(),
      userName: session.user.name || session.user.email.split("@")[0],
      content: content.trim(),
    });

    return NextResponse.json({ comment: newComment });
  } catch (error) {
    console.error("Create comment error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

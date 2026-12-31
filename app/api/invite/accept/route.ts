import { hasVerifiedEmail } from "@/lib/verified-email";
/**
 * app/api/invite/accept/route.ts
 *
 * POST /api/invite/accept { token }
 *   Authenticated endpoint that validates the invite token, verifies the logged-in
 *   user's email matches `invitedEmail`, marks the collaboration as "accepted",
 *   and notifies the page owner.
 *
 * GET /api/invite/accept?token=<token>
 *   Non-mutating redirect to /invite/accept?token=<token> so email link scanners
 *   and browser prefetches cannot accidentally accept an invitation.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import Collaboration from "@/lib/models/collaboration";
import Notification from "@/lib/models/notification";
import { serverCache } from "@/lib/cache";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  const baseUrl = (
    process.env.NEXTAUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  if (!token) {
    return NextResponse.redirect(`${baseUrl}/invite/accept?error=missing_token`);
  }

  return NextResponse.redirect(
    `${baseUrl}/invite/accept?token=${encodeURIComponent(token)}`
  );
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const token = typeof body?.token === "string" ? body.token.trim() : "";

    if (!token) {
      return NextResponse.json({ error: "missing_token" }, { status: 400 });
    }

    await connectToDatabase();

    const collaboration = (await Collaboration.findOne({ token }).lean()) as {
      _id: string;
      pageId: string;
      pageTitle: string;
      inviterEmail: string;
      inviterName: string;
      invitedEmail: string;
      role: string;
      status: string;
    } | null;

    if (!collaboration) {
      return NextResponse.json({ error: "invalid_token" }, { status: 404 });
    }

    const userEmail = session.user.email.trim().toLowerCase();
    if (collaboration.invitedEmail.trim().toLowerCase() !== userEmail) {
      return NextResponse.json(
        { error: "email_mismatch", message: "This invitation was sent to a different email address." },
        { status: 403 }
      );
    }

    if (!(await hasVerifiedEmail(userEmail))) {
      return NextResponse.json({ error: "verification_required" }, { status: 403 });
    }
    if (collaboration.status === "accepted") {
      return NextResponse.json({
        status: "already_accepted",
        pageId: collaboration.pageId,
        pageTitle: collaboration.pageTitle,
      });
    }

    // Mark as accepted and clear the token so it can't be replayed
    const accepted = await Collaboration.updateOne({ _id: collaboration._id, token, status: "pending" }, {
      $set: { status: "accepted", acceptedAt: new Date(), token: null },
    });

    if (!accepted.modifiedCount) return NextResponse.json({ error: "invalid_token" }, { status: 409 });
    serverCache.invalidate(`pages:shared:${userEmail}`);

    await Notification.create({
      recipientEmail: collaboration.inviterEmail.toLowerCase(),
      actorName: userEmail,
      actorEmail: userEmail,
      type: "invite_accepted",
      title: "Invitation accepted",
      message: `${userEmail} accepted your invite to "${collaboration.pageTitle}"`,
      pageId: collaboration.pageId,
      pageTitle: collaboration.pageTitle,
    });

    return NextResponse.json({
      status: "accepted",
      pageId: collaboration.pageId,
      pageTitle: collaboration.pageTitle,
    });
  } catch (error) {
    console.error("Error accepting invite:", error);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}

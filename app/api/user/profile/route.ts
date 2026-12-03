import { NextRequest, NextResponse } from "next/server";
import bcryptjs from "bcryptjs";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/lib/models/user";
import { checkRateLimit } from "@/lib/ratelimit";

/**
 * Allowlist of preference keys the user is permitted to set.
 * SECURITY: Merging body.preferences directly without a filter allows a user
 * to inject arbitrary keys into their MongoDB document (prototype pollution risk).
 */
const ALLOWED_PREFERENCE_KEYS = new Set([
  "theme", "language", "fontSize", "fontFamily",
  "defaultView", "sidebarCollapsed", "showPageIcons",
  "notificationsEnabled", "emailNotifications", "soundEnabled",
  "calendarStartDay", "dateFormat", "timeFormat",
]);

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await connectToDatabase();
    const user = await User.findOne({ email: session.user.email.toLowerCase() })
      .select("name email plan connections preferences createdAt")
      .lean();
    return NextResponse.json({ user });
  } catch (error) {
    console.error("Profile GET error:", error);
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Rate limit — 5 profile updates per minute
    const rl = await checkRateLimit(request, "profile_patch", { limit: 5, windowMs: 60_000 });
    if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    await connectToDatabase();
    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    if (body.newPassword !== undefined) {
      if (typeof body.newPassword !== "string" || body.newPassword.length < 8 || body.newPassword.length > 128) {
        return NextResponse.json({ error: "New password must be between 8 and 128 characters" }, { status: 400 });
      }
      if (!user.password) {
        return NextResponse.json({ error: "Password login is not enabled for this OAuth account" }, { status: 400 });
      }
      if (
        typeof body.currentPassword !== "string" ||
        !(await bcryptjs.compare(body.currentPassword, user.password))
      ) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
      }
      user.password = await bcryptjs.hash(body.newPassword, 12);
    }
    if (typeof body.name === "string") {
      const cleanName = body.name.trim().slice(0, 60);
      if (!cleanName) return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
      user.name = cleanName;
    }
    if (body.connections && typeof body.connections === "object") {
      user.connections = {
        google: Boolean(body.connections.google),
        outlook: Boolean(body.connections.outlook),
      };
    }
    if (body.preferences && typeof body.preferences === "object" && !Array.isArray(body.preferences)) {
      // SECURITY: Only allow known preference keys with primitive values
      const safePrefs: Record<string, string | number | boolean> = {};
      for (const [key, value] of Object.entries(body.preferences as Record<string, unknown>)) {
        if (
          ALLOWED_PREFERENCE_KEYS.has(key) &&
          (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
        ) {
          safePrefs[key] = typeof value === "string" ? value.slice(0, 100) : value;
        }
      }
      user.preferences = {
        ...(user.preferences || {}),
        ...safePrefs,
      };
    }
    await user.save();
    return NextResponse.json({
      user: {
        name: user.name,
        email: user.email,
        plan: user.plan,
        connections: user.connections,
        preferences: user.preferences,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Profile PATCH error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
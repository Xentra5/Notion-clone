import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import AgentSettings from "@/lib/models/agent-settings";

const DEFAULTS = { allowPageChanges: false, allowCalendarChanges: false, allowEventDeletion: false, allowMemoryWrites: false };

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectToDatabase();
  const settings = await AgentSettings.findOne({ userId: session.user.email.toLowerCase() }).lean();
  return NextResponse.json({ settings: { ...DEFAULTS, ...settings } });
}

export async function PUT(request: NextRequest) {
  const session = await getSession(request);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid settings" }, { status: 400 });
  const settings = Object.fromEntries(Object.keys(DEFAULTS).map((key) => [key, typeof body[key] === "boolean" ? body[key] : false]));
  await connectToDatabase();
  const saved = await AgentSettings.findOneAndUpdate(
    { userId: session.user.email.toLowerCase() },
    { $set: settings, $setOnInsert: { userId: session.user.email.toLowerCase() } },
    { upsert: true, new: true, runValidators: true }
  ).lean();
  return NextResponse.json({ settings: { ...DEFAULTS, ...saved } });
}

import { createHmac, randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import { checkKeyLimit } from "@/lib/ratelimit";
import { sendVerificationCode } from "@/lib/email";
import User from "@/lib/models/user";

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  const email = session?.user.email;
  if (!email) return new NextResponse(null, { status: 401 });
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
    return new NextResponse(null, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body.code !== "string") return new NextResponse(null, { status: 400 });
  const sending = body.code === "";
  const key = createHmac("sha256", secret).update("verify:" + email).digest("hex");
  const limit = await checkKeyLimit((sending ? "send:" : "verify:") + key, {
    limit: sending ? 3 : 6, windowMs: 600_000,
  });
  if (!limit.success) return new NextResponse(null, { status: 429 });
  const code = sending ? randomInt(100000, 1000000).toString() : body.code;
  const verificationDigest = createHmac("sha256", key).update(code).digest("hex");
  await connectToDatabase();
  if (sending) {
    const issued = await User.updateOne(
      { email, emailVerifiedAt: null },
      { $set: { verificationDigest, verificationExpires: new Date(Date.now() + 600_000) } }
    );
    if (!issued.matchedCount) return NextResponse.json({ verified: true });
    try {
      await sendVerificationCode(email, code);
    } catch {
      return new NextResponse(null, { status: 503 });
    }
    return NextResponse.json({ verified: false });
  }
  const result = await User.updateOne(
    { email, verificationDigest, verificationExpires: { $gt: new Date() } },
    { $set: { emailVerifiedAt: new Date() }, $unset: { verificationDigest: 1, verificationExpires: 1 } }
  );
  return NextResponse.json({ verified: !!result.modifiedCount }, { status: result.modifiedCount ? 200 : 400 });
}

import crypto from "crypto";
import { readFile } from "fs/promises";
import { join } from "path";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";

const contentTypes: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif",
  ".pdf": "application/pdf",
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ filename: string }> }) {
  const session = await getSession(request);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { filename } = await params;
  if (!/^[a-f\d-]{36}\.(?:jpe?g|png|gif|webp|avif|pdf)$/i.test(filename)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const ownerKey = crypto.createHash("sha256").update(session.user.email.toLowerCase()).digest("hex");
  try {
    const bytes = await readFile(join(process.cwd(), "data", "private-uploads", ownerKey, filename));
    const ext = filename.slice(filename.lastIndexOf(".")).toLowerCase();
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentTypes[ext] || "application/octet-stream",
        "Content-Disposition": "attachment",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}

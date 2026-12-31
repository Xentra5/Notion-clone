import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir, readdir, stat, unlink } from "fs/promises";
import crypto from "crypto";
import { join, basename } from "path";
import { getSession } from "@/lib/server-session";
import { checkRateLimit } from "@/lib/ratelimit";

// ─── Security Configuration ───────────────────────────────────────────────────

/** Maximum upload size: 10 MB */
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Strict MIME-type allowlist.
 * SVG is intentionally excluded because it can contain executable script.
 */
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "application/pdf",
]);

/** Allowed file extensions (double-checked against MIME type). */
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".pdf"]);

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".pdf": "application/pdf",
};

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  switch (mimeType) {
    case "image/jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "image/png":
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case "image/gif":
      return buf.subarray(0, 4).toString("ascii") === "GIF8";
    case "image/webp":
      return (
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "image/avif": {
      const box = buf.subarray(4, 12).toString("ascii");
      return box === "ftypavif" || box === "ftypavis";
    }
    case "application/pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    default:
      return false;
  }
}

// ─── Handler ──────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // 1. Authentication — no anonymous uploads
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Rate limiting — max 20 uploads per minute per IP
    const rl = await checkRateLimit(request, "upload", { limit: 20, windowMs: 60_000 });
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a moment and try again." },
        { status: 429 }
      );
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_BYTES + 64 * 1024) {
      return NextResponse.json({ error: `File too large. Maximum size is ${formatBytes(MAX_BYTES)}.` }, { status: 413 });
    }

    // 3. Parse multipart form
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "Missing body" }, { status: 400 });
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES + 64 * 1024) {
        await reader.cancel().catch(() => {});
        return NextResponse.json({ error: "Upload too large" }, { status: 413 });
      }
      chunks.push(new Uint8Array(value));
    }
    const formData = await new Response(new Blob(chunks), {
      headers: { "Content-Type": request.headers.get("content-type") || "" },
    }).formData().catch(() => null);
    const file = formData?.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    // 4. File size limit
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: `File too large. Maximum size is ${formatBytes(MAX_BYTES)}.` },
        { status: 413 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "Empty file not allowed" }, { status: 400 });
    }

    // 5. MIME type allowlist
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error: `File type '${file.type}' is not allowed. Allowed types: images (JPEG, PNG, GIF, WebP, AVIF) and PDF.`,
        },
        { status: 415 }
      );
    }

    // 6. Extension check — prevent MIME-spoofing (e.g. a .html renamed to .jpg)
    const originalName = basename(file.name);
    const extMatch = originalName.match(/\.[^.]+$/);
    const ext = extMatch ? extMatch[0].toLowerCase() : "";
    if (!ALLOWED_EXTENSIONS.has(ext) || EXT_TO_MIME[ext] !== file.type) {
      return NextResponse.json(
        { error: `File extension '${ext}' does not match MIME type '${file.type}'.` },
        { status: 415 }
      );
    }

    // 7. Magic-byte verification & Write file
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (!matchesMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "File contents do not match the declared file type." },
        { status: 415 }
      );
    }

    const ownerKey = crypto.createHash("sha256").update(session.user.email.toLowerCase()).digest("hex");
    const uploadsDir = join(process.cwd(), "data", "private-uploads", ownerKey);
    await mkdir(uploadsDir, { recursive: true });

    // Sanitise the original name and generate a unique, safe filename
    const finalExt = originalName.match(/\.[^.]+$/)?.[0].toLowerCase() || "";
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-180);
    const filename = `${crypto.randomUUID()}${finalExt}`;
    const filepath = join(uploadsDir, filename);

    // Reserve space before measuring so concurrent writers see each other's bytes.
    await writeFile(filepath, buffer, { flag: "wx" });
    let committed = false;
    try {
      let usage = 0;
      for (const entry of await readdir(uploadsDir)) {
        const info = await stat(join(uploadsDir, entry)).catch(error => {
          if (error.code === "ENOENT") return null;
          throw error;
        });
        usage += info?.size ?? 0;
        if (usage > 100 * 1024 * 1024) {
          return NextResponse.json({ error: "100 MB storage quota exceeded" }, { status: 413 });
        }
      }
      committed = true;
    } finally {
      if (!committed) await unlink(filepath);
    }

    return NextResponse.json({
      url: `/api/uploads/${filename}`,
      fileName: safeName,
      fileSize: formatBytes(file.size),
      mimeType: file.type,
    });
  } catch (error) {
    console.error("File upload error:", error);
    return NextResponse.json({ error: "Failed to save file" }, { status: 500 });
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

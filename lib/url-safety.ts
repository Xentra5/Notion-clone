/**
 * Shared URL & HTML safety helpers for user-supplied links, media, and HTML output.
 */

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Returns a sanitized URL string if it uses `http:` or `https:` (or a safe
 * relative `/uploads/...` path when `allowRelativeUploads` is true).
 * Returns `""` for `javascript:`, `data:`, `vbscript:`, or malformed URLs.
 */
export function sanitizeSafeUrl(
  rawUrl: string | undefined | null,
  options?: { allowRelativeUploads?: boolean }
): string {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  if (options?.allowRelativeUploads && /^\/(?:uploads|api\/uploads)\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

/**
 * Validates a cover banner value: allows `http:`/`https:`, `/uploads/...`,
 * or strict base64 `data:image/...` (used for generated gradient/solid SVGs)
 * with no CSS quote/delimiter injection characters.
 */
export function sanitizeCoverUrl(rawUrl: string | undefined | null): string {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  if (/^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }

  const safeHttp = sanitizeSafeUrl(trimmed, { allowRelativeUploads: true });
  if (!safeHttp || /['"\\\n\r]/.test(safeHttp)) return "";
  return safeHttp;
}

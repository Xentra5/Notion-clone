import katex from "katex";

export type MathSegment =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "inline_math"; value: string }
  | { type: "display_math"; value: string };

export type BlockMathSegment =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "display_math"; value: string };

export interface RenderLatexResult {
  html: string;
  error: string | null;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const HTML_ENTITY_DECODE_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char);
}

export function decodeHtmlEntities(value: string): string {
  return value.replace(
    /&(?:nbsp|amp|lt|gt|quot|#39|#x27);/gi,
    (entity) => HTML_ENTITY_DECODE_MAP[entity.toLowerCase()] ?? entity
  );
}

/**
 * Strips matching outer LaTeX delimiters (`$$...$$`, `\[...\]`, `\(...\)`, `$...$`)
 * so pasted expressions work cleanly inside MathBlock.
 */
export function stripOuterMathDelimiters(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (trimmed.length >= 4 && trimmed.startsWith("$$") && trimmed.endsWith("$$")) {
    return trimmed.slice(2, -2).trim();
  }
  if (trimmed.length >= 4 && trimmed.startsWith("\\[") && trimmed.endsWith("\\]")) {
    return trimmed.slice(2, -2).trim();
  }
  if (trimmed.length >= 4 && trimmed.startsWith("\\(") && trimmed.endsWith("\\)")) {
    return trimmed.slice(2, -2).trim();
  }
  if (
    trimmed.length >= 2 &&
    trimmed.startsWith("$") &&
    trimmed.endsWith("$") &&
    !trimmed.startsWith("$$")
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Returns true if the text between two `$` characters looks like ordinary
 * prose/currency (e.g. "$5 and $10", "$1,200 to $2,500") rather than math.
 */
function isLikelyCurrencySpan(inner: string, nextChar: string): boolean {
  if (!inner) return true;
  // Closing `$` followed directly by a digit is almost always currency ("$5$10").
  if (nextChar && /\d/.test(nextChar)) return true;
  // Leading or trailing whitespace immediately inside `$ ... $` is not valid inline math.
  if (/^\s|\s$/.test(inner)) return true;
  // Explicit LaTeX command, operator, script, or brackets indicate real math.
  if (/[\\^_{}=<>±×÷∑∫∞≈≠≤≥]/.test(inner)) return false;
  // Patterns like "5 and ", "100 or ", "20,000 per month" between two `$` signs.
  if (/^\d[\d.,]*\s+[a-zA-Z]/.test(inner)) return true;
  // Pure trailing prose word(s) with no math symbols when starting with currency digits.
  if (/^\d[\d.,]*\s*$/.test(inner)) return false;
  return false;
}

/**
 * Unescapes `\$` sequences in ordinary text while preserving other backslashes.
 */
function unescapeDollar(text: string): string {
  return text.replace(/\\\$/g, "$");
}

function pushText(segments: MathSegment[], value: string) {
  if (!value) return;
  const normalized = unescapeDollar(value);
  const last = segments[segments.length - 1];
  if (last && last.type === "text") {
    last.value += normalized;
  } else {
    segments.push({ type: "text", value: normalized });
  }
}

/**
 * Splits a single line/string into plain text, inline code, inline math, and display math segments.
 * Supports: `$$...$$`, `\[...\]`, `\(...\)`, and strict `$...$`.
 * Preserves backtick code spans and escaped `\$` currency signs.
 */
export function splitMathAndCode(source: string): MathSegment[] {
  if (!source) return [];
  const segments: MathSegment[] = [];
  let i = 0;
  let textStart = 0;

  const flushText = (end: number) => {
    if (end > textStart) {
      pushText(segments, source.slice(textStart, end));
    }
  };

  while (i < source.length) {
    const ch = source[i];

    // Escaped dollar sign `\$`
    if (ch === "\\" && source[i + 1] === "$") {
      flushText(i);
      pushText(segments, "$");
      i += 2;
      textStart = i;
      continue;
    }

    // Inline code span `` `...` `` (avoid treating `$` inside code as math)
    if (ch === "`") {
      let tickCount = 1;
      while (source[i + tickCount] === "`") tickCount++;
      const fence = "`".repeat(tickCount);
      const closeIdx = source.indexOf(fence, i + tickCount);
      if (closeIdx !== -1 && !source.slice(i + tickCount, closeIdx).includes("\n")) {
        flushText(i);
        segments.push({ type: "code", value: source.slice(i, closeIdx + tickCount) });
        i = closeIdx + tickCount;
        textStart = i;
        continue;
      }
      i += tickCount;
      continue;
    }

    // Display math `$$...$$`
    if (ch === "$" && source[i + 1] === "$") {
      const closeIdx = source.indexOf("$$", i + 2);
      if (closeIdx !== -1) {
        const inner = source.slice(i + 2, closeIdx);
        if (inner.trim().length > 0) {
          flushText(i);
          segments.push({ type: "display_math", value: inner.trim() });
          i = closeIdx + 2;
          textStart = i;
          continue;
        }
      }
      i += 2;
      continue;
    }

    // Display math `\[...\]`
    if (ch === "\\" && source[i + 1] === "[") {
      const closeIdx = source.indexOf("\\]", i + 2);
      if (closeIdx !== -1) {
        const inner = source.slice(i + 2, closeIdx);
        if (inner.trim().length > 0) {
          flushText(i);
          segments.push({ type: "display_math", value: inner.trim() });
          i = closeIdx + 2;
          textStart = i;
          continue;
        }
      }
      i += 2;
      continue;
    }

    // Inline math `\(...\)`
    if (ch === "\\" && source[i + 1] === "(") {
      const closeIdx = source.indexOf("\\)", i + 2);
      if (closeIdx !== -1) {
        const inner = source.slice(i + 2, closeIdx);
        if (inner.trim().length > 0 && !inner.includes("\n")) {
          flushText(i);
          segments.push({ type: "inline_math", value: inner.trim() });
          i = closeIdx + 2;
          textStart = i;
          continue;
        }
      }
      i += 2;
      continue;
    }

    // Inline math `$...$` (strict rules to avoid matching currency like "$5 and $10")
    if (ch === "$") {
      const next = source[i + 1];
      if (next && !/\s/.test(next) && next !== "$") {
        let j = i + 1;
        let closeIdx = -1;
        while (j < source.length) {
          const cj = source[j];
          if (cj === "\n") break;
          if (cj === "\\" && j + 1 < source.length) {
            j += 2;
            continue;
          }
          if (cj === "$") {
            closeIdx = j;
            break;
          }
          j++;
        }

        if (closeIdx !== -1) {
          const inner = source.slice(i + 1, closeIdx);
          const afterClose = source[closeIdx + 1] ?? "";
          if (!isLikelyCurrencySpan(inner, afterClose) && afterClose !== "$") {
            flushText(i);
            segments.push({ type: "inline_math", value: inner });
            i = closeIdx + 1;
            textStart = i;
            continue;
          }
        }
      }
      i += 1;
      continue;
    }

    i += 1;
  }

  flushText(source.length);
  return segments;
}

/**
 * Splits a full markdown message into fenced code blocks, multiline display math
 * blocks (`$$...$$` / `\[...\]`), and normal text chunks.
 */
export function splitBlockMathAndCode(source: string): BlockMathSegment[] {
  if (!source) return [];
  const segments: BlockMathSegment[] = [];
  let i = 0;
  let textStart = 0;

  const flushText = (end: number) => {
    if (end > textStart) {
      const chunk = source.slice(textStart, end);
      if (chunk) segments.push({ type: "text", value: chunk });
    }
  };

  while (i < source.length) {
    // Fenced code block ```...```
    if (source.startsWith("```", i)) {
      const closeIdx = source.indexOf("```", i + 3);
      if (closeIdx !== -1) {
        flushText(i);
        segments.push({ type: "code", value: source.slice(i, closeIdx + 3) });
        i = closeIdx + 3;
        textStart = i;
        continue;
      }
    }

    // Escaped `\$`
    if (source[i] === "\\" && source[i + 1] === "$") {
      i += 2;
      continue;
    }

    // Multiline or standalone display math `$$...$$`
    if (source[i] === "$" && source[i + 1] === "$") {
      const closeIdx = source.indexOf("$$", i + 2);
      if (closeIdx !== -1) {
        const inner = source.slice(i + 2, closeIdx);
        const atLineStart = i === 0 || source[i - 1] === "\n" || /^[ \t]+$/.test(source.slice(source.lastIndexOf("\n", i - 1) + 1, i));
        const isMultiline = inner.includes("\n");
        if (inner.trim() && (isMultiline || atLineStart)) {
          flushText(i);
          segments.push({ type: "display_math", value: inner.trim() });
          i = closeIdx + 2;
          textStart = i;
          continue;
        }
      }
      i += 2;
      continue;
    }

    // Multiline or standalone display math `\[...\]`
    if (source[i] === "\\" && source[i + 1] === "[") {
      const closeIdx = source.indexOf("\\]", i + 2);
      if (closeIdx !== -1) {
        const inner = source.slice(i + 2, closeIdx);
        if (inner.trim()) {
          flushText(i);
          segments.push({ type: "display_math", value: inner.trim() });
          i = closeIdx + 2;
          textStart = i;
          continue;
        }
      }
      i += 2;
      continue;
    }

    i += 1;
  }

  flushText(source.length);
  return segments;
}

/**
 * Safely renders a LaTeX expression to HTML using KaTeX.
 * Always enforces `trust: false` and strips accidental outer delimiters.
 */
export function renderLatexToHtml(
  expression: string,
  options: { displayMode?: boolean; throwOnError?: boolean; decodeEntities?: boolean } = {}
): RenderLatexResult {
  const { displayMode = false, throwOnError = false, decodeEntities = false } = options;
  const prepared = stripOuterMathDelimiters(
    decodeEntities ? decodeHtmlEntities(expression) : expression
  );
  if (!prepared) {
    return { html: "", error: null };
  }

  try {
    const html = katex.renderToString(prepared, {
      displayMode,
      throwOnError,
      errorColor: "#ef4444",
      strict: false,
      trust: false,
    });
    return { html, error: null };
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : "LaTeX syntax error";
    const cleanMsg = rawMsg
      .replace(/^KaTeX parse error:\s*/i, "")
      .split(" at position")[0]
      .trim();
    return {
      html: "",
      error: cleanMsg || "LaTeX syntax error",
    };
  }
}

function applyMarkdownFormattingToEscapedText(escaped: string): string {
  return escaped
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_\n]+)__/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>")
    .replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
}

/**
 * Renders inline Markdown and LaTeX math into safe HTML for editor blocks.
 * - Handles both plain text AND already-sanitized inline HTML (`<b>`, `<span>`, `<a>`, etc.)
 * - Extracts math BEFORE HTML escaping so `<`, `>`, `&` inside LaTeX never corrupt
 * - Avoids placeholder tokens that italic/bold regexes could corrupt
 * - Preserves inline backtick code spans untouched
 */
export function renderInlineMarkupHtml(
  source: string,
  options: { isSanitizedHtml?: boolean } = {}
): string {
  if (!source) return "";
  const { isSanitizedHtml = false } = options;

  if (!isSanitizedHtml) {
    const segments = splitMathAndCode(source);
    return segments
      .map((seg) => {
        if (seg.type === "display_math" || seg.type === "inline_math") {
          const { html, error } = renderLatexToHtml(seg.value, {
            displayMode: seg.type === "display_math",
            throwOnError: false,
          });
          return html || `<span class="text-red-400 font-mono text-[0.9em]" title="${escapeHtml(error || "LaTeX error")}">${escapeHtml(seg.value)}</span>`;
        }
        if (seg.type === "code") {
          const inner = seg.value.replace(/^`+|`+$/g, "");
          return `<code class="px-1 py-0.5 rounded bg-muted font-mono text-[0.9em]">${escapeHtml(inner)}</code>`;
        }
        return applyMarkdownFormattingToEscapedText(escapeHtml(seg.value));
      })
      .join("");
  }

  // For already-sanitized HTML, preserve HTML tags and process math strictly in text nodes.
  // Track depth inside <code> tags so `$` inside code elements is never rendered as math.
  const parts = source.split(/(<[^>]+>)/g);
  let codeDepth = 0;
  return parts
    .map((part) => {
      if (!part) return "";
      if (part.startsWith("<") && part.endsWith(">")) {
        if (/^<code(?:\s|>)/i.test(part)) codeDepth++;
        else if (/^<\/code\s*>/i.test(part)) codeDepth = Math.max(0, codeDepth - 1);
        return part;
      }
      if (codeDepth > 0) return part;

      const segments = splitMathAndCode(part);
      return segments
        .map((seg) => {
          if (seg.type === "display_math" || seg.type === "inline_math") {
            const { html, error } = renderLatexToHtml(seg.value, {
              displayMode: seg.type === "display_math",
              throwOnError: false,
              decodeEntities: true,
            });
            return html || `<span class="text-red-400 font-mono text-[0.9em]" title="${escapeHtml(error || "LaTeX error")}">${escapeHtml(seg.value)}</span>`;
          }
          if (seg.type === "code") {
            const inner = seg.value.replace(/^`+|`+$/g, "");
            return `<code class="px-1 py-0.5 rounded bg-muted font-mono text-[0.9em]">${inner}</code>`;
          }
          return seg.value;
        })
        .join("");
    })
    .join("");
}

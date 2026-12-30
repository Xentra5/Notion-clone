import { splitMathAndCode } from "./math-utils.ts";

export type InlineToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "italic"; value: string }
  | { type: "code"; value: string }
  | { type: "inline_math"; value: string }
  | { type: "display_math"; value: string }
  | { type: "link"; label: string; href: string };

/**
 * Returns true only for safe http(s) URLs or single-leading-slash relative paths.
 * Blocks javascript:, data:, vbscript:, and protocol-relative // URLs.
 */
export function isSafeHref(rawUrl: string): boolean {
  const url = rawUrl.trim();
  if (!url) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Tokenizes inline markdown (**bold**, *italic*, `code`, [label](url)) and LaTeX
 * math (`$$...$$`, `\[...\]`, `\(...\)`, `$...$`) into structured segments.
 */
export function tokenizeInlineMarkdown(input: string): InlineToken[] {
  if (!input) return [];
  const tokens: InlineToken[] = [];
  const pattern = /(\[[^\]]+\]\((?:[^()\s]+|\([^()\s]*\))+\)|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;

  for (const seg of splitMathAndCode(input)) {
    if (seg.type === "inline_math") {
      tokens.push({ type: "inline_math", value: seg.value });
      continue;
    }
    if (seg.type === "display_math") {
      tokens.push({ type: "display_math", value: seg.value });
      continue;
    }
    if (seg.type === "code") {
      const inner = seg.value.replace(/^`+|`+$/g, "");
      tokens.push({ type: "code", value: inner });
      continue;
    }

    const chunk = seg.value;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    pattern.lastIndex = 0;

    while ((match = pattern.exec(chunk)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: "text", value: chunk.slice(lastIndex, match.index) });
      }

      const token = match[0];
      if (token.startsWith("[")) {
        const linkMatch = token.match(/^\[([^\]]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)$/);
        if (linkMatch && isSafeHref(linkMatch[2])) {
          tokens.push({ type: "link", label: linkMatch[1], href: linkMatch[2].trim() });
        } else {
          tokens.push({ type: "text", value: linkMatch ? linkMatch[1] : token });
        }
      } else if (token.startsWith("**") && token.endsWith("**")) {
        tokens.push({ type: "bold", value: token.slice(2, -2) });
      } else if (token.startsWith("*") && token.endsWith("*")) {
        tokens.push({ type: "italic", value: token.slice(1, -1) });
      } else {
        tokens.push({ type: "text", value: token });
      }

      lastIndex = pattern.lastIndex;
    }

    if (lastIndex < chunk.length) {
      tokens.push({ type: "text", value: chunk.slice(lastIndex) });
    }
  }

  return tokens;
}

/**
 * Shared submit eligibility check for the Agent composer and Send button.
 */
export function canSubmitAgentPrompt(
  input: string,
  selectedSkillCount: number,
  isLoading: boolean
): boolean {
  if (isLoading) return false;
  return input.trim().length > 0 || selectedSkillCount > 0;
}

/**
 * Appends a speech transcript onto existing composer text without overwriting prior input.
 */
export function appendVoiceTranscript(baseText: string, transcript: string): string {
  const cleanTranscript = transcript.trim();
  if (!cleanTranscript) return baseText;
  const cleanBase = baseText.trimEnd();
  if (!cleanBase) return cleanTranscript;
  return `${cleanBase} ${cleanTranscript}`;
}

/**
 * Derives a clean workspace page title from an Assistant markdown response.
 */
export function derivePageTitleFromAnswer(markdown: string): string {
  const lines = markdown.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (line.startsWith("```")) continue;
    const cleaned = line
      .replace(/^#{1,6}\s+/, "")
      .replace(/^[-*•>\d.]+\s+/, "")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
      .replace(/\\\[([\s\S]*?)\\\]/g, "$1")
      .replace(/\\\(([\s\S]*?)\\\)/g, "$1")
      .trim();
    if (cleaned) {
      return cleaned.length > 72 ? `${cleaned.slice(0, 69).trimEnd()}...` : cleaned;
    }
  }
  return "Agent Note";
}

/**
 * Detects failed tool outputs returned by the Python RAG agent tools.
 */
export function isFailedToolOutput(output: unknown): boolean {
  const text = String(output ?? "").trim();
  if (!text) return false;
  return /^(?:Error(?:\s|:)|Failed\s|Invalid\s|Cannot\s|Search query blocked)/i.test(text);
}

/**
 * Detects assistant messages that represent connection, timeout, or service errors.
 */
export function isAgentErrorMessage(text: string): boolean {
  const lower = (text || "").toLowerCase();
  return (
    lower.includes("connection error") ||
    lower.includes("failed to fetch") ||
    lower.includes("timed out") ||
    lower.includes("returned an error") ||
    lower.includes("empty response") ||
    lower.includes("could not reach the python rag service") ||
    lower.includes("start the python rag service") ||
    lower.includes("agent request failed") ||
    lower.includes("error.")
  );
}

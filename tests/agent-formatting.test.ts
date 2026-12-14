import test from "node:test";
import assert from "node:assert/strict";
import {
  appendVoiceTranscript,
  canSubmitAgentPrompt,
  derivePageTitleFromAnswer,
  isSafeHref,
  tokenizeInlineMarkdown,
} from "../lib/agent-formatting.ts";

test("isSafeHref permits http(s) and single-slash relative URLs, rejects unsafe schemes", () => {
  assert.equal(isSafeHref("https://nextjs.org/docs"), true);
  assert.equal(isSafeHref("http://localhost:3000"), true);
  assert.equal(isSafeHref("/dashboard/123"), true);
  assert.equal(isSafeHref("//evil.example/phish"), false);
  assert.equal(isSafeHref("javascript:alert(1)"), false);
  assert.equal(isSafeHref("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(isSafeHref(""), false);
});

test("tokenizeInlineMarkdown parses links, bold, italic, and inline code", () => {
  const tokens = tokenizeInlineMarkdown(
    "Read **Next.js 16** *notes* via `npm run dev` at [Docs](https://en.wikipedia.org/wiki/React_(software)) or [Bad](javascript:alert(1))."
  );
  assert.deepEqual(tokens, [
    { type: "text", value: "Read " },
    { type: "bold", value: "Next.js 16" },
    { type: "text", value: " " },
    { type: "italic", value: "notes" },
    { type: "text", value: " via " },
    { type: "code", value: "npm run dev" },
    { type: "text", value: " at " },
    { type: "link", label: "Docs", href: "https://en.wikipedia.org/wiki/React_(software)" },
    { type: "text", value: " or " },
    { type: "text", value: "Bad" },
    { type: "text", value: "." },
  ]);
});

test("canSubmitAgentPrompt allows skill-chip-only prompts when not loading", () => {
  assert.equal(canSubmitAgentPrompt("", 0, false), false);
  assert.equal(canSubmitAgentPrompt("   ", 0, false), false);
  assert.equal(canSubmitAgentPrompt("", 1, false), true);
  assert.equal(canSubmitAgentPrompt("hello", 0, false), true);
  assert.equal(canSubmitAgentPrompt("hello", 1, true), false);
});

test("appendVoiceTranscript preserves existing typed text", () => {
  assert.equal(appendVoiceTranscript("", "hello world"), "hello world");
  assert.equal(appendVoiceTranscript("Summarize", "today's meeting"), "Summarize today's meeting");
  assert.equal(appendVoiceTranscript("Existing ", "  "), "Existing ");
});

test("derivePageTitleFromAnswer extracts clean heading or truncated sentence", () => {
  assert.equal(
    derivePageTitleFromAnswer("# **Q4 Roadmap** ([link](https://example.com))\n\nBody text"),
    "Q4 Roadmap (link)"
  );
  assert.equal(derivePageTitleFromAnswer(""), "Agent Note");
  const long = "A".repeat(90);
  const title = derivePageTitleFromAnswer(long);
  assert.equal(title.length, 72);
  assert.ok(title.endsWith("..."));
});

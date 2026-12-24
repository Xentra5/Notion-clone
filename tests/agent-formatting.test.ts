import test from "node:test";
import assert from "node:assert/strict";
import {
  appendVoiceTranscript,
  canSubmitAgentPrompt,
  derivePageTitleFromAnswer,
  isAgentErrorMessage,
  isFailedToolOutput,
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

test("isFailedToolOutput detects tool errors while passing successes", () => {
  assert.equal(isFailedToolOutput("Error: HTTP 401: Unauthorized"), true);
  assert.equal(isFailedToolOutput("Error creating page: timeout"), true);
  assert.equal(isFailedToolOutput("Failed to create page: HTTP 500"), true);
  assert.equal(isFailedToolOutput("Failed to store memory: HTTP 403"), true);
  assert.equal(isFailedToolOutput("Invalid page_id format (expected 24-character hex MongoDB ID)."), true);
  assert.equal(isFailedToolOutput("Cannot append 10 blocks: page would exceed the 2000-block limit."), true);
  assert.equal(isFailedToolOutput("Search query blocked by workspace safety policy."), true);
  assert.equal(isFailedToolOutput("✅ Page created: 'C Guide' (ID: 507f1f77bcf86cd799439011) with 12 blocks."), false);
  assert.equal(isFailedToolOutput("No calendar events found."), false);
  assert.equal(isFailedToolOutput(""), false);
});

test("isAgentErrorMessage matches timeout, HTTP, empty, and unreachable messages", () => {
  assert.equal(isAgentErrorMessage("The AI agent timed out before finishing your request."), true);
  assert.equal(isAgentErrorMessage("The Python RAG service returned an error (HTTP 500)."), true);
  assert.equal(isAgentErrorMessage("The AI agent returned an empty response. Please try again."), true);
  assert.equal(isAgentErrorMessage("Could not reach the Python RAG service."), true);
  assert.equal(isAgentErrorMessage("Connection error. Ensure the Python RAG agent service is running."), true);
  assert.equal(isAgentErrorMessage("Here is a summary of C programming language."), false);
});

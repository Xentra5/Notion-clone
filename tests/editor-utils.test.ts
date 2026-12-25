import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeDocumentStats,
  getPageFontClassName,
  hasInlineHtml,
  normalizePageFont,
  PAGE_FONTS,
  sanitizeInlineHtml,
  stripInlineHtml,
} from "../lib/editor-utils.ts";

test("hasInlineHtml and stripInlineHtml preserve plain-text inequalities while stripping formatting tags", () => {
  assert.equal(hasInlineHtml("a < b and x > y"), false);
  assert.equal(stripInlineHtml("a < b and x > y"), "a < b and x > y");

  const formatted = 'Hello <b>world</b> &amp; <code>npm test</code> <a href="https://nextjs.org">docs</a>';
  assert.equal(hasInlineHtml(formatted), true);
  assert.equal(stripInlineHtml(formatted), "Hello world & npm test docs");
});

test("sanitizeInlineHtml strips XSS vectors while keeping safe formatting and links", () => {
  const dirty =
    '<b>Bold</b><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)">bad</a><a href="https://notion.so">good</a><span style="color: #3b82f6; background-image: url(evil)">blue</span>';
  const clean = sanitizeInlineHtml(dirty);

  assert.equal(clean.includes("<script"), false);
  assert.equal(clean.includes("onerror"), false);
  assert.equal(clean.includes("javascript:"), false);
  assert.equal(clean.includes("background-image"), false);
  assert.ok(clean.includes("<b>Bold</b>"));
  assert.ok(clean.includes('<a href="https://notion.so" target="_blank" rel="noopener noreferrer"'));
  assert.ok(clean.includes('<span style="color: #3b82f6">blue</span>'));
});

test("computeDocumentStats calculates word count, reading time, and heading outline", () => {
  const emptyStats = computeDocumentStats([{ id: "1", type: "paragraph", text: "" }]);
  assert.equal(emptyStats.wordCount, 0);
  assert.equal(emptyStats.readingMinutes, 0);
  assert.deepEqual(emptyStats.headings, []);

  const words250 = Array.from({ length: 250 }, (_, i) => `word${i}`).join(" ");
  const stats = computeDocumentStats([
    { id: "h1", type: "heading1", text: "<b>Project</b> Overview" },
    { id: "p1", type: "paragraph", text: words250 },
    { id: "h2", type: "heading2", text: "Architecture" },
    { id: "h3", type: "heading3", text: "   " },
  ]);

  assert.equal(stats.wordCount, 253);
  assert.equal(stats.readingMinutes, 2);
  assert.deepEqual(stats.headings, [
    { id: "h1", level: 1, text: "Project Overview" },
    { id: "h2", level: 2, text: "Architecture" },
  ]);
});

test("Toolbar.tsx includes every non-AI block type from SlashCommandMenu.tsx", () => {
  const slashSrc = fs.readFileSync(path.resolve("components/dashboard/editor/SlashCommandMenu.tsx"), "utf8");
  const toolbarSrc = fs.readFileSync(path.resolve("components/dashboard/editor/Toolbar.tsx"), "utf8");

  const slashTypes = new Set<string>();
  const slashRegex = /type:\s*"([a-z0-9_]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = slashRegex.exec(slashSrc)) !== null) {
    slashTypes.add(m[1]);
  }

  const toolbarTypes = new Set<string>();
  const toolbarRegex = /type:\s*"([a-z0-9_]+)"/g;
  while ((m = toolbarRegex.exec(toolbarSrc)) !== null) {
    toolbarTypes.add(m[1]);
  }

  for (const t of slashTypes) {
    assert.ok(toolbarTypes.has(t), `Expected Toolbar.tsx to include block type "${t}" from SlashCommandMenu.tsx`);
  }
});

test("PAGE_FONTS and normalizePageFont handle valid and invalid font ids", () => {
  assert.deepEqual(
    PAGE_FONTS.map((f) => f.id),
    ["sans", "serif", "mono", "readable"]
  );
  assert.equal(normalizePageFont("serif"), "serif");
  assert.equal(normalizePageFont("mono"), "mono");
  assert.equal(normalizePageFont("readable"), "readable");
  assert.equal(normalizePageFont("comic-sans"), "sans");
  assert.equal(normalizePageFont(null), "sans");
  assert.equal(getPageFontClassName("serif"), "page-font-serif");
  assert.equal(getPageFontClassName("readable"), "page-font-readable");
});

import test from "node:test";
import assert from "node:assert/strict";
import { cleanAiChatMarkdown, parseMarkdownToBlocks } from "../lib/markdown-blocks.ts";

test("cleanAiChatMarkdown strips AI banner prefixes and trailing tips", () => {
  const raw = '🌐 **Web Search: "Next.js"**\n\nHere are the notes.\n\n💡 *Tip: Try asking more*';
  assert.equal(cleanAiChatMarkdown(raw), "Here are the notes.");
});

test("parseMarkdownToBlocks parses headings, lists, and code blocks", () => {
  const md = [
    "# Launch Plan",
    "- Ship agent fixes",
    "1. Verify tests",
    "```ts",
    "const ok = true;",
    "```",
  ].join("\n");

  const blocks = parseMarkdownToBlocks(md);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].type, "heading1");
  assert.equal(blocks[0].text, "Launch Plan");
  assert.equal(blocks[1].type, "bullet");
  assert.equal(blocks[1].text, "Ship agent fixes");
  assert.equal(blocks[2].type, "numbered");
  assert.equal(blocks[2].text, "Verify tests");
  assert.equal(blocks[3].type, "code");
  assert.equal(blocks[3].codeLanguage, "ts");
  assert.equal(blocks[3].text, "const ok = true;");
});

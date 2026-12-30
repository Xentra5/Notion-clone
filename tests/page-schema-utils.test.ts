import test from "node:test";
import assert from "node:assert/strict";
import {
  extractLatexFromProperties,
  normalizeBlockTree,
  sanitizeBlockProperties,
  sanitizeKanbanColumns,
  sanitizePageIcon,
  sanitizeTableData,
  validateBlocksPayloadSize,
} from "../lib/page-schema-utils.ts";

test("sanitizePageIcon allows emojis, URLs, and safe raster base64 while blocking SVG/XSS and oversized payloads", () => {
  assert.equal(sanitizePageIcon("🚀"), "🚀");
  assert.equal(sanitizePageIcon("logo:rust"), "logo:rust");
  assert.equal(sanitizePageIcon("https://api.iconify.design/devicon/c.svg"), "https://api.iconify.design/devicon/c.svg");
  assert.equal(sanitizePageIcon("/api/uploads/abc.png"), "/api/uploads/abc.png");
  assert.equal(sanitizePageIcon("   "), "📄");

  const validBase64Png = `data:image/png;base64,${"A".repeat(1200)}`;
  assert.equal(sanitizePageIcon(validBase64Png), validBase64Png);

  assert.equal(sanitizePageIcon("data:image/svg+xml;base64,PHN2Zz4="), null);
  assert.equal(sanitizePageIcon("data:text/html;base64,PHNjcmlwdD4="), null);
  assert.equal(sanitizePageIcon(`data:image/png;base64,${"A".repeat(400_000)}`), null);
});

test("sanitizeTableData and sanitizeKanbanColumns enforce strict shapes", () => {
  const table = sanitizeTableData([
    ["Name", 42],
    "invalid-row",
    ["A", null],
  ]);
  assert.deepEqual(table, [
    ["Name", "42"],
    ["A", ""],
  ]);

  const cols = sanitizeKanbanColumns([
    {
      id: "todo",
      title: "To Do",
      color: "blue",
      cards: [{ id: "c1", title: "Ship fix", description: "Verify DB" }, "bad-card"],
    },
    null,
  ]);
  assert.deepEqual(cols, [
    {
      id: "todo",
      title: "To Do",
      color: "blue",
      cards: [{ id: "c1", title: "Ship fix", description: "Verify DB" }],
    },
  ]);
});

test("sanitizeBlockProperties stores dedicated latex and keeps legacy mermaidCode mirrored", () => {
  assert.equal(extractLatexFromProperties({ mermaidCode: "E=mc^2" }), "E=mc^2");
  assert.equal(extractLatexFromProperties({ latex: "a^2+b^2=c^2", mermaidCode: "old" }), "a^2+b^2=c^2");

  const fromLegacy = sanitizeBlockProperties({ mermaidCode: "x^2 + 1" }, "math");
  assert.equal(fromLegacy.latex, "x^2 + 1");
  assert.equal(fromLegacy.mermaidCode, "x^2 + 1");

  const fromLatex = sanitizeBlockProperties({ latex: "\\frac{1}{2}" }, "math");
  assert.equal(fromLatex.latex, "\\frac{1}{2}");
  assert.equal(fromLatex.mermaidCode, "\\frac{1}{2}");
});

test("normalizeBlockTree builds content[] children, fixes dangling parents, and breaks cycles", () => {
  const blocks = normalizeBlockTree([
    { id: "a", type: "toggle", properties: {}, parent: "missing-id" },
    { id: "b", type: "paragraph", properties: {}, parent: "a" },
    { id: "c", type: "paragraph", properties: {}, parent: "d" },
    { id: "d", type: "paragraph", properties: {}, parent: "c" },
  ]);

  const byId = new Map(blocks.map((b) => [b.id, b]));
  assert.equal(byId.get("a")?.parent, "workspace");
  assert.deepEqual(byId.get("a")?.content, ["b"]);
  assert.equal(byId.get("b")?.parent, "a");
  assert.equal(byId.get("c")?.parent, "workspace");
  assert.equal(byId.get("d")?.parent, "c");
  assert.deepEqual(byId.get("c")?.content, ["d"]);
});

test("validateBlocksPayloadSize rejects payloads over the configured byte limit", () => {
  assert.equal(validateBlocksPayloadSize([{ id: "1", text: "ok" }], 1000).ok, true);
  assert.equal(validateBlocksPayloadSize([{ id: "1", text: "x".repeat(2000) }], 1000).ok, false);
});

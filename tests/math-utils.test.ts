import test from "node:test";
import assert from "node:assert/strict";
import {
  renderInlineMarkupHtml,
  renderLatexToHtml,
  splitBlockMathAndCode,
  splitMathAndCode,
  stripOuterMathDelimiters,
} from "../lib/math-utils.ts";
import { derivePageTitleFromAnswer, tokenizeInlineMarkdown } from "../lib/agent-formatting.ts";
import { parseMarkdownToBlocks } from "../lib/markdown-blocks.ts";

test("stripOuterMathDelimiters strips matching $$ / \\[ / \\( / $ wrappers", () => {
  assert.equal(stripOuterMathDelimiters("$$E = mc^2$$"), "E = mc^2");
  assert.equal(stripOuterMathDelimiters("\\[a^2 + b^2 = c^2\\]"), "a^2 + b^2 = c^2");
  assert.equal(stripOuterMathDelimiters("\\(x + 1\\)"), "x + 1");
  assert.equal(stripOuterMathDelimiters("$\\alpha + \\beta$"), "\\alpha + \\beta");
  assert.equal(stripOuterMathDelimiters("\\frac{1}{2}"), "\\frac{1}{2}");
});

test("splitMathAndCode handles all delimiters while avoiding currency and code false positives", () => {
  assert.deepEqual(splitMathAndCode("Energy $E = mc^2$ and \\(a + b\\) plus \\[c^2\\]"), [
    { type: "text", value: "Energy " },
    { type: "inline_math", value: "E = mc^2" },
    { type: "text", value: " and " },
    { type: "inline_math", value: "a + b" },
    { type: "text", value: " plus " },
    { type: "display_math", value: "c^2" },
  ]);

  // Ordinary currency should stay plain text
  assert.deepEqual(splitMathAndCode("It costs $5 and $10 today."), [
    { type: "text", value: "It costs $5 and $10 today." },
  ]);
  assert.deepEqual(splitMathAndCode("Budget: $1,200 to $2,500 per month."), [
    { type: "text", value: "Budget: $1,200 to $2,500 per month." },
  ]);

  // Escaped dollar signs render as literal $
  assert.deepEqual(splitMathAndCode("Price is \\$100 and $x^2$"), [
    { type: "text", value: "Price is $100 and " },
    { type: "inline_math", value: "x^2" },
  ]);

  // Backtick code spans must protect $ inside code
  assert.deepEqual(splitMathAndCode("Use `const $a = $b` and $y = 1$"), [
    { type: "text", value: "Use " },
    { type: "code", value: "`const $a = $b`" },
    { type: "text", value: " and " },
    { type: "inline_math", value: "y = 1" },
  ]);
});

test("splitBlockMathAndCode extracts multiline display math without touching code fences", () => {
  const input = [
    "Intro text",
    "```bash",
    "echo $$",
    "echo $HOME",
    "```",
    "$$",
    "\\int_0^1 x^2\\,dx = \\frac{1}{3}",
    "$$",
    "Middle",
    "\\[",
    "e^{i\\pi} + 1 = 0",
    "\\]",
  ].join("\n");

  const segments = splitBlockMathAndCode(input);
  assert.equal(segments.filter((s) => s.type === "code").length, 1);
  assert.equal(segments.filter((s) => s.type === "display_math").length, 2);
  assert.ok(segments.some((s) => s.type === "display_math" && s.value.includes("\\frac{1}{3}")));
  assert.ok(segments.some((s) => s.type === "display_math" && s.value.includes("e^{i\\pi}")));
});

test("renderLatexToHtml supports inequalities, piecewise functions, matrices, and enforces trust: false", () => {
  const ineq = renderLatexToHtml("a < b \\text{ and } x > 0", { throwOnError: true });
  assert.equal(ineq.error, null);
  assert.ok(ineq.html.includes("katex"));

  const piecewise = renderLatexToHtml(
    "f(x) = \\begin{cases} x^2 & x \\ge 0 \\\\ -x & x < 0 \\end{cases}",
    { displayMode: true, throwOnError: true }
  );
  assert.equal(piecewise.error, null);
  assert.ok(piecewise.html.includes("katex-display"));

  const bad = renderLatexToHtml("\\frac{1}{", { throwOnError: true });
  assert.ok(bad.error && bad.error.length > 0);
  assert.equal(bad.html, "");

  // Unsafe javascript: links must be disabled by trust: false
  const unsafe = renderLatexToHtml("\\href{javascript:alert(1)}{click}", { throwOnError: false });
  assert.equal(unsafe.html.includes('href="javascript:'), false);
});

test("renderInlineMarkupHtml prevents entity corruption, placeholder collisions, and preserves HTML formatting", () => {
  // Multiple subscript equations on one line must NOT trigger _..._ italic corruption
  const multi = renderInlineMarkupHtml("Given $a_1$ and $b_2$ with **bold** and ~~old~~");
  assert.equal(multi.includes("@@MATH"), false);
  assert.equal(multi.includes("<em>"), false);
  assert.ok(multi.includes("<strong>bold</strong>"));
  assert.ok(multi.includes("<del>old</del>"));
  assert.equal((multi.match(/class="katex"/g) || []).length, 2);

  // Plain-text inequality inside math must NOT become literal &lt; / &gt;
  const ineqHtml = renderInlineMarkupHtml("Check $a < b$ and $x > 0$");
  assert.equal(ineqHtml.includes("katex-error"), false);
  assert.equal(ineqHtml.includes("&amp;lt;"), false);
  assert.equal((ineqHtml.match(/class="katex"/g) || []).length, 2);

  // Already-sanitized inline HTML still renders math, decodes entities, and skips <code>
  const htmlInput = "<b>Range:</b> $x &lt; y$ inside <code>$skip$</code> and \\(z\\)";
  const rendered = renderInlineMarkupHtml(htmlInput, { isSanitizedHtml: true });
  assert.ok(rendered.includes("<b>Range:</b>"));
  assert.ok(rendered.includes("<code>$skip$</code>"));
  assert.equal((rendered.match(/class="katex"/g) || []).length, 2);
});

test("tokenizeInlineMarkdown keeps * inside math intact and leaves currency as plain text", () => {
  const tokens = tokenizeInlineMarkdown("Compute $2 * x + 3 * y$ for $5 and $10.");
  assert.deepEqual(tokens, [
    { type: "text", value: "Compute " },
    { type: "inline_math", value: "2 * x + 3 * y" },
    { type: "text", value: " for $5 and $10." },
  ]);

  assert.equal(derivePageTitleFromAnswer("# Formula $$E = mc^2$$"), "Formula E = mc^2");
});

test("parseMarkdownToBlocks parses single-line and multiline $$ / \\[ math blocks", () => {
  const md = [
    "# Calculus Notes",
    "$$E = mc^2$$",
    "$$",
    "\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}",
    "$$",
    "\\[a^2 + b^2 = c^2\\]",
    "\\[",
    "\\nabla \\cdot \\mathbf{E} = \\frac{\\rho}{\\varepsilon_0}",
    "\\]",
    "```latex",
    "$$not_a_math_block$$",
    "```",
  ].join("\n");

  const blocks = parseMarkdownToBlocks(md);
  const mathBlocks = blocks.filter((b) => b.type === "math");
  const codeBlocks = blocks.filter((b) => b.type === "code");

  assert.equal(mathBlocks.length, 4);
  assert.equal(mathBlocks[0].mermaidCode, "E = mc^2");
  assert.ok(mathBlocks[1].mermaidCode?.includes("\\frac{\\sqrt{\\pi}}{2}"));
  assert.equal(mathBlocks[2].mermaidCode, "a^2 + b^2 = c^2");
  assert.ok(mathBlocks[3].mermaidCode?.includes("\\varepsilon_0"));
  assert.equal(codeBlocks.length, 1);
  assert.ok(codeBlocks[0].text.includes("$$not_a_math_block$$"));

  const explicit = parseMarkdownToBlocks("$$x^2 + 1$$", "math");
  assert.equal(explicit.length, 1);
  assert.equal(explicit[0].type, "math");
  assert.equal(explicit[0].mermaidCode, "x^2 + 1");
});

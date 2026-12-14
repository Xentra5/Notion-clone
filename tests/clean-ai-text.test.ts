import test from "node:test";
import assert from "node:assert/strict";
import { cleanAiText } from "../lib/clean-ai-text.ts";

test("cleanAiText handles nullish, strings, arrays, and block objects", () => {
  assert.equal(cleanAiText(null), "");
  assert.equal(cleanAiText(undefined), "");
  assert.equal(cleanAiText("Hello world"), "Hello world");
  assert.equal(cleanAiText([{ type: "text", text: "Part A" }, { content: "Part B" }]), "Part A\n\nPart B");
});

test("cleanAiText extracts readable text from JSON and Python repr block payloads", () => {
  const jsonPayload = JSON.stringify([{ type: "text", text: "Clean answer" }]);
  assert.equal(cleanAiText(jsonPayload), "Clean answer");

  const pyRepr = "[{'type': 'text', 'text': 'Line 1\\nLine 2', 'extras': {'signature': 'abc'}}]";
  assert.equal(cleanAiText(pyRepr), "Line 1\nLine 2");
});

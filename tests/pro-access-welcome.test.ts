import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("ProAccessWelcome matches only unread plan_updated testing notice and renders Claim Notion Pro", () => {
  const src = fs.readFileSync(
    path.resolve("components/dashboard/pro-access-welcome.tsx"),
    "utf8"
  );
  assert.ok(src.includes('PRO_WELCOME_NOTICE_TITLE = "Your Pro testing access is ready"'));
  assert.ok(src.includes('item.type === "plan_updated"'));
  assert.ok(src.includes("!item.isRead"));
  assert.ok(src.includes("Claim Notion Pro"));
  assert.ok(src.includes("Notion is granting you"));
  assert.ok(src.includes("full Pro for lifetime"));
  assert.ok(src.includes("pro-claim-btn"));
  assert.ok(src.includes("pro-sparkle-dot"));
  assert.ok(src.includes("NotionMark"));
  assert.ok(src.includes("await update()"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { isPublicAddress } from "../lib/preview.ts";
import { issueAgentGrant, readAgentGrant } from "../lib/agent-grant.ts";

test("previews accept public addresses and exclude special networks", () => {
  for (const address of ["8.8.8.8", "2606:4700:4700::1111"]) {
    assert.equal(isPublicAddress(address), true, address);
  }
  for (const address of [
    "127.0.0.1", "169.254.169.254", "10.0.0.1", "100.64.0.1", "198.18.0.1",
    "::1", "::ffff:7f00:1", "fe90::1", "fc00::1", "2001:db8::1",
  ]) {
    assert.equal(isPublicAddress(address), false, address);
  }
});

test("agent writes require confirmation and the specific permission", async (t) => {
  const original = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = randomUUID();
  t.after(() => {
    if (original === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = original;
  });
  const email = "member@example.com";
  const page = "/api/pages/0123456789abcdef01234567";
  for (const confirmedForThisRequest of [false, true]) {
    const grant = await issueAgentGrant(email, {
      confirmedForThisRequest, allowPageChanges: true, allowCalendarChanges: true,
      allowEventDeletion: false, allowMemoryWrites: false,
    });
    function access(method: string, path: string) {
      return readAgentGrant(new Request("https://example.com" + path, {
        method, headers: { "x-agent-grant": grant },
      }));
    }
    assert.equal(await access("GET", page), email);
    assert.equal(await access("PATCH", page), confirmedForThisRequest ? email : null);
    assert.equal(await access("DELETE", page), null);
    assert.equal(await access("POST", page + "/share"), null);
    assert.equal(await access("DELETE", "/api/calendar/abc"), null);
    assert.equal(await access("POST", "/api/ai/agent/memory"), null);
  }
});

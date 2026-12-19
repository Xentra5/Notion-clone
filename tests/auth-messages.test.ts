import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCredentialsError,
  getAuthStatusBanner,
  getSafeCallbackUrl,
} from "../lib/auth-messages.ts";

test("getSafeCallbackUrl allows local relative paths and rejects external/protocol-relative URLs", () => {
  assert.equal(getSafeCallbackUrl("/dashboard/123"), "/dashboard/123");
  assert.equal(getSafeCallbackUrl("/invite/accept?token=abc"), "/invite/accept?token=abc");
  assert.equal(getSafeCallbackUrl("//evil.example"), "/dashboard");
  assert.equal(getSafeCallbackUrl("https://evil.example"), "/dashboard");
  assert.equal(getSafeCallbackUrl(null), "/dashboard");
});

test("getAuthStatusBanner returns success tone for signup=success and error tone for OAuth/credential errors", () => {
  const success = getAuthStatusBanner(null, "success");
  assert.equal(success?.tone, "success");
  assert.ok(success?.text.includes("Account created successfully"));

  const invalidEmail = getAuthStatusBanner("InvalidEmail", null);
  assert.equal(invalidEmail?.tone, "error");
  assert.ok(invalidEmail?.text.toLowerCase().includes("email"));

  const accountExists = getAuthStatusBanner("AccountExists", "success");
  assert.equal(accountExists?.tone, "error");

  const creds = getAuthStatusBanner("CredentialsSignin", null);
  assert.equal(creds?.tone, "error");

  assert.equal(getAuthStatusBanner(null, null), null);
});

test("formatCredentialsError maps CredentialsSignin to friendly text", () => {
  assert.equal(
    formatCredentialsError("CredentialsSignin"),
    "Invalid email or password. Please check your credentials and try again."
  );
  assert.equal(formatCredentialsError("Custom backend error"), "Custom backend error");
});

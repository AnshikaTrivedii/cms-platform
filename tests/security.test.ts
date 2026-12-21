import { test } from "node:test";
import assert from "node:assert/strict";
import { allowed, apiOrigin, trustedMutation } from "../src/lib/server/policy";
import {
  isAdmin,
  canCreateOrganization,
  canReadMembers,
  canReadTeam,
} from "../src/lib/roles";
test("BFF routes reject traversal, absolute URLs, customer routes and unsupported methods", () => {
  for (const path of [
    "../auth/login",
    "https://attacker.invalid",
    "//attacker.invalid",
    "organizations/../../client-data",
    "organizations/%2e%2e/users",
    "client-data/devices",
    "billing/webhooks/test",
    "auth/login",
    "organizations/id/extra",
  ])
    assert.equal(allowed(path, "GET"), false, path);
  assert.equal(allowed("organizations", "GET"), true);
  assert.equal(
    allowed("organizations/org-1/members/m-1/permissions", "PATCH"),
    true,
  );
  assert.equal(allowed("users", "DELETE"), false);
  assert.equal(allowed("player-releases/release_1/apk", "PUT"), true);
});
test("mutation requests require the exact configured origin and session CSRF token", () => {
  assert.equal(
    trustedMutation(
      "https://staff.orion-spectra.com",
      "https://staff.orion-spectra.com",
      "token",
      "token",
    ),
    true,
  );
  for (const origin of [
    null,
    "https://orion-spectra.com",
    "https://staff.orion-spectra.com.evil.invalid",
    "null",
  ])
    assert.equal(
      trustedMutation(
        origin,
        "https://staff.orion-spectra.com",
        "token",
        "token",
      ),
      false,
    );
  assert.equal(
    trustedMutation(
      "https://staff.orion-spectra.com",
      "https://staff.orion-spectra.com",
      "bad",
      "token",
    ),
    false,
  );
  assert.equal(
    trustedMutation(
      "https://staff.orion-spectra.com",
      "https://staff.orion-spectra.com",
      null,
      undefined,
    ),
    false,
  );
});
test("upstream configuration cannot inject a path, credentials or non-HTTPS production URL", () => {
  assert.equal(
    apiOrigin("https://api.orion-spectra.com", true),
    "https://api.orion-spectra.com",
  );
  for (const value of [
    undefined,
    "http://api.orion-spectra.com",
    "https://user:password@api.orion-spectra.com",
    "https://api.orion-spectra.com/api",
    "file:///tmp/api",
    "https://api.orion-spectra.com?secret=1",
  ])
    assert.throws(() => apiOrigin(value, true));
});
test("UI capabilities match the agreed staff role boundaries", () => {
  for (const role of ["SUPER_ADMIN", "PLATFORM_ADMIN"] as const) {
    assert.equal(isAdmin(role), true);
    assert.equal(canReadTeam(role), true);
    assert.equal(canReadMembers(role), true);
  }
  assert.equal(canCreateOrganization("SALES"), true);
  assert.equal(canReadMembers("SALES"), false);
  assert.equal(canCreateOrganization("SUPPORT"), false);
  assert.equal(canReadMembers("SUPPORT"), true);
  assert.equal(canReadTeam("SUPPORT"), false);
  assert.equal(isAdmin(null), false);
});

test("login body size is bounded without relying on Content-Length", async () => {
  const { readText, RequestTooLarge } =
    await import("../src/lib/server/request-body");
  assert.equal(
    await readText(
      new Request("http://localhost", { method: "POST", body: '{"ok":true}' }),
      1024,
    ),
    '{"ok":true}',
  );
  await assert.rejects(
    readText(
      new Request("http://localhost", {
        method: "POST",
        body: "x".repeat(1025),
      }),
      1024,
    ),
    RequestTooLarge,
  );
});

test("fleet monitor forwarding is read-only", () => {
  assert.equal(allowed("devices", "GET"), true);
  for (const method of ["POST", "PUT", "PATCH", "DELETE"])
    assert.equal(allowed("devices", method), false);
  assert.equal(allowed("devices/device-1/reboot", "POST"), false);
});

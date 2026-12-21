import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionFailure } from "../src/lib/server/session-diagnostics";

test("session failures identify missing hosting configuration without values", () => {
  assert.equal(sessionFailure(new Error("A session secret is required")).code, "SESSION_SECRET_MISSING");
  assert.equal(sessionFailure(new Error("Session password is too short")).code, "SESSION_PASSWORD_INVALID");
  assert.equal(sessionFailure(new Error("ORION_API_URL is required")).code, "ORION_API_URL_MISSING");
  assert.equal(sessionFailure(new Error("ORION_API_URL must be an HTTP(S) origin")).code, "ORION_API_URL_INVALID");
  assert.equal(sessionFailure(new Error("STAFF_APP_ORIGIN must be configured")).code, "STAFF_APP_ORIGIN_INVALID");
});

test("unknown exceptions and SDK messages cannot expose credentials in diagnostics", () => {
  const secret = "private-value-that-must-never-be-logged";
  const error = new Error(`Request failed: https://user:${secret}@example.invalid/?token=${secret}`);
  const diagnostic = sessionFailure(error);
  assert.equal(diagnostic.code, "SESSION_UNAVAILABLE");
  assert.ok(!JSON.stringify(diagnostic).includes(secret));
  assert.equal(sessionFailure(new Error("constructor")).code, "SESSION_UNAVAILABLE");
  assert.equal(sessionFailure({ message: secret }).code, "SESSION_UNAVAILABLE");
});

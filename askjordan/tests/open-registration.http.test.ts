import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createOpenRegistrationHandler } from "../src/openRegistrationHttp.ts";
import { AuthenticatingConcept } from "../src/concepts/Authenticating.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let testDb: TestDb;
let handler: ReturnType<typeof createOpenRegistrationHandler>;
const origin = "http://127.0.0.1:8080";

beforeAll(async () => {
  testDb = await openTestDb();
  handler = createOpenRegistrationHandler(testDb.db);
});
beforeEach(async () => { await testDb.db.dropDatabase(); });
afterAll(async () => { await testDb?.close(); });

function post(input: object, requestOrigin = origin) {
  return handler(new Request("http://127.0.0.1:3000/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: requestOrigin },
    body: JSON.stringify(input),
  }));
}

test("any adult evaluator can register, gets a session, and can log in", async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    for (const username of ["student001", "professor002"]) {
      const password = `long-password-for-${username}`;
      const response = await post({ username, email: `${username}@example.com`, password });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ account: username });
      expect(response.headers.get("set-cookie")).toContain("__Host-ask-jordan-session=");
      expect(await new AuthenticatingConcept(testDb.db).authenticate({ username, password }))
        .toEqual({ account: username });
    }
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test("a duplicate username is rejected but a shared email is allowed", async () => {
  const first = await post({ username: "firstuser", email: "same@example.com", password: "secure-password-123" });
  expect(first.status).toBe(200);
  const second = await post({ username: "seconduser", email: "same@example.com", password: "secure-password-123" });
  expect(second.status).toBe(200);
  const duplicate = await post({ username: "firstuser", email: "third@example.com", password: "secure-password-123" });
  expect(duplicate.status).toBe(409);
  expect(await duplicate.json()).toEqual({ error: "USERNAME_TAKEN" });
});

test("rejects cross-origin and invalid registration data", async () => {
  expect((await post({ username: "correctname", email: "valid@example.com", password: "secure-password-123" }, "https://attacker.example")).status).toBe(403);
  expect((await post({ username: "a", email: "valid@example.com", password: "secure-password-123" })).status).toBe(400);
  expect((await post({ username: "correctname", email: "bad-email", password: "secure-password-123" })).status).toBe(400);
  expect((await post({ username: "correctname", email: "valid@example.com", password: "short" })).status).toBe(400);
});

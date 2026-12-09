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

test("guardian email and student username create a generated password without email verification", async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const response = await post({ username: "kid001", guardianEmail: "Parent@Example.com" });
    expect(response.status).toBe(200);
    const created = await response.json() as { account: string; password: string };
    expect(created.account).toBe("kid001");
    expect(created.password.length).toBeGreaterThan(24);
    expect(response.headers.get("set-cookie")).toContain("__Host-ask-jordan-session=");
    const auth = new AuthenticatingConcept(testDb.db);
    expect(await auth.authenticate({ username: created.account, password: created.password }))
      .toEqual({ account: "kid001" });
    const record = await testDb.db.collection<{ _id: string; email: string; passwordVerifier: string }>("authenticating.accounts").findOne({ _id: "kid001" });
    expect(record?.email).toBe("parent@example.com");
    expect(record?.passwordVerifier).not.toBe(created.password);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test("different student usernames may use the same guardian email", async () => {
  expect((await post({ username: "firstkid", guardianEmail: "parent@example.com" })).status).toBe(200);
  expect((await post({ username: "secondkid", guardianEmail: "parent@example.com" })).status).toBe(200);
  const duplicate = await post({ username: "firstkid", guardianEmail: "other@example.com" });
  expect(duplicate.status).toBe(409);
  expect(await duplicate.json()).toEqual({ error: "USERNAME_TAKEN" });
});

test("rejects missing data, invalid names, invalid emails, and foreign origins", async () => {
  expect((await post({ username: "student11", guardianEmail: "parent@example.com" }, "https://attacker.example")).status).toBe(403);
  expect((await post({ username: "student11", email: "parent@example.com" })).status).toBe(400);
  expect((await post({ username: "x", guardianEmail: "parent@example.com" })).status).toBe(400);
  expect((await post({ username: "student11", guardianEmail: "invalid" })).status).toBe(400);
});

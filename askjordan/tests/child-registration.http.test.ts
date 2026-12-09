import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createChildRegistrationHandler } from "../src/childRegistrationHttp.ts";
import { AuthenticatingConcept } from "../src/concepts/Authenticating.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let testDb: TestDb;
let handler: ReturnType<typeof createChildRegistrationHandler>;
let lastEmailLink = "";
const origin = "http://127.0.0.1:8080";

beforeAll(async () => {
  testDb = await openTestDb();
  process.env.ALLOW_DEMO_GUARDIAN_APPROVAL = "true";
  handler = createChildRegistrationHandler(testDb.db, async (_to, link) => { lastEmailLink = link; });
});

beforeEach(async () => {
  await testDb.db.dropDatabase();
  lastEmailLink = "";
});

afterAll(async () => {
  delete process.env.ALLOW_DEMO_GUARDIAN_APPROVAL;
  await testDb?.close();
});

async function post(path: string, input: object) {
  return handler(new Request(`http://127.0.0.1:3000/api/auth/registration/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(input),
  }));
}

test("two children can have the same guardian email, only after demo approval", async () => {
  for (const username of ["sunnychild", "moonchild"]) {
    const started = await post("start", { username, guardianEmail: "Parent@Example.com" });
    expect(started.status).toBe(200);
    const pending = await started.json() as { request: string; continuationSecret: string };
    const status = await post("status", pending);
    expect(await status.json()).toEqual({ status: "pending" });

    const premature = await post("finish", pending);
    expect(premature.status).toBe(409);

    const token = new URL(lastEmailLink).searchParams.get("guardianApproval");
    expect(token).toBeTruthy();
    const approved = await post("approve-demo", { token });
    expect(approved.status).toBe(200);

    const finished = await post("finish", pending);
    expect(finished.status).toBe(200);
    const result = await finished.json() as { account: string; password: string };
    expect(result.account).toBe(username);
    expect(result.password.length).toBeGreaterThan(20);
    expect(finished.headers.get("set-cookie")).toContain("__Host-ask-jordan-session");
    expect(await new AuthenticatingConcept(testDb.db).authenticate({ username, password: result.password }))
      .toEqual({ account: username });
    expect((await post("finish", pending)).status).toBe(409);
  }
  expect(await testDb.db.collection("authenticating.accounts").countDocuments({ email: "parent@example.com" })).toBe(2);
});

test("production mode refuses development approval", async () => {
  const original = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const response = await post("start", { username: "learner123", guardianEmail: "p@example.com" });
    expect(response.status).toBe(503);
  } finally {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
  }
});

test("deployed demo only accepts the configured guardian email", async () => {
  const original = {
    node: process.env.NODE_ENV,
    enabled: process.env.DEMO_REGISTRATION_ENABLED,
    email: process.env.DEMO_GUARDIAN_EMAIL,
  };

  process.env.NODE_ENV = "production";
  process.env.DEMO_REGISTRATION_ENABLED = "true";
  process.env.DEMO_GUARDIAN_EMAIL = "allowed@example.com";

  try {
    const blocked = await post("start", {
      username: "blockedchild",
      guardianEmail: "other@example.com",
    });
    expect(blocked.status).toBe(503);

    const allowed = await post("start", {
      username: "allowedchild",
      guardianEmail: "allowed@example.com",
    });
    console.log("STAGING START:", allowed.status, await allowed.clone().text());
    expect(allowed.status).toBe(200);

    const pending = await allowed.json() as {
      request: string;
      continuationSecret: string;
    };

    const token = new URL(lastEmailLink)
      .searchParams.get("guardianApproval");

    expect(token).toBeTruthy();

    const approved = await post("approve-demo", { token });
    expect(approved.status).toBe(200);

    const finished = await post("finish", pending);
    expect(finished.status).toBe(200);
  } finally {
    for (const [key, value] of Object.entries({
      NODE_ENV: original.node,
      DEMO_REGISTRATION_ENABLED: original.enabled,
      DEMO_GUARDIAN_EMAIL: original.email,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
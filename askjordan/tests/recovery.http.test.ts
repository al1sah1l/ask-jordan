import { seedTestAccount } from "./helpers/auth-fixture.ts";
/**
 * Password recovery through the HTTP handler. Tests capture links at the
 * mailer or Resend HTTP boundary without sending real email.
 */
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createHttpHandler } from "@mit-sdg/sync-engine-http/handler";
import { assembleApplication } from "../src/assembly.ts";
import { policy } from "../src/http.ts";
import { createRecoveryHandler } from "../src/recoveryHttp.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

const ORIGIN = "http://127.0.0.1:8080";
const USERNAME = "sam";
const EMAIL = "sam@example.com";
const PASSWORD = "long-enough";

let testDb: TestDb;
let api: (request: Request) => Promise<Response>;
let sent: { email: string; link: string }[];

beforeAll(async () => {
  testDb = await openTestDb();
});

beforeEach(async () => {
  await testDb.db.dropDatabase();
  sent = [];
  const application = assembleApplication(testDb.db);
  const engine = createHttpHandler({ application, gateway: createGateway({ application }), policy });
  const recovery = createRecoveryHandler(testDb.db, async (email, link) => {
    sent.push({ email, link });
  });
  api = (request) => {
    const path = new URL(request.url).pathname;
    return path === "/api/auth/recover" || path === "/api/auth/reset" ? recovery(request) : engine(request);
  };
});

afterAll(async () => {
  await testDb?.close();
});

function post(path: string, body: object, origin = ORIGIN) {
  return api(new Request(`http://127.0.0.1:3000/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  }));
}

test("a reset link replaces the password and signs the account in", async () => {
  await seedTestAccount(testDb.db, USERNAME, PASSWORD, EMAIL);

  const requested = await post("/auth/recover", { email: "Sam@Example.com" });
  expect(requested.status).toBe(200);
  expect(await requested.json()).toEqual({ accepted: true });
  expect(sent).toHaveLength(1);
  expect(sent[0]!.email).toBe(EMAIL);
  const token = new URL(sent[0]!.link).searchParams.get("reset");
  expect(token).toBeTruthy();

  const unknown = await post("/auth/recover", { email: "missing@example.com" });
  expect(unknown.status).toBe(200);
  expect(await unknown.json()).toEqual({ accepted: true });
  expect(sent).toHaveLength(1);

  const reset = await post("/auth/reset", { token, password: "fresh-password" });
  expect(reset.status).toBe(200);
  expect(await reset.json()).toEqual({ account: USERNAME });
  expect(reset.headers.get("set-cookie")).toContain("__Host-ask-jordan-session=");

  const oldPassword = await post("/auth/sign-in", { username: USERNAME, password: PASSWORD });
  expect(oldPassword.status).toBe(401);
  const signedIn = await post("/auth/sign-in", { username: USERNAME, password: "fresh-password" });
  expect(signedIn.status).toBe(200);
  expect(await signedIn.json()).toEqual({ account: USERNAME });

  const reused = await post("/auth/reset", { token, password: "another-password" });
  expect(reused.status).toBe(400);
  expect(await reused.json()).toEqual({ error: "INVALID_RECOVERY" });
});

test("a malformed email and a foreign origin are refused", async () => {
  const malformed = await post("/auth/recover", { email: "not-an-email" });
  expect(malformed.status).toBe(400);
  expect(await malformed.json()).toEqual({ error: "INVALID_EMAIL" });
  expect(sent).toHaveLength(0);

  const foreign = await post("/auth/recover", { email: EMAIL }, "http://evil.example");
  expect(foreign.status).toBe(403);
});

test("production recovery emails a usable link for the selected student sharing a guardian email", async () => {
  await seedTestAccount(testDb.db, USERNAME, PASSWORD, EMAIL);
  await seedTestAccount(testDb.db, "sibling", PASSWORD, EMAIL);

  const previousEnv = { ...process.env };
  const previousFetch = globalThis.fetch;
  const messages: { from: string; to: string[]; subject: string; text: string }[] = [];
  const origin = "https://ask-jordan.mit-sdg.dev";
  try {
    process.env.NODE_ENV = "production";
    process.env.PUBLIC_ORIGIN = origin;
    process.env.RESEND_API_KEY = "test-resend-key";
    process.env.RESEND_FROM = "Ask Jordan <support@askjordan.me>";
    globalThis.fetch = (async (url, init) => {
      expect(url).toBe("https://api.resend.com/emails");
      expect(init?.method).toBe("POST");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-resend-key");
      expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
      messages.push(JSON.parse(init?.body as string));
      return Response.json({ id: "test-email" });
    }) as typeof fetch;
    // Use the production mailer; only the external Resend HTTP call is replaced.
    const recovery = createRecoveryHandler(testDb.db);
    const request = (path: string, body: object) => recovery(new Request(`${origin}/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    }));

    for (const input of [{ email: EMAIL }, { email: EMAIL, username: "missing" }]) {
      expect(await (await request("recover", input)).json()).toEqual({ accepted: true });
    }
    expect(messages).toHaveLength(0);

    const response = await request("recover", { email: " Sam@Example.com ", username: USERNAME });
    expect(response.status).toBe(200);
    const accepted = await response.json();
    expect(accepted).toEqual({ accepted: true });
    expect(messages).toHaveLength(1);
    const message = messages[0]!;
    expect(message.from).toBe("Ask Jordan <support@askjordan.me>");
    expect(message.to).toEqual([EMAIL]);
    expect(message.subject).toBe("Reset your Ask Jordan password");
    expect(message.text).toContain("It expires in 5 minutes and works once.");
    const link = new URL(message.text.split("\n").find(line => line.startsWith("https://"))!);
    expect(link.origin).toBe(origin);
    expect(link.pathname).toBe("/");
    const token = link.searchParams.get("reset");
    expect(token).toBeTruthy();
    expect(JSON.stringify(accepted).includes(token!)).toBe(false);

    const reset = await request("reset", { token, password: "fresh-password" });
    expect(reset.status).toBe(200);
    expect(await reset.json()).toEqual({ account: USERNAME });
    expect(reset.headers.get("set-cookie")).toContain("__Host-ask-jordan-session=");
    expect((await post("/auth/sign-in", { username: USERNAME, password: PASSWORD })).status).toBe(401);
    expect((await post("/auth/sign-in", { username: USERNAME, password: "fresh-password" })).status).toBe(200);
    expect((await post("/auth/sign-in", { username: "sibling", password: PASSWORD })).status).toBe(200);
    const reused = await request("reset", { token, password: "another-password" });
    expect(reused.status).toBe(400);
    expect(await reused.json()).toEqual({ error: "INVALID_RECOVERY" });
  } finally {
    globalThis.fetch = previousFetch;
    for (const key of ["NODE_ENV", "PUBLIC_ORIGIN", "RESEND_API_KEY", "RESEND_FROM"]) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
  }
});

import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, preview, type PreviewServer } from "vite";
import vue from "@vitejs/plugin-vue";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createHttpHandler } from "@mit-sdg/sync-engine-http/handler";
import { assembleApplication } from "../src/assembly.ts";
import { policy } from "../src/http.ts";
import { createOpenRegistrationHandler } from "../src/openRegistrationHttp.ts";
import { canonicalLocalOrigin, localSessionProxy } from "../web/local-session-proxy.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let database: TestDb;
let backend: ReturnType<typeof Bun.serve>;
let frontend: PreviewServer;
let output: string;
let url: string;
const origin = "http://127.0.0.1:8080";

beforeAll(async () => {
  database = await openTestDb();
  const application = assembleApplication(database.db);
  const api = createHttpHandler({ application, gateway: createGateway({ application }), policy });
  const register = createOpenRegistrationHandler(database.db);
  backend = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: request => new URL(request.url).pathname === "/api/auth/register" ? register(request) : api(request),
  });
  output = await mkdtemp(join(tmpdir(), "ask-jordan-preview-"));
  const root = join(import.meta.dir, "../web");
  await build({ configFile: false, root, plugins: [vue()], build: { outDir: output }, logLevel: "silent" });
  frontend = await preview({
    configFile: false,
    root,
    plugins: [canonicalLocalOrigin()],
    build: { outDir: output },
    preview: {
      host: "127.0.0.1",
      port: 0,
      proxy: { "/api": { ...localSessionProxy(), target: backend.url.toString() } },
    },
  });
  const address = frontend.httpServer.address();
  if (!address || typeof address === "string") throw new Error("Missing preview port");
  url = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  if (frontend) await new Promise<void>((resolve, reject) => frontend.httpServer.close(error => error ? reject(error) : resolve()));
  await backend?.stop(true);
  await database?.close();
  if (output) await rm(output, { recursive: true, force: true });
});

test("the production preview serves built assets and preserves registration and sign-in over local HTTP", async () => {
  const page = await fetch(url);
  expect(page.status).toBe(200);
  const html = await page.text();
  expect(html).not.toContain("/@vite/client");
  const asset = html.match(/src="([^"]+\.js)"/)?.[1];
  expect(asset).toBeTruthy();
  expect((await fetch(new URL(asset!, url))).status).toBe(200);

  let cookie = "";
  async function post(path: string, body: object = {}) {
    const response = await fetch(`${url}/api${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin, Cookie: cookie },
      body: JSON.stringify(body),
    });
    const issued = response.headers.get("set-cookie");
    if (issued) {
      expect(issued).toStartWith("ask-jordan-local-session=");
      expect(issued).not.toMatch(/;\s*Secure(?:;|$)/i);
      cookie = issued.split(";")[0]!;
    }
    expect(response.status).toBe(200);
    return response.json();
  }
  const created = await post("/auth/register", { username: "preview-student", guardianEmail: "parent@example.com" });
  expect(created.account).toBe("preview-student");
  expect(await post("/auth/current")).toEqual({ account: created.account });
  await post("/account/create", { name: "Preview Student", about: "I like music." });
  await post("/auth/sign-out");
  await post("/auth/sign-in", { username: created.account, password: created.password });
  expect(await post("/account/profile")).toMatchObject({ name: "Preview Student", about: "I like music." });
});

test("preview redirects localhost to the public local origin", async () => {
  const response = await fetch(`${url}/?story=test`, { headers: { Host: "localhost:8080" }, redirect: "manual" });
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe(`${origin}/?story=test`);
});

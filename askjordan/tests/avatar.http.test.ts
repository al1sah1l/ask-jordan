import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createAvatarHandler } from "../src/avatarHttp.ts";
import { AvatarCustomizingConcept } from "../src/concepts/AvatarCustomizing.ts";
import { SessioningConcept } from "../src/concepts/Sessioning.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let testDb: TestDb;
let handler: ReturnType<typeof createAvatarHandler>;
let cookie: string;

beforeAll(async () => { testDb = await openTestDb(); });
beforeEach(async () => {
  await testDb.db.dropDatabase();
  handler = createAvatarHandler(testDb.db);
  const { session } = await new SessioningConcept(testDb.db).start({ user: "sam" });
  cookie = `__Host-ask-jordan-session=${session}`;
});
afterAll(async () => { await testDb?.close(); });

function post(path: string, input: object = {}) {
  return handler(new Request(`http://127.0.0.1:3000/api/avatar/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:8080", Cookie: cookie },
    body: JSON.stringify(input),
  }));
}

test("avatar refusals return JSON errors instead of rejecting the HTTP handler", async () => {
  for (const [path, input, code] of [
    ["equip", { item: "cap", slot: "HEAD" }, "NOT_HOLDING"],
    ["equip", { item: "cap", slot: "HAND" }, "INVALID_SLOT"],
    ["clear", { slot: "HEAD" }, "NOT_WEARING"],
    ["clear", { slot: "HAND" }, "INVALID_SLOT"],
  ] as const) {
    const response = await post(path, input);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: code });
  }
});

test("a student can equip and clear an earned item without changing another student's wardrobe", async () => {
  const avatars = new AvatarCustomizingConcept(testDb.db);
  await avatars.grant({ user: "sam", item: "cap" });
  await avatars.grant({ user: "alex", item: "scarf" });
  expect((await post("equip", { item: "cap", slot: "HEAD" })).status).toBe(200);
  expect(await (await post("wardrobe")).json()).toEqual({ holdings: ["cap"], worn: [{ item: "cap", slot: "HEAD" }] });
  expect((await post("clear", { slot: "HEAD" })).status).toBe(200);
  expect(await (await post("wardrobe")).json()).toEqual({ holdings: ["cap"], worn: [] });
  expect(await avatars.getEquipped({ user: "alex" })).toEqual({ worn: [] });
});

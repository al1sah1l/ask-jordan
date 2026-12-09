import { expect, test } from "bun:test";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createHttpHandler } from "@mit-sdg/sync-engine-http/handler";
import { assembleApplication } from "../src/assembly.ts";
import { policy } from "../src/http.ts";
import { openTestDb } from "./test-db.ts";

test("legacy registration cannot create an account over the HTTP boundary", async () => {
  const database = await openTestDb();
  try {
    const application = assembleApplication(database.db);
    const handler = createHttpHandler({
      application,
      gateway: createGateway({ application }),
      policy,
    });
    const response = await handler(new Request("http://127.0.0.1:3000/api/auth/register", {
      method: "POST",
      headers: { Origin: "http://127.0.0.1:8080", "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "unapproved-child", email: "parent@example.com", password: "not-approved-123",
      }),
    }));
    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await database.db.collection<{ _id: string }>("authenticating.accounts")
      .countDocuments({ _id: "unapproved-child" })).toBe(0);
  } finally {
    await database.close();
  }
});
